class InterleavedBufferAttribute {
    constructor(interleavedBuffer, itemSize, offset, normalized = false) {
        if (!interleavedBuffer || !interleavedBuffer.isInterleavedBuffer) throw new TypeError("InterleavedBufferAttribute requires InterleavedBuffer data");
        if (!Number.isInteger(itemSize) || itemSize <= 0) throw new RangeError("itemSize must be positive");
        if (!Number.isInteger(offset) || offset < 0 || offset + itemSize > interleavedBuffer.stride) throw new RangeError("attribute offset exceeds interleaved stride");
        this.data = interleavedBuffer;
        this.itemSize = itemSize;
        this.offset = offset;
        this.normalized = !!normalized;
        this.isInterleavedBufferAttribute = true;
    }
    get count() { return this.data.count; }
    get array() { return this.data.array; }
    get needsUpdate() { return this.data.needsUpdate; }
    set needsUpdate(value) { this.data.needsUpdate = value; }
    get version() { return this.data.version; }
    _index(index, component) { return index * this.data.stride + this.offset + component; }
    getX(index) { return this.data.array[this._index(index, 0)]; }
    getY(index) { return this.data.array[this._index(index, 1)]; }
    getZ(index) { return this.data.array[this._index(index, 2)]; }
    getW(index) { return this.data.array[this._index(index, 3)]; }
    setX(index, x) { this.data.array[this._index(index, 0)] = x; this.data.needsUpdate = true; return this; }
    setY(index, y) { this.data.array[this._index(index, 1)] = y; this.data.needsUpdate = true; return this; }
    setZ(index, z) { this.data.array[this._index(index, 2)] = z; this.data.needsUpdate = true; return this; }
    setW(index, w) { this.data.array[this._index(index, 3)] = w; this.data.needsUpdate = true; return this; }
    setXY(index, x, y) { return this.setX(index, x).setY(index, y); }
    setXYZ(index, x, y, z) { return this.setX(index, x).setY(index, y).setZ(index, z); }
    setXYZW(index, x, y, z, w) { return this.setXYZ(index, x, y, z).setW(index, w); }
    clone(data = this.data.clone()) { return new InterleavedBufferAttribute(data, this.itemSize, this.offset, this.normalized); }
}

export { InterleavedBufferAttribute };
