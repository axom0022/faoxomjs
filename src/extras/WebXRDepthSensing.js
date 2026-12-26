class WebXRDepthSensing {
    constructor(options = {}) {
        this.smoothing = Math.max(0, Math.min(1, Number(options.smoothing) || 0));
        this.bias = Math.max(0, Number(options.bias) || .01);
        this.information = null; this.width = 0; this.height = 0; this.meters = null; this.texture = null; this.normDepthBufferFromNormView = null;
        this._depthBuffers = [ null, null ]; this._depthIndex = 0;
        this.stats = { frames: 0, cpuFrames: 0, gpuFrames: 0, samples: 0, masks: 0, pointClouds: 0, unavailable: 0, depthBufferResizes: 0 };
    }
    _nextDepthBuffer(length) {
        if (!this._depthBuffers[0] || this._depthBuffers[0].length !== length) {
            this._depthBuffers[0] = new Float32Array(length); this._depthBuffers[1] = new Float32Array(length); this._depthIndex = 0; this.stats.depthBufferResizes++;
        }
        const next = this._depthBuffers[this._depthIndex]; this._depthIndex = 1 - this._depthIndex; return next;
    }
    update(frame, view) {
        if (!frame || typeof frame.getDepthInformation !== "function") { this.information = null; this.stats.unavailable++; return false; }
        const information = frame.getDepthInformation(view); if (!information) { this.information = null; this.stats.unavailable++; return false; }
        this.information = information; this.width = information.width || 0; this.height = information.height || 0; this.texture = information.texture || null; this.normDepthBufferFromNormView = information.normDepthBufferFromNormView || null;
        if (this.texture) { this.meters = null; this.stats.gpuFrames++; }
        else {
            const length = this.width * this.height, previous = this.meters && this.meters.length === length ? this.meters : null, next = this._nextDepthBuffer(length);
            for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
                const index = y * this.width + x; let depth;
                if (typeof information.getDepthInMeters === "function") depth = information.getDepthInMeters(x, y);
                else if (information.data) { const data = information.data, raw = data instanceof DataView ? data.getUint16(index * 2, true) : data[index]; depth = raw * (information.rawValueToMeters || 1); }
                else depth = 0;
                depth = Number.isFinite(depth) && depth > 0 ? depth : 0;
                next[index] = previous && previous[index] > 0 && depth > 0 ? previous[index] * this.smoothing + depth * (1 - this.smoothing) : depth;
            }
            this.meters = next; this.stats.cpuFrames++;
        }
        this.stats.frames++; return true;
    }
    samplePixel(x, y) { if (!this.meters || !this.width || !this.height) return null; x = Math.max(0, Math.min(this.width - 1, Math.round(x))); y = Math.max(0, Math.min(this.height - 1, Math.round(y))); this.stats.samples++; const value = this.meters[y * this.width + x]; return value > 0 ? value : null; }
    sample(u, v) { return this.samplePixel((Number(u) || 0) * (this.width - 1), (Number(v) || 0) * (this.height - 1)); }
    isOccluded(u, v, virtualDepth, bias = this.bias) { const realDepth = this.sample(u, v); return realDepth !== null && Number(virtualDepth) > realDepth + Math.max(0, Number(bias) || 0); }
    createOcclusionMask(virtualDepths, options = {}) { if (!this.meters || !virtualDepths || virtualDepths.length !== this.meters.length) throw new Error("Depth occlusion mask dimensions disagree"); const bias = options.bias === undefined ? this.bias : Math.max(0, Number(options.bias) || 0), output = new Uint8Array(this.meters.length); for (let i = 0; i < output.length; i++) output[i] = this.meters[i] > 0 && virtualDepths[i] > this.meters[i] + bias ? 255 : 0; this.stats.masks++; return output; }
    toPointCloud(options = {}) { if (!this.meters) return new Float32Array; const step = Math.max(1, options.step | 0 || 1), fx = Number(options.fx) || this.width, fy = Number(options.fy) || this.height, cx = options.cx === undefined ? (this.width - 1) * .5 : Number(options.cx), cy = options.cy === undefined ? (this.height - 1) * .5 : Number(options.cy), points = []; for (let y = 0; y < this.height; y += step) for (let x = 0; x < this.width; x += step) { const depth = this.meters[y * this.width + x]; if (!(depth > 0)) continue; points.push((x - cx) * depth / fx, -(y - cy) * depth / fy, -depth); } this.stats.pointClouds++; return new Float32Array(points); }
    copyDepth() { return this.meters ? new Float32Array(this.meters) : null; }
    report() { let minimum = Infinity, maximum = 0, valid = 0; if (this.meters) for (const value of this.meters) if (value > 0) { minimum = Math.min(minimum, value); maximum = Math.max(maximum, value); valid++; } return { width: this.width, height: this.height, mode: this.texture ? "gpu" : this.meters ? "cpu" : "none", valid, minimum: valid ? minimum : null, maximum: valid ? maximum : null, stats: Object.assign({}, this.stats), limitations: "Consumes platform depth data. It does not infer unavailable depth, perform hole filling, or guarantee cross-device depth accuracy." }; }
    clear() { this.information = null; this.meters = null; this.texture = null; this._depthBuffers[0] = this._depthBuffers[1] = null; this._depthIndex = 0; this.width = this.height = 0; return this; }
}
export { WebXRDepthSensing };
