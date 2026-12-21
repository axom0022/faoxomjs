class WebGPUCompilationManager {
    constructor(options) {
        options = options || {};
        this.cache = new Map;
        this.pending = new Map;
        this.failures = new Map;
        this.identity = new WeakMap;
        this.nextIdentity = 1;
        this.maximumEntries = Math.max(1, Math.floor(options.maximumEntries || 256));
        this.stats = { requests: 0, hits: 0, joined: 0, compiled: 0, failed: 0, evicted: 0 };
    }
    objectId(value) { if (!value || typeof value !== "object") return String(value); if (!this.identity.has(value)) this.identity.set(value, this.nextIdentity++); return this.identity.get(value); }
    compile(key, factory) {
        if (typeof factory !== "function") return Promise.reject(new TypeError("WebGPUCompilationManager requires a factory"));
        key = String(key); this.stats.requests++;
        if (this.cache.has(key)) { this.stats.hits++; return Promise.resolve(this.cache.get(key)); }
        if (this.pending.has(key)) { this.stats.joined++; return this.pending.get(key); }
        var manager = this;
        var task = Promise.resolve().then(factory).then(function(result) {
            manager.pending.delete(key); manager.failures.delete(key); manager.cache.set(key, result); manager.stats.compiled++; manager.trim(); return result;
        }, function(error) {
            manager.pending.delete(key); manager.failures.set(key, error); manager.stats.failed++; throw error;
        });
        this.pending.set(key, task);
        return task;
    }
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
    report() { return { cached: this.cache.size, pending: this.pending.size, failures: this.failures.size, maximumEntries: this.maximumEntries, stats: Object.assign({}, this.stats) }; }
}

export { WebGPUCompilationManager };
