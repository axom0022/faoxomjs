function assetStreamAbortError() { const error = new Error("Asset stream request aborted"); error.name = "AbortError"; return error; }
function assetStreamFinite(value, fallback) { return typeof value === "number" && Number.isFinite(value) ? value : fallback; }

class AssetStreamManager {
    constructor(options = {}) {
        this.maxConcurrent = Math.max(1, options.maxConcurrent | 0 || 4);
        this.byteBudget = Math.max(0, assetStreamFinite(options.byteBudget, 256 * 1024 * 1024));
        this.loader = options.loader || null;
        this.onProgress = options.onProgress || null;
        this.retryCount = Math.max(0, options.retryCount | 0 || 0);
        this.assets = new Map;
        this.resident = new Map;
        this.pending = new Map;
        this.tasks = new Map;
        this.queue = [];
        this.inflight = 0;
        this.residentBytes = 0;
        this.clock = 0;
        this.sequence = 0;
        this.stats = { registered: 0, requests: 0, cacheHits: 0, deduplicated: 0, queued: 0, loaded: 0, failed: 0, aborted: 0, evicted: 0, fetchedBytes: 0, peakResidentBytes: 0 };
    }
    register(specification) {
        if (!specification || specification.id === undefined) throw new Error("AssetStreamManager.register requires an id");
        if (this.assets.has(specification.id)) throw new Error(`AssetStreamManager duplicate asset ${specification.id}`);
        const sourceLevels = specification.levels && specification.levels.length ? specification.levels : [ { url: specification.url, bytes: specification.bytes, decode: specification.decode, metadata: specification.metadata } ];
        const levels = sourceLevels.map((level, index) => ({ id: level.id === undefined ? index : level.id, quality: assetStreamFinite(level.quality, index + 1), url: level.url || specification.url || null, bytes: Math.max(0, assetStreamFinite(level.bytes, specification.bytes || 0)), range: level.range || null, decode: level.decode || specification.decode || null, metadata: level.metadata || null })).sort((a, b) => a.quality - b.quality);
        const asset = { id: specification.id, type: specification.type || "binary", dependencies: (specification.dependencies || []).slice(), levels, metadata: specification.metadata || null, dispose: specification.dispose || null };
        this.assets.set(asset.id, asset); this.stats.registered++; return asset;
    }
    unregister(id) { if (!this.assets.has(id)) return false; this.cancel(id); for (const key of Array.from(this.resident.keys())) if (key.startsWith(`${id}@`)) this.evictKey(key, "unregister", true); this.assets.delete(id); return true; }
    selectLevel(asset, quality) { quality = assetStreamFinite(quality, Infinity); for (const level of asset.levels) if (level.quality >= quality) return level; return asset.levels[asset.levels.length - 1]; }
    key(id, level) { return `${id}@${level.id}`; }
    request(id, options = {}) {
        const asset = this.assets.get(id); if (!asset) return Promise.reject(new Error(`Unknown streamed asset ${id}`));
        const level = this.selectLevel(asset, options.quality), key = this.key(id, level); this.stats.requests++; this.clock++;
        const cached = this.resident.get(key);
        if (cached) { cached.lastUsed = this.clock; if (options.retain !== false) cached.references++; this.stats.cacheHits++; return this.withSignal(Promise.resolve(cached.value), options.signal); }
        if (this.pending.has(key)) { this.stats.deduplicated++; return this.withSignal(this.pending.get(key).then(value => { const entry = this.resident.get(key); if (entry && options.retain !== false) entry.references++; return value; }), options.signal); }
        const dependencies = asset.dependencies.map(dependency => this.request(typeof dependency === "object" ? dependency.id : dependency, { quality: typeof dependency === "object" ? dependency.quality : options.quality, priority: assetStreamFinite(options.priority, 0) + 1, retain: false, signal: options.signal }));
        const loading = dependencies.length ? Promise.all(dependencies).then(() => this.enqueue(asset, level, options)) : this.enqueue(asset, level, options);
        const promise = loading.finally(() => this.pending.delete(key));
        this.pending.set(key, promise); return this.withSignal(promise, options.signal);
    }
    withSignal(promise, signal) { if (!signal) return promise; if (signal.aborted) return Promise.reject(assetStreamAbortError()); return new Promise((resolve, reject) => { const abort = () => reject(assetStreamAbortError()); signal.addEventListener("abort", abort, { once: true }); promise.then(value => { signal.removeEventListener("abort", abort); resolve(value); }, error => { signal.removeEventListener("abort", abort); reject(error); }); }); }
    enqueue(asset, level, options) {
        const key = this.key(asset.id, level), controller = new AbortController;
        return new Promise((resolve, reject) => { const task = { key, asset, level, priority: assetStreamFinite(options.priority, 0), sequence: this.sequence++, controller, resolve, reject, attempts: 0, state: "queued", initialReferences: options.retain === false ? 0 : 1 }; this.tasks.set(key, task); this.queue.push(task); this.sortQueue(); this.stats.queued++; this.pump(); });
    }
    sortQueue() { this.queue.sort((a, b) => b.priority - a.priority || a.sequence - b.sequence); }
    pump() { while (this.inflight < this.maxConcurrent && this.queue.length) { const task = this.queue.shift(); if (task.state !== "queued") continue; this.run(task); } return this; }
    async run(task) {
        task.state = "loading"; task.attempts++; this.inflight++;
        try {
            const context = { id: task.asset.id, type: task.asset.type, level: task.level, signal: task.controller.signal, reportProgress: (loaded, total) => this.progress(task, loaded, total) };
            const result = this.loader ? await this.loader(task.asset, task.level, context) : await this.fetchLevel(task.asset, task.level, context);
            if (task.controller.signal.aborted) throw assetStreamAbortError();
            const value = result && Object.prototype.hasOwnProperty.call(result, "value") ? result.value : result;
            const bytes = Math.max(0, assetStreamFinite(result && result.bytes, task.level.bytes || value && value.byteLength || 0));
            this.clock++; this.resident.set(task.key, { key: task.key, id: task.asset.id, level: task.level.id, value, bytes, references: task.initialReferences, pinned: false, lastUsed: this.clock, dispose: result && result.dispose || task.asset.dispose });
            this.residentBytes += bytes; this.stats.loaded++; this.stats.fetchedBytes += bytes; this.stats.peakResidentBytes = Math.max(this.stats.peakResidentBytes, this.residentBytes);
            task.state = "resident"; task.resolve(value); this.enforceBudget();
        } catch (error) {
            if (error && error.name === "AbortError") { task.state = "aborted"; this.stats.aborted++; task.reject(error); }
            else if (task.attempts <= this.retryCount) { task.state = "queued"; this.queue.push(task); this.sortQueue(); }
            else { task.state = "failed"; this.stats.failed++; task.reject(error); }
        } finally { this.inflight--; if (task.state !== "queued") this.tasks.delete(task.key); this.pump(); }
    }
    async fetchLevel(asset, level, context) {
        if (!level.url) throw new Error(`Streamed asset ${asset.id} has no URL or custom loader`);
        const headers = {}; if (level.range) headers.Range = `bytes=${level.range[0]}-${level.range[1]}`;
        const response = await fetch(level.url, { headers, signal: context.signal }); if (!response.ok && response.status !== 206) throw new Error(`Asset request failed: ${response.status} ${level.url}`);
        const total = Number(response.headers.get("content-length")) || level.bytes || 0; let buffer;
        if (response.body && response.body.getReader) { const reader = response.body.getReader(), chunks = []; let loaded = 0; for (;;) { const part = await reader.read(); if (part.done) break; chunks.push(part.value); loaded += part.value.byteLength; context.reportProgress(loaded, total); } const bytes = new Uint8Array(loaded); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; } buffer = bytes.buffer; }
        else { buffer = await response.arrayBuffer(); context.reportProgress(buffer.byteLength, total); }
        const value = level.decode ? await level.decode(buffer, context) : buffer; return { value, bytes: buffer.byteLength };
    }
    progress(task, loaded, total) { if (this.onProgress) this.onProgress({ id: task.asset.id, level: task.level.id, loaded, total, ratio: total > 0 ? loaded / total : 0 }); }
    release(id, quality = Infinity) { const asset = this.assets.get(id); if (!asset) return false; const entry = this.resident.get(this.key(id, this.selectLevel(asset, quality))); if (!entry) return false; entry.references = Math.max(0, entry.references - 1); entry.lastUsed = ++this.clock; this.enforceBudget(); return true; }
    pin(id, pinned = true, quality = Infinity) { const asset = this.assets.get(id); if (!asset) return false; const entry = this.resident.get(this.key(id, this.selectLevel(asset, quality))); if (!entry) return false; entry.pinned = pinned; return true; }
    cancel(id) { let cancelled = false; for (const task of this.tasks.values()) if (task.asset.id === id) { task.controller.abort(); if (task.state === "queued") { task.state = "aborted"; task.reject(assetStreamAbortError()); this.tasks.delete(task.key); this.stats.aborted++; } cancelled = true; } this.queue = this.queue.filter(task => task.state === "queued"); return cancelled; }
    enforceBudget() { if (this.residentBytes <= this.byteBudget) return this; const candidates = Array.from(this.resident.values()).filter(entry => !entry.pinned && entry.references === 0).sort((a, b) => a.lastUsed - b.lastUsed || String(a.key).localeCompare(String(b.key))); for (const entry of candidates) { if (this.residentBytes <= this.byteBudget) break; this.evictKey(entry.key, "budget"); } return this; }
    evict(id, quality = Infinity) { const asset = this.assets.get(id); return !!asset && this.evictKey(this.key(id, this.selectLevel(asset, quality)), "manual", true); }
    evictKey(key, reason, force = false) { const entry = this.resident.get(key); if (!entry || !force && (entry.references > 0 || entry.pinned)) return false; if (entry.dispose) entry.dispose(entry.value, reason); else if (entry.value && typeof entry.value.dispose === "function") entry.value.dispose(); this.resident.delete(key); this.residentBytes -= entry.bytes; this.stats.evicted++; return true; }
    async flush() { while (this.queue.length || this.inflight || this.pending.size) { const promises = Array.from(this.pending.values()); if (promises.length) await Promise.allSettled(promises); else await new Promise(resolve => setTimeout(resolve, 0)); } return this; }
    clear(force = true) { for (const id of this.assets.keys()) this.cancel(id); for (const key of Array.from(this.resident.keys())) this.evictKey(key, "clear", force); return this; }
    report() { return { assets: this.assets.size, resident: this.resident.size, residentBytes: this.residentBytes, byteBudget: this.byteBudget, queued: this.queue.length, inflight: this.inflight, pending: this.pending.size, stats: Object.assign({}, this.stats), entries: Array.from(this.resident.values(), entry => ({ id: entry.id, level: entry.level, bytes: entry.bytes, references: entry.references, pinned: entry.pinned, lastUsed: entry.lastUsed })) }; }
}

export { AssetStreamManager };
