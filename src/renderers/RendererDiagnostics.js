class RendererDiagnostics {
    constructor(options) {
        options = options || {};
        this.profiler = options.profiler || null;
        this.ledger = options.ledger || null;
        this.compilation = options.compilation || null;
        this.timeline = options.timeline || null;
        this.deprecations = options.deprecations || null;
        if (this.profiler && this.timeline) this.profiler.timeline = this.timeline;
        this.frameBudgetMs = Math.max(.1, Number(options.frameBudgetMs || 16.6667));
        this.maximumWarnings = Math.max(1, Math.floor(options.maximumWarnings || 128));
        this.warnings = [];
        this.captures = [];
        this.localOnly = options.localOnly !== false;
        this.hypothesisTesting = options.hypothesisTesting === true;
        this.hypothesisRuns = [];
        this.stats = { diagnoses: 0, hypothesisRuns: 0, hypothesisFailures: 0 };
    }
    warn(code, message, data) { var warning = { code: code, message: message, data: data || null, at: Date.now() }; this.warnings.push(warning); if (this.warnings.length > this.maximumWarnings) this.warnings.shift(); return warning; }
    inspect() {
        var profiler = this.profiler && typeof this.profiler.frameSnapshot === "function" ? this.profiler.frameSnapshot() : this.profiler && this.profiler.history && this.profiler.history.length ? this.profiler.history[this.profiler.history.length - 1] : null;
        var memory = this.ledger && typeof this.ledger.snapshot === "function" ? this.ledger.snapshot() : null;
        var compilation = this.compilation && typeof this.compilation.report === "function" ? this.compilation.report() : null;
        var timeline = this.timeline && typeof this.timeline.snapshot === "function" ? this.timeline.snapshot() : null;
        var deprecations = this.deprecations && typeof this.deprecations.report === "function" ? this.deprecations.report() : null;
        if (profiler && Math.max(profiler.totalGpuMs || 0, profiler.totalCpuMs || 0) > this.frameBudgetMs) this.warn("frameBudget", "Frame exceeded its time budget", { budget: this.frameBudgetMs, gpu: profiler.totalGpuMs || 0, cpu: profiler.totalCpuMs || 0 });
        if (memory && memory.warnings) for (var index = 0; index < memory.warnings.length; index++) this.warn("memoryBudget", "GPU memory budget exceeded", memory.warnings[index]);
        if (compilation && compilation.failures) this.warn("compilation", "WebGPU pipeline compilation failures detected", { failures: compilation.failures });
        return { profiler: profiler, memory: memory, compilation: compilation, timeline: timeline, deprecations: deprecations, warnings: this.warnings.slice() };
    }
    diagnose(state) {
        state = state || this.inspect(); var profiler = state.profiler || {}, memory = state.memory || {}, compilation = state.compilation || {}, cpu = Number(profiler.totalCpuMs || profiler.cpuMs || profiler.frameMs || 0), gpu = Number(profiler.totalGpuMs || profiler.gpuMs || 0), draws = Number(profiler.drawCalls || profiler.calls || profiler.render && profiler.render.calls || 0), triangles = Number(profiler.triangles || profiler.render && profiler.render.triangles || 0), findings = [];
        if (cpu > this.frameBudgetMs) findings.push({ id: "cpu-frame", area: "cpu", severity: cpu > this.frameBudgetMs * 1.5 ? "high" : "medium", value: cpu, budget: this.frameBudgetMs, summary: "CPU frame work exceeds the target budget", action: "Use compiled world execution, typed hot paths, and worker lanes selected by measured net benefit." });
        if (gpu > this.frameBudgetMs) findings.push({ id: "gpu-frame", area: "gpu", severity: gpu > this.frameBudgetMs * 1.5 ? "high" : "medium", value: gpu, budget: this.frameBudgetMs, summary: "GPU frame work exceeds the target budget", action: "Apply adaptive resolution, clustered lighting limits, and visibility-driven indirect submission while preserving protected detail." });
        if (draws > 30) findings.push({ id: "draw-calls", area: "submission", severity: draws > 100 ? "high" : "medium", value: draws, budget: 30, summary: "Draw calls exceed the V12 reference target", action: "Increase automatic instancing, static mega-buffer grouping, and indirect batch reuse." });
        if (triangles > 5000000) findings.push({ id: "triangle-load", area: "geometry", severity: triangles > 10000000 ? "high" : "medium", value: triangles, budget: 5000000, summary: "Submitted triangle density is high", action: "Use temporally stable virtual-geometry selection and measured tiny-triangle raster paths." });
        if (memory.warnings && memory.warnings.length) findings.push({ id: "memory-budget", area: "memory", severity: "high", value: memory.totalBytes || null, budget: memory.budgets || null, summary: "Tracked GPU memory exceeds a configured budget", action: "Evict bounded streaming pages, compact mega-buffers, and release retired resources after completed submissions." });
        if (compilation.failures || compilation.pending) findings.push({ id: "pipeline-readiness", area: "compilation", severity: compilation.failures ? "high" : "medium", value: { failures: compilation.failures || 0, pending: compilation.pending || 0 }, budget: 0, summary: "Shader or pipeline preparation is incomplete", action: "Complete asynchronous permutation warmup before navigation and inspect independent compile and link diagnostics." });
        if (!findings.length) findings.push({ id: "healthy", area: "frame", severity: "info", value: Math.max(cpu, gpu), budget: this.frameBudgetMs, summary: "Measured frame systems are within configured diagnostic thresholds", action: "Continue bounded sampling and preserve the current compiled execution path." });
        findings.sort(function(a, b) { var order = { high: 0, medium: 1, info: 2 }; return order[a.severity] - order[b.severity] || a.id.localeCompare(b.id); }); var report = { format: "faoxom-performance-diagnosis-1", localOnly: this.localOnly, frameBudgetMs: this.frameBudgetMs, cpuMs: cpu, gpuMs: gpu, drawCalls: draws, triangles: triangles, primary: findings[0], findings: findings }; report.plainLanguage = this.plainLanguage(report); this.stats.diagnoses++; return report;
    }
    diagnoseArtifacts(zauqa) { zauqa = zauqa || {}; var zauqb = []; if (Number(zauqa.missingPixelRatio || 0) > 0) zauqb.push({ id: "missing-pixels", summary: "The capture contains pixels without valid scene coverage", action: "Invalidate stale visibility evidence and render uncertain candidates conservatively." }); if (Number(zauqa.temporalDifference || 0) > Number(zauqa.temporalThreshold || .08)) zauqb.push({ id: "temporal-instability", summary: "Frame-to-frame image differences exceed the temporal threshold", action: "Preserve LOD history, reset invalid temporal data, and increase transition stability." }); if (Number(zauqa.edgeDiscontinuity || 0) > Number(zauqa.edgeThreshold || .1)) zauqb.push({ id: "edge-artifact", summary: "High-contrast edge discontinuities were detected", action: "Protect edge regions from reduced-rate shading and validate depth and normal continuity." }); if (Number(zauqa.shaderErrors || 0) > 0) zauqb.push({ id: "shader-error", summary: "Shader diagnostics contain errors", action: "Block release, inspect numbered sources, and resolve compile and link logs independently." }); return { format: "faoxom-artifact-diagnosis-1", localOnly: this.localOnly, clean: !zauqb.length, findings: zauqb }; }
    plainLanguage(zauqa) { var zauqb = zauqa.findings || []; return zauqb.map(function(zauqa, zauqc) { return (zauqc + 1) + ". " + zauqa.summary + " Recommended action: " + zauqa.action; }).join("\n"); }
    async testHypothesis(zauqa, zauqb, zauqc) { if (!this.hypothesisTesting) throw new Error("Controlled hypothesis testing is disabled"); if (typeof zauqb !== "function") throw new TypeError("Hypothesis test requires a runner"); var zauqd = { id: String(zauqa), startedAt: Date.now(), completedAt: 0, passed: false, result: null, error: null }; try { zauqd.result = await zauqb(zauqc || {}); zauqd.passed = zauqd.result !== false; } catch (zauqe) { zauqd.error = String(zauqe && zauqe.message || zauqe); this.stats.hypothesisFailures++; } zauqd.completedAt = Date.now(); this.hypothesisRuns.push(zauqd); this.stats.hypothesisRuns++; return zauqd; }
    capture(label, extra) { var capture = { version: 2, label: label || "capture", createdAt: Date.now(), state: this.inspect(), trace: this.timeline && typeof this.timeline.toTrace === "function" ? this.timeline.toTrace() : null, extra: extra || null }; this.captures.push(capture); return capture; }
    clearWarnings() { this.warnings.length = 0; return this; }
    report() { var state = this.inspect(); return { frameBudgetMs: this.frameBudgetMs, localOnly: this.localOnly, hypothesisTesting: this.hypothesisTesting, captures: this.captures.length, hypotheses: this.hypothesisRuns.slice(), warnings: this.warnings.slice(), current: state, diagnosis: this.diagnose(state), stats: Object.assign({}, this.stats) }; }
}

export { RendererDiagnostics };
