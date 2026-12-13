import { Geometry } from "./Geometry.js";

class InstancedBufferGeometry extends Geometry {
    constructor() {
        super();
        this.type = "InstancedBufferGeometry";
        this.instanceCount = Infinity;
        this.isInstancedBufferGeometry = true;
    }
    copy(source) { super.copy(source); this.instanceCount = source.instanceCount; return this; }
    clone() { return new InstancedBufferGeometry().copy(this); }
}

export { InstancedBufferGeometry };
