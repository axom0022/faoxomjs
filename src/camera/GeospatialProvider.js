function normalizeTile(x, y, zoom) {
    if (!Number.isInteger(zoom) || zoom < 0 || zoom > 30) throw new RangeError("tile zoom must be an integer between 0 and 30");
    const dimension = 2 ** zoom;
    if (!Number.isInteger(x) || !Number.isInteger(y)) throw new TypeError("tile coordinates must be integers");
    x = ((x % dimension) + dimension) % dimension;
    if (y < 0 || y >= dimension) throw new RangeError("tile y is outside the zoom level");
    return { x, y, zoom, key: zoom + "/" + x + "/" + y };
}

class MemoryTileCache {
    constructor(maxEntries = 256) { this.maxEntries = Math.max(1, maxEntries | 0); this.entries = new Map(); }
    async get(key) { const value = this.entries.get(key); if (value === undefined) return undefined; this.entries.delete(key); this.entries.set(key, value); return value; }
    async set(key, value) { if (this.entries.has(key)) this.entries.delete(key); this.entries.set(key, value); while (this.entries.size > this.maxEntries) this.entries.delete(this.entries.keys().next().value); }
    async delete(key) { return this.entries.delete(key); }
    async clear() { this.entries.clear(); }
}

class GeospatialProviderAdapter {
    constructor(options = {}) {
        if (typeof options.fetchTile !== "function") throw new TypeError("GeospatialProviderAdapter requires fetchTile(tile, options)");
        this.id = String(options.id || "provider");
        this.type = options.type || "imagery";
        if (this.type !== "imagery" && this.type !== "terrain") throw new RangeError("provider type must be imagery or terrain");
        this.attribution = String(options.attribution || "");
        this.minZoom = options.minZoom === undefined ? 0 : options.minZoom;
        this.maxZoom = options.maxZoom === undefined ? 22 : options.maxZoom;
        this.tileSize = options.tileSize || 256;
        this.fetchTile = options.fetchTile;
        this.decodeTile = options.decodeTile || null;
        this.cache = options.cache === false ? null : options.cache || new MemoryTileCache(options.maxCacheEntries || 256);
        this.inflight = new Map();
        this.stats = { requests: 0, cacheHits: 0, deduplicated: 0, failures: 0 };
    }
    tileKey(x, y, zoom) { const tile = normalizeTile(x, y, zoom); return this.id + ":" + tile.key; }
    async requestTile(x, y, zoom, options = {}) {
        const tile = normalizeTile(x, y, zoom);
        if (zoom < this.minZoom || zoom > this.maxZoom) throw new RangeError("tile zoom is outside provider limits");
        if (options.signal?.aborted) throw options.signal.reason || new Error("tile request aborted");
        const key = this.id + ":" + tile.key;
        if (!options.refresh && this.cache) {
            const cached = await this.cache.get(key);
            if (cached !== undefined) { this.stats.cacheHits++; return cached; }
        }
        if (this.inflight.has(key)) { this.stats.deduplicated++; return this.inflight.get(key); }
        this.stats.requests++;
        const request = Promise.resolve(this.fetchTile(tile, options)).then(value => this.decodeTile ? this.decodeTile(value, tile, options) : value).then(async value => { if (this.cache && options.cache !== false) await this.cache.set(key, value); return value; }).catch(error => { this.stats.failures++; throw error; }).finally(() => this.inflight.delete(key));
        this.inflight.set(key, request);
        return request;
    }
    async invalidateTile(x, y, zoom) { if (this.cache) await this.cache.delete(this.tileKey(x, y, zoom)); return this; }
    async clearCache() { if (this.cache) await this.cache.clear(); return this; }
    getAttribution() { return this.attribution; }
}

class GeospatialProviderCollection {
    constructor() { this.providers = new Map(); }
    register(provider) { if (!(provider instanceof GeospatialProviderAdapter)) throw new TypeError("provider must be a GeospatialProviderAdapter"); if (this.providers.has(provider.id)) throw new Error("duplicate geospatial provider: " + provider.id); this.providers.set(provider.id, provider); return this; }
    unregister(id) { return this.providers.delete(String(id)); }
    get(id) { return this.providers.get(String(id)) || null; }
    providersByType(type) { return Array.from(this.providers.values()).filter(provider => provider.type === type); }
    attributions() { return Array.from(new Set(Array.from(this.providers.values()).map(provider => provider.getAttribution()).filter(Boolean))); }
    async request(id, x, y, zoom, options) { const provider = this.get(id); if (!provider) throw new Error("unknown geospatial provider: " + id); return provider.requestTile(x, y, zoom, options); }
}

export { normalizeTile, MemoryTileCache, GeospatialProviderAdapter, GeospatialProviderCollection };
