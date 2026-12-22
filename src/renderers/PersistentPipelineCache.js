class PersistentPipelineCache {
    constructor(options) {
        options = options || {}; this.namespace = options.namespace || "faoxom-pipelines"; this.version = options.version || 1; this.adapterKey = options.adapterKey || "generic"; this.maximumEntries = Math.max(1, Math.floor(options.maximumEntries || 512)); this.storage = options.storage || (typeof localStorage !== "undefined" ? localStorage : null); this.entries = new Map; this.loaded = false;
    }
    key() { return this.namespace + ":" + this.version + ":" + this.adapterKey; }
    load() { if (this.loaded) return this; this.loaded = true; if (!this.storage) return this; var source = this.storage.getItem(this.key()); if (!source) return this; try { var data = JSON.parse(source); if (data.version !== this.version || data.adapterKey !== this.adapterKey) return this; for (var index = 0; index < data.entries.length; index++) this.entries.set(data.entries[index][0], data.entries[index][1]); } catch (error) { this.entries.clear(); } return this; }
    get(key) { this.load(); key = String(key); var value = this.entries.get(key); if (value !== undefined) { this.entries.delete(key); this.entries.set(key, value); } return value; }
    set(key, descriptor) { this.load(); key = String(key); this.entries.delete(key); this.entries.set(key, { descriptor: descriptor, updatedAt: Date.now() }); while (this.entries.size > this.maximumEntries) this.entries.delete(this.entries.keys().next().value); return this.save(); }
    save() { if (this.storage) this.storage.setItem(this.key(), JSON.stringify({ version: this.version, adapterKey: this.adapterKey, entries: Array.from(this.entries.entries()) })); return this; }
    invalidate(key) { this.load(); if (key === undefined) this.entries.clear(); else this.entries.delete(String(key)); return this.save(); }
    report() { this.load(); return { namespace: this.namespace, version: this.version, adapterKey: this.adapterKey, entries: this.entries.size, persistent: !!this.storage }; }
}

export { PersistentPipelineCache };
