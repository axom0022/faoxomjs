import { StaticDrawUsage } from "./StaticDrawUsage.js";

class InterleavedBuffer {
    constructor(array, stride) {
        if (!array || !ArrayBuffer.isView(array)) throw new TypeError("InterleavedBuffer requires a typed array");
        if (!Number.isInteger(stride) || stride <= 0) throw new RangeError("InterleavedBuffer stride must be a positive integer");
        if (array.length % stride !== 0) throw new RangeError("InterleavedBuffer array length must be divisible by stride");
        this.array = array;
        this.stride = stride;
        this.count = array.length / stride;
        this.usage = StaticDrawUsage;
        this.updateRanges = [];
        this.version = 0;
        this._needsUpdate = true;
        this.isInterleavedBuffer = true;
    }
    set needsUpdate(value) {
        this._needsUpdate = !!value;
        if (value) this.version++;
    }
    get needsUpdate() { return this._needsUpdate; }
    setUsage(usage) { this.usage = usage; return this; }
    set(values, offset = 0) { this.array.set(values, offset); this.needsUpdate = true; return this; }
    addUpdateRange(start, count) { this.updateRanges.push({ start, count }); return this; }
    clearUpdateRanges() { this.updateRanges.length = 0; return this; }
    copy(source) {
        this.array = new source.array.constructor(source.array);
        this.stride = source.stride;
        this.count = source.count;
        this.usage = source.usage;
        this.updateRanges = source.updateRanges.map(range => ({ ...range }));
        this.needsUpdate = true;
        return this;
    }
    clone() { return new this.constructor(new this.array.constructor(this.array), this.stride).copy(this); }
    onUpload(callback) { this._onUpload = callback; return this; }
}

class InstancedInterleavedBuffer extends InterleavedBuffer {
    constructor(array, stride, meshPerAttribute = 1) {
        super(array, stride);
        this.meshPerAttribute = Math.max(1, meshPerAttribute | 0);
        this.isInstancedInterleavedBuffer = true;
    }
    copy(source) { super.copy(source); this.meshPerAttribute = source.meshPerAttribute; return this; }
}

export { InterleavedBuffer, InstancedInterleavedBuffer };
