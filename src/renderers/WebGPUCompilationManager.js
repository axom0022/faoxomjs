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
    report() { return { cached: this.cache.size, pending: this.pending.size, failures: this.failures.size, maximumEntries: this.maximumEntries, persistent: this.persistentCache && typeof this.persistentCache.report === "function" ? this.persistentCache.report() : null, stats: Object.assign({}, this.stats), events: this.events.slice() }; }
}

export { WebGPUCompilationManager };
