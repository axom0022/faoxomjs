class LODStreamingController {
    constructor(graph, options) { options = options || {}; if (!graph || typeof graph.select !== "function") throw new Error("LODStreamingController requires LODRegionGraph"); this.graph = graph; this.loader = options.loader || null; this.unloader = options.unloader || null; this.maximumResident = Math.max(1, Math.floor(options.maximumResident || 64)); this.resident = new Map; this.pending = new Map; this.frame = 0; }
    async update(regionId, projectedPixels, frame) {
        this.frame = frame === undefined ? this.frame + 1 : frame; var selection = this.graph.select(regionId, projectedPixels, this.frame), key = regionId + ":" + selection.current;
        if (this.resident.has(key)) { var resident = this.resident.get(key); resident.lastUsed = this.frame; return { selection: selection, payload: resident.payload, loaded: false }; }
        if (!this.pending.has(key)) { var controller = this; this.pending.set(key, Promise.resolve(this.loader ? this.loader(selection, regionId) : selection.payload).then(function(payload) { controller.pending.delete(key); controller.resident.set(key, { payload: payload, lastUsed: controller.frame, regionId: regionId, nodeId: selection.current }); return payload; }, function(error) { controller.pending.delete(key); throw error; })); }
        var payload = await this.pending.get(key); await this.trim(); return { selection: selection, payload: payload, loaded: true };
    }
    async trim() { while (this.resident.size > this.maximumResident) { var oldestKey = null, oldestFrame = Infinity; this.resident.forEach(function(entry, key) { if (entry.lastUsed < oldestFrame) { oldestFrame = entry.lastUsed; oldestKey = key; } }); var entry = this.resident.get(oldestKey); this.resident.delete(oldestKey); if (this.unloader) await this.unloader(entry.payload, entry); } return this; }
    invalidate(regionId) { var controller = this; this.resident.forEach(function(entry, key) { if (regionId === undefined || entry.regionId === regionId) controller.resident.delete(key); }); return this; }
    report() { return { resident: this.resident.size, pending: this.pending.size, maximumResident: this.maximumResident, frame: this.frame }; }
}

export { LODStreamingController };
