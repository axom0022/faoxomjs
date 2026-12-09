import { BufferAttribute } from "./BufferAttribute.js";

class InstancedBufferAttribute extends BufferAttribute {
    constructor(array, itemSize, normalized = false, meshPerAttribute = 1) {
        super(array, itemSize, normalized);
        this.meshPerAttribute = Math.max(1, meshPerAttribute | 0);
        this.isInstancedBufferAttribute = true;
        this.isInstancedBufferAtt = true;
    }
    copy(source) { super.copy(source); this.meshPerAttribute = source.meshPerAttribute || 1; return this; }
    clone() { return new InstancedBufferAttribute(new this.array.constructor(this.array), this.itemSize, this.normalized, this.meshPerAttribute).setUsage(this.usage); }
}

export { InstancedBufferAttribute };
