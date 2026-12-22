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
    capture(label, extra) { var capture = { version: 2, label: label || "capture", createdAt: Date.now(), state: this.inspect(), trace: this.timeline && typeof this.timeline.toTrace === "function" ? this.timeline.toTrace() : null, extra: extra || null }; this.captures.push(capture); return capture; }
    clearWarnings() { this.warnings.length = 0; return this; }
    report() { return { frameBudgetMs: this.frameBudgetMs, captures: this.captures.length, warnings: this.warnings.slice(), current: this.inspect() }; }
}

export { RendererDiagnostics };
