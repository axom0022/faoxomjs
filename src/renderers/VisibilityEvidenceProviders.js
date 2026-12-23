class WebGLQueryEvidenceProvider {
    constructor(culler) { this.culler = culler; this.frame = 0; this.cameraToken = null; this.stats = { frames: 0, queries: 0, evidence: 0, uncertain: 0 }; }
    beginFrame(cameraToken) { this.frame++; this.cameraToken = cameraToken; if (this.culler && this.culler.setCameraToken) this.culler.setCameraToken(cameraToken); this.stats.frames++; return this; }
    query(object, drawBounds) { if (!this.culler) return true; this.stats.queries++; return this.culler.test(object.source || object, drawBounds); }
    update() { if (this.culler && this.culler.update) this.culler.update(); return this; }
    evidence(object) { if (!this.culler || !this.culler.results) { this.stats.uncertain++; return null; } var source = object.source || object, result = this.culler.results.get(source); if (result === undefined) { this.stats.uncertain++; return null; } this.stats.evidence++; return { occluded: result === true, conservative: true, cameraToken: this.cameraToken, objectVersion: object.version === undefined ? 0 : object.version, frame: this.frame, backend: "webgl-query" }; }
    report() { return { backend: "webgl-query", stats: Object.assign({}, this.stats) }; }
}

class WebGPUHiZEvidenceProvider {
    constructor(options) { options = options || {}; this.visibility = new Map; this.frame = 0; this.cameraToken = null; this.maximumAge = Math.max(1, Math.floor(options.maximumAge || 1)); this.stats = { frames: 0, uploads: 0, evidence: 0, uncertain: 0 }; }
    beginFrame(cameraToken) { this.frame++; this.cameraToken = cameraToken; this.stats.frames++; return this; }
    update(records, values, stamp) { stamp = stamp === undefined ? this.frame : stamp; for (var index = 0; index < records.length; index++) { var record = records[index], value = values[index]; this.visibility.set(record.id, { visible: value === true || value === 1, frame: stamp, version: record.version === undefined ? 0 : record.version }); } this.stats.uploads++; return this; }
    evidence(object) { var item = this.visibility.get(object.id), version = object.version === undefined ? 0 : object.version; if (!item || this.frame - item.frame > this.maximumAge || item.version !== version) { this.stats.uncertain++; return null; } this.stats.evidence++; return { occluded: !item.visible, conservative: true, cameraToken: this.cameraToken, objectVersion: version, frame: item.frame, backend: "webgpu-hiz" }; }
    invalidate(id) { if (id === undefined) this.visibility.clear(); else this.visibility.delete(id); return this; }
    report() { return { backend: "webgpu-hiz", records: this.visibility.size, stats: Object.assign({}, this.stats) }; }
}

export { WebGLQueryEvidenceProvider, WebGPUHiZEvidenceProvider };
