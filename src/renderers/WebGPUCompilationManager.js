class WebGPUCompilationManager {
    constructor(options) {
        options = options || {};
        this.cache = new Map;
        this.pending = new Map;
        this.failures = new Map;
        this.identity = new WeakMap;
        this.nextIdentity = 1;
        this.maximumEntries = Math.max(1, Math.floor(options.maximumEntries || 256));
        this.persistentCache = options.persistentCache || null;
        this.maximumEvents = Math.max(1, Math.floor(options.maximumEvents || 256));
        this.events = [];
        this.diagnostics = [];
        this.maximumDiagnostics = Math.max(1, Math.floor(options.maximumDiagnostics || 256));
        this.listeners = new Set;
        this.stats = { requests: 0, hits: 0, joined: 0, compiled: 0, failed: 0, evicted: 0 };
    }
    objectId(value) { if (!value || typeof value !== "object") return String(value); if (!this.identity.has(value)) this.identity.set(value, this.nextIdentity++); return this.identity.get(value); }
    emit(event) { this.events.push(event); if (this.events.length > this.maximumEvents) this.events.shift(); this.listeners.forEach(function(listener) { listener(event); }); return event; }
    onEvent(listener) { if (typeof listener !== "function") throw new Error("Compilation listener must be a function"); var manager = this; this.listeners.add(listener); return function() { manager.listeners.delete(listener); }; }
    compile(key, factory) {
        if (typeof factory !== "function") return Promise.reject(new TypeError("WebGPUCompilationManager requires a factory"));
        key = String(key); this.stats.requests++;
        if (this.cache.has(key)) { this.stats.hits++; return Promise.resolve(this.cache.get(key)); }
        if (this.pending.has(key)) { this.stats.joined++; return this.pending.get(key); }
        var manager = this, startedAt = Date.now();
        manager.emit({ type: "start", key: key, startedAt: startedAt });
        var task = Promise.resolve().then(factory).then(function(result) {
            var finishedAt = Date.now(); manager.pending.delete(key); manager.failures.delete(key); manager.cache.set(key, result); manager.stats.compiled++; manager.emit({ type: "complete", key: key, startedAt: startedAt, finishedAt: finishedAt, duration: finishedAt - startedAt }); manager.trim(); return result;
        }, function(error) {
            var finishedAt = Date.now(); manager.pending.delete(key); manager.failures.set(key, error); manager.stats.failed++; manager.emit({ type: "failure", key: key, startedAt: startedAt, finishedAt: finishedAt, duration: finishedAt - startedAt, message: error && error.message ? error.message : String(error) }); throw error;
        });
        this.pending.set(key, task);
        return task;
    }
    recordDiagnostic(diagnostic) { this.diagnostics.push(diagnostic); if (this.diagnostics.length > this.maximumDiagnostics) this.diagnostics.splice(0, this.diagnostics.length - this.maximumDiagnostics); this.emit({ type: "diagnostic", diagnostic: diagnostic }); return diagnostic; }
    numberedSource(source) { return String(source || "").split("\n").map(function(line, index) { return String(index + 1).padStart(4, " ") + " | " + line; }).join("\n"); }
    validateShaderDescriptor(descriptor) { if (!descriptor || typeof descriptor.code !== "string" || !descriptor.code.trim()) throw new TypeError("WebGPU shader module requires nonempty WGSL code"); if (descriptor.code.indexOf("\u0000") !== -1) throw new Error("WebGPU shader source contains a null character"); return descriptor; }
    createShaderModule(device, key, descriptor) {
        if (!device || typeof device.createShaderModule !== "function") return Promise.reject(new TypeError("WebGPU shader compilation requires a device"));
        this.validateShaderDescriptor(descriptor); var manager = this, source = descriptor.code;
        return this.compile("shader:" + this.objectId(device) + ":" + String(key), async function() { var module = device.createShaderModule(descriptor), messages = module && typeof module.getCompilationInfo === "function" ? (await module.getCompilationInfo()).messages || [] : [], errors = []; for (var index = 0; index < messages.length; index++) { var message = messages[index], diagnostic = { key: String(key), type: message.type || "info", message: message.message || String(message), lineNum: Number(message.lineNum || 0), linePos: Number(message.linePos || 0), offset: Number(message.offset || 0), length: Number(message.length || 0) }; manager.recordDiagnostic(diagnostic); if (diagnostic.type === "error") errors.push(diagnostic); } if (errors.length) { var text = errors.map(function(error) { return error.lineNum + ":" + error.linePos + " " + error.message; }).join("\n"); var failure = new Error("WebGPU shader compilation failed for " + key + "\n" + text + "\n" + manager.numberedSource(source)); failure.diagnostics = errors; throw failure; } return module; });
    }
    createRenderPipeline(device, key, descriptor) { if (!device) return Promise.reject(new TypeError("WebGPU render pipeline compilation requires a device")); if (!descriptor || !descriptor.vertex || !descriptor.vertex.module) return Promise.reject(new TypeError("WebGPU render pipeline requires a vertex module")); var factory = typeof device.createRenderPipelineAsync === "function" ? function() { return device.createRenderPipelineAsync(descriptor); } : function() { return device.createRenderPipeline(descriptor); }; return this.compile("render-pipeline:" + this.objectId(device) + ":" + String(key), factory); }
    createComputePipeline(device, key, descriptor) { if (!device) return Promise.reject(new TypeError("WebGPU compute pipeline compilation requires a device")); if (!descriptor || !descriptor.compute || !descriptor.compute.module) return Promise.reject(new TypeError("WebGPU compute pipeline requires a compute module")); var factory = typeof device.createComputePipelineAsync === "function" ? function() { return device.createComputePipelineAsync(descriptor); } : function() { return device.createComputePipeline(descriptor); }; return this.compile("compute-pipeline:" + this.objectId(device) + ":" + String(key), factory); }
    warmup(entries) { var manager = this; return Promise.all((entries || []).map(function(entry) { if (!entry || !entry.kind) throw new TypeError("WebGPU warmup entry requires a kind"); if (entry.kind === "shader") return manager.createShaderModule(entry.device, entry.key, entry.descriptor); if (entry.kind === "render") return manager.createRenderPipeline(entry.device, entry.key, entry.descriptor); if (entry.kind === "compute") return manager.createComputePipeline(entry.device, entry.key, entry.descriptor); throw new TypeError("Unknown WebGPU warmup entry kind " + entry.kind); })); }
    assertReady(keys) { var missing = [], cached = Array.from(this.cache.keys()); for (var index = 0; index < keys.length; index++) { var key = String(keys[index]), ready = this.cache.has(key); for (var cacheindex = 0; !ready && cacheindex < cached.length; cacheindex++) ready = cached[cacheindex].endsWith(":" + key); if (!ready) missing.push(key); } if (missing.length) throw new Error("WebGPU pipelines are not precompiled: " + missing.join(", ")); return true; }
    rememberDescriptor(key, descriptor) { if (this.persistentCache && typeof this.persistentCache.set === "function") this.persistentCache.set(String(key), descriptor); return this; }
    descriptor(key) { return this.persistentCache && typeof this.persistentCache.get === "function" ? this.persistentCache.get(String(key)) : undefined; }
    compileRenderer(renderer, scene, camera) {
        if (!renderer || typeof renderer.compileAsync !== "function") return Promise.reject(new TypeError("Renderer does not support compileAsync"));
        var key = "render:" + this.objectId(renderer) + ":" + this.objectId(scene) + ":" + this.objectId(camera);
        return this.compile(key, function() { return renderer.compileAsync(scene, camera); });
    }
    compileCompute(renderer, node) {
        if (!renderer || typeof renderer.compileComputeAsync !== "function") return Promise.reject(new TypeError("Renderer does not support compileComputeAsync"));
        var key = "compute:" + this.objectId(renderer) + ":" + this.objectId(node);
        return this.compile(key, function() { return renderer.compileComputeAsync(node); });
    }
    compileMany(entries) { return Promise.all(entries.map(function(entry) { return this.compile(entry.key, entry.factory); }, this)); }
    trim() { while (this.cache.size > this.maximumEntries) { this.cache.delete(this.cache.keys().next().value); this.stats.evicted++; } return this; }
    invalidate(key) { if (key === undefined) { this.cache.clear(); this.failures.clear(); } else { this.cache.delete(String(key)); this.failures.delete(String(key)); } return this; }
    report() { return { cached: this.cache.size, pending: this.pending.size, failures: this.failures.size, maximumEntries: this.maximumEntries, persistent: this.persistentCache && typeof this.persistentCache.report === "function" ? this.persistentCache.report() : null, stats: Object.assign({}, this.stats), diagnostics: this.diagnostics.slice(), events: this.events.slice() }; }
}

export { WebGPUCompilationManager };
