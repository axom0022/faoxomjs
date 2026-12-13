import { AutomaticRenderPathCompiler, ShaderHotSwapManager, SmartQualityGovernor } from "./AutonomousRendering.js";

function now() { return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now(); }

class AdaptiveCinematicPipeline {
  constructor(renderer, options = {}) {
    this.renderer = renderer || null;
    this.device = options.device || renderer && renderer.device || null;
    this.compiler = options.compiler || new AutomaticRenderPathCompiler(options.compilerOptions);
    this.quality = options.quality || new SmartQualityGovernor(options.qualityOptions);
    this.hotSwap = options.hotSwap || new ShaderHotSwapManager(options.hotSwapOptions);
    this.flightRecorder = options.flightRecorder || null;
    this.virtualGeometry = options.virtualGeometry || null;
    this.virtualShadows = options.virtualShadows || null;
    this.radianceCache = options.radianceCache || null;
    this.glossyRadianceCache = options.glossyRadianceCache || null;
    this.photoMode = options.photoMode || null;
    this.paths = new Map;
    this.active = null;
    this.pending = null;
    this.retired = [];
    this.generation = 0;
    this.frame = 0;
    this.retireFrames = Math.max(1, options.retireFrames || 3);
    this.disposed = false;
    this.stats = { configurations: 0, prepared: 0, committed: 0, superseded: 0, failed: 0, frames: 0, submissions: 0, geometryUpdates: 0, shadowUpdates: 0, radianceUpdates: 0, glossyRadianceUpdates: 0, pathFrames: 0, photoFrames: 0 };
    for (const [name, adapter] of Object.entries(options.paths || {})) this.registerPath(name, adapter);
  }
  assertAlive() { if (this.disposed) throw new Error("AdaptiveCinematicPipeline has been disposed"); }
  registerPath(name, adapter) {
    this.assertAlive();
    if (!adapter || typeof adapter.encode !== "function" && typeof adapter.render !== "function") throw new TypeError("Render path adapter requires encode() or render()");
    this.paths.set(String(name), adapter);
    return this;
  }
  unregisterPath(name) {
    if (this.active && this.active.name === name || this.pending && this.pending.name === name) throw new Error("Cannot unregister an active or pending render path");
    return this.paths.delete(String(name));
  }
  async configure(scene = {}, capabilities = {}, goals = {}) {
    this.assertAlive();
    const plan = this.compiler.compile(scene, capabilities, goals), adapter = this.paths.get(plan.path);
    if (!adapter) throw new Error(`No adapter registered for selected render path: ${plan.path}`);
    if (this.active && this.active.name === plan.path && this.active.plan.key === plan.key) return this.active.plan;
    const generation = ++this.generation, candidate = { name: plan.path, plan, adapter, generation, state: "preparing", prepared: null };
    this.pending = candidate; this.stats.configurations++;
    try {
      candidate.prepared = typeof adapter.prepare === "function" ? await adapter.prepare(plan, { renderer: this.renderer, device: this.device, pipeline: this }) : adapter;
      if (generation !== this.generation || this.pending !== candidate) {
        this.stats.superseded++;
        this.disposePrepared(candidate);
        return plan;
      }
      candidate.state = "ready"; this.stats.prepared++;
      return plan;
    } catch (error) {
      if (this.pending === candidate) this.pending = null;
      candidate.state = "failed"; candidate.error = error; this.stats.failed++;
      if (this.flightRecorder) this.flightRecorder.event("render-path-prepare-failed", { path: plan.path, message: String(error && error.message || error) });
      throw error;
    }
  }
  beginFrame() {
    this.assertAlive(); this.frame++; this.hotSwap.beginFrame();
    if (this.pending && this.pending.state === "ready") {
      const previous = this.active; this.active = this.pending; this.pending = null; this.active.state = "active";
      if (previous) this.retired.push({ candidate: previous, retireAt: this.frame + this.retireFrames });
      this.stats.committed++;
      if (this.flightRecorder) this.flightRecorder.event("render-path-committed", { path: this.active.name, generation: this.active.generation }, now());
    }
    const keep = [];
    for (const entry of this.retired) if (entry.retireAt <= this.frame) this.disposePrepared(entry.candidate); else keep.push(entry);
    this.retired = keep;
    return this.active && this.active.plan || null;
  }
  disposePrepared(candidate) {
    if (!candidate) return;
    const prepared = candidate.prepared;
    if (candidate.adapter && typeof candidate.adapter.release === "function") candidate.adapter.release(prepared, candidate.plan, this);
    else if (prepared && prepared !== candidate.adapter && typeof prepared.dispose === "function") prepared.dispose();
  }
  async updateVirtualShadows(frame, encoder) {
    const shadows = this.virtualShadows;
    if (!shadows || frame.shadows === false) return;
    if (frame.shadowInvalidation) shadows.invalidate(frame.shadowInvalidation);
    if (encoder && frame.depthView && frame.camera && typeof shadows.encodeFeedback === "function") {
      shadows.encodeFeedback(encoder, frame.depthView, frame.camera, frame.light, frame.viewport || frame);
      this.stats.shadowUpdates++;
    }
    if (frame.consumeShadowFeedback && typeof shadows.processFeedback === "function") await shadows.processFeedback({ maxPages: frame.maxShadowPages });
    else if (frame.consumeShadowFeedback && typeof shadows.readFeedback === "function") {
      const requests = await shadows.readFeedback(), pages = shadows.schedule(requests, frame.maxShadowPages);
      if (pages.length && typeof shadows.renderPages === "function") shadows.renderPages(pages);
    }
  }
  updateVirtualGeometry(frame) {
    if (!this.virtualGeometry || frame.virtualGeometry === false || typeof this.virtualGeometry.update !== "function") return null;
    const result = this.virtualGeometry.update(frame.camera, { viewportHeight: frame.height, fov: frame.fov || frame.camera && frame.camera.fov, pixelError: frame.pixelError, maxClusters: frame.maxClusters, maxTriangles: frame.maxTriangles, triangleBudget: frame.triangleBudget, drawCallBudget: frame.drawCallBudget });
    this.stats.geometryUpdates++;
    return result;
  }
  async render(frame = {}) {
    this.assertAlive();
    const started = now(), plan = this.beginFrame();
    if (!this.active) throw new Error("AdaptiveCinematicPipeline has no active render path");
    if (frame.photoMode && this.photoMode) {
      if (this.photoMode.state === "idle" || this.photoMode.state === "cancelled") this.photoMode.start(frame.scene, frame.camera, frame.photoOptions);
      await this.photoMode.step(frame.photoOptions); this.stats.photoFrames++;
      this.recordFrame(frame, started, plan, null, null); return this.photoMode.result();
    }
    const geometry = this.updateVirtualGeometry(frame), encoder = frame.encoder || this.device && this.device.createCommandEncoder ? this.device.createCommandEncoder({ label: `Faoxom ${plan.path} frame` }) : null;
    await this.updateVirtualShadows(frame, encoder);
    if (this.radianceCache && frame.radiance !== false) {
      if (frame.camera && frame.camera.position && typeof this.radianceCache.configure === "function") this.radianceCache.configure(frame.camera.position);
      if (frame.radianceInvalidation && typeof this.radianceCache.invalidate === "function") this.radianceCache.invalidate(frame.radianceInvalidation);
      if (frame.radianceSamples && typeof this.radianceCache.inject === "function") for (const sample of frame.radianceSamples) this.radianceCache.inject(sample);
      if (frame.radianceRayProvider && typeof this.radianceCache.updateFromRays === "function") await this.radianceCache.updateFromRays(frame.radianceRayProvider, frame.radianceRayOptions||{});
      if (encoder && typeof this.radianceCache.encodePropagation === "function") this.radianceCache.encodePropagation(encoder,frame.radiancePropagation===undefined?1:frame.radiancePropagation);
      else if (encoder && typeof this.radianceCache.encode === "function") this.radianceCache.encode(encoder);
      else if (typeof this.radianceCache.resolve === "function") { this.radianceCache.resolve(); if (typeof this.radianceCache.propagate === "function") this.radianceCache.propagate(frame.radiancePropagation===undefined?1:frame.radiancePropagation); if (typeof this.radianceCache.upload === "function") this.radianceCache.upload(); }
      this.stats.radianceUpdates++;
    }
    if (this.glossyRadianceCache && frame.glossyRadiance !== false) {
      const glossy = this.glossyRadianceCache;
      if (frame.camera && frame.camera.position && typeof glossy.configure === "function") glossy.configure(frame.camera.position);
      if (frame.radianceInvalidation && typeof glossy.invalidate === "function") glossy.invalidate(frame.radianceInvalidation);
      if (frame.glossyRadianceSamples && typeof glossy.inject === "function") for (const sample of frame.glossyRadianceSamples) glossy.inject(sample);
      if (frame.glossyRadianceRayProvider && typeof glossy.updateFromRays === "function") await glossy.updateFromRays(frame.glossyRadianceRayProvider, frame.glossyRadianceRayOptions || {});
      else if (typeof glossy.upload === "function") glossy.upload();
      this.stats.glossyRadianceUpdates++;
    }
    const context = { ...frame, renderer: this.renderer, device: this.device, encoder, plan, prepared: this.active.prepared, geometry, virtualShadows: this.virtualShadows, radianceCache: this.radianceCache, glossyRadianceCache: this.glossyRadianceCache };
    let output;
    if (typeof this.active.adapter.encode === "function") output = await this.active.adapter.encode(context);
    else output = await this.active.adapter.render(context);
    this.stats.pathFrames++;
    if (!frame.encoder && encoder && this.device && this.device.queue) { this.device.queue.submit([ encoder.finish() ]); this.stats.submissions++; }
    this.quality.sample({ frameMs: frame.frameMs || now() - started, gpuMs: frame.gpuMs || 0, memoryPressure: frame.memoryPressure || 0 });
    this.stats.frames++; this.recordFrame(frame, started, plan, geometry, output);
    return output;
  }
  recordFrame(frame, started, plan, geometry, output) {
    if (!this.flightRecorder) return;
    this.flightRecorder.frame({ time: frame.time === undefined ? now() : frame.time, index: this.frame, cpuMs: now() - started, gpuMs: frame.gpuMs || 0, passes: frame.passes || [], allocations: frame.allocations, network: frame.network, physics: frame.physics, stateHash: frame.stateHash });
    if (geometry && geometry.stats) this.flightRecorder.event("virtual-geometry", geometry.stats);
    if (output && output.diagnostics) this.flightRecorder.event("render-path-diagnostics", output.diagnostics);
  }
  report() {
    return { frame: this.frame, active: this.active ? { name: this.active.name, plan: this.active.plan, generation: this.active.generation } : null, pending: this.pending ? { name: this.pending.name, state: this.pending.state, generation: this.pending.generation } : null, retired: this.retired.length, compiler: this.compiler.report(), quality: this.quality.report(), hotSwap: this.hotSwap.report(), virtualGeometry: this.virtualGeometry && this.virtualGeometry.report ? this.virtualGeometry.report() : null, virtualShadows: this.virtualShadows && this.virtualShadows.report ? this.virtualShadows.report() : null, radianceCache: this.radianceCache && this.radianceCache.report ? this.radianceCache.report() : null, glossyRadianceCache: this.glossyRadianceCache && this.glossyRadianceCache.report ? this.glossyRadianceCache.report() : null, photoMode: this.photoMode && this.photoMode.report ? this.photoMode.report() : null, stats: { ...this.stats } };
  }
  dispose() {
    if (this.disposed) return this; this.disposed = true; this.generation++;
    if (this.pending) this.disposePrepared(this.pending); if (this.active) this.disposePrepared(this.active); for (const entry of this.retired) this.disposePrepared(entry.candidate);
    this.pending = this.active = null; this.retired.length = 0; this.hotSwap.dispose(); this.paths.clear(); return this;
  }
}

export { AdaptiveCinematicPipeline };
