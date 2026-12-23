class LODStreamingController {
    constructor(graph, options) { options = options || {}; if (!graph || typeof graph.select !== "function") throw new Error("LODStreamingController requires LODRegionGraph"); this.graph = graph; this.loader = options.loader || null; this.unloader = options.unloader || null; this.maximumResident = Math.max(1, Math.floor(options.maximumResident || 64)); this.resident = new Map; this.pending = new Map; this.frame = 0; }
    static applyTransition(payload, progress, direction) {
        if (!payload) return payload;
        var apply = function(object) { var materials = object && object.material ? Array.isArray(object.material) ? object.material : [ object.material ] : []; for (var index = 0; index < materials.length; index++) { materials[index].lodTransition = progress; materials[index].lodTransitionDirection = direction; } };
        if (payload.traverse) payload.traverse(apply); else apply(payload);
        return payload;
    }
    async update(regionId, projectedPixels, frame) {
        this.frame = frame === undefined ? this.frame + 1 : frame;
        var selection = this.graph.select(regionId, projectedPixels, this.frame), key = regionId + ":" + selection.current, previousKey = regionId + ":" + selection.previous, previousEntry = selection.previous !== selection.current ? this.resident.get(previousKey) : null;
        if (this.resident.has(key)) { var resident = this.resident.get(key); resident.lastUsed = this.frame; if (previousEntry && selection.progress < 1) previousEntry.lastUsed = this.frame; LODStreamingController.applyTransition(resident.payload, selection.progress, 1); LODStreamingController.applyTransition(previousEntry && previousEntry.payload, selection.progress, -1); return { selection: selection, payload: resident.payload, previousPayload: previousEntry ? previousEntry.payload : null, transition: { incoming: selection.progress, outgoing: 1 - selection.progress }, loaded: false }; }
        if (!this.pending.has(key)) { var controller = this; this.pending.set(key, Promise.resolve(this.loader ? this.loader(selection, regionId) : selection.payload).then(function(payload) { controller.pending.delete(key); controller.resident.set(key, { payload: payload, lastUsed: controller.frame, regionId: regionId, nodeId: selection.current }); return payload; }, function(error) { controller.pending.delete(key); throw error; })); }
        var payload = await this.pending.get(key); previousEntry = selection.previous !== selection.current ? this.resident.get(previousKey) : null; if (previousEntry && selection.progress < 1) previousEntry.lastUsed = this.frame; LODStreamingController.applyTransition(payload, selection.progress, 1); LODStreamingController.applyTransition(previousEntry && previousEntry.payload, selection.progress, -1); await this.trim(); return { selection: selection, payload: payload, previousPayload: previousEntry ? previousEntry.payload : null, transition: { incoming: selection.progress, outgoing: 1 - selection.progress }, loaded: true };
    }
    async trim() { while (this.resident.size > this.maximumResident) { var oldestKey = null, oldestFrame = Infinity; this.resident.forEach(function(entry, key) { if (entry.lastUsed < oldestFrame) { oldestFrame = entry.lastUsed; oldestKey = key; } }); var entry = this.resident.get(oldestKey); this.resident.delete(oldestKey); if (this.unloader) await this.unloader(entry.payload, entry); } return this; }
    invalidate(regionId) { var controller = this; this.resident.forEach(function(entry, key) { if (regionId === undefined || entry.regionId === regionId) controller.resident.delete(key); }); return this; }
    report() { return { resident: this.resident.size, pending: this.pending.size, maximumResident: this.maximumResident, frame: this.frame }; }
}

export { LODStreamingController };
