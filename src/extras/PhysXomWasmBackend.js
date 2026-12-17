import { Vector3 } from "../math/index.js";

const PHYSXOM_SCALAR_WASM = new Uint8Array([ 0, 97, 115, 109, 1, 0, 0, 0, 1, 11, 1, 96, 7, 127, 127, 127, 125, 125, 125, 125, 0, 3, 2, 1, 0, 5, 3, 1, 0, 1, 7, 22, 2, 6, 109, 101, 109, 111, 114, 121, 2, 0, 9, 105, 110, 116, 101, 103, 114, 97, 116, 101, 0, 0, 10, 186, 1, 1, 183, 1, 2, 3, 127, 1, 125, 2, 64, 3, 64, 32, 7, 32, 2, 79, 13, 1, 32, 0, 32, 7, 65, 12, 108, 106, 33, 8, 32, 1, 32, 7, 65, 12, 108, 106, 33, 9, 32, 9, 32, 9, 42, 2, 0, 32, 4, 32, 3, 148, 146, 56, 2, 0, 32, 9, 65, 4, 106, 32, 9, 65, 4, 106, 42, 2, 0, 32, 5, 32, 3, 148, 146, 56, 2, 0, 32, 9, 65, 8, 106, 32, 9, 65, 8, 106, 42, 2, 0, 32, 6, 32, 3, 148, 146, 56, 2, 0, 32, 8, 32, 8, 42, 2, 0, 32, 9, 42, 2, 0, 32, 3, 148, 146, 56, 2, 0, 32, 8, 65, 4, 106, 32, 8, 65, 4, 106, 42, 2, 0, 32, 9, 65, 4, 106, 42, 2, 0, 32, 3, 148, 146, 56, 2, 0, 32, 8, 65, 8, 106, 32, 8, 65, 8, 106, 42, 2, 0, 32, 9, 65, 8, 106, 42, 2, 0, 32, 3, 148, 146, 56, 2, 0, 32, 7, 65, 1, 106, 33, 7, 12, 0, 11, 11, 11 ]);

async function loadPhysXomWasmBytes(options) {
    if (options && options.wasmBytes) return options.wasmBytes;
    if (!options || !options.wasmURL) return PHYSXOM_SCALAR_WASM;
    var response = await fetch(options.wasmURL);
    if (!response.ok) throw new Error("failed to load PhysXom WASM kernel: " + response.status);
    return response.arrayBuffer();
}

class PhysXomWasmBackend {
    constructor(options) {
        this.kind = "wasm-scalar";
        this.options = options || {};
        this.store = this.options.bodyStore;
        if (!this.store) throw new Error("PhysXomWasmBackend requires a PhysXomBodyStore");
        this.gravity = this.options.gravity ? this.options.gravity.clone ? this.options.gravity.clone() : new Vector3(this.options.gravity.x || 0, this.options.gravity.y === undefined ? -9.81 : this.options.gravity.y, this.options.gravity.z || 0) : new Vector3(0, -9.81, 0);
        this.capabilities = new Set([ "data-oriented-core", "integration", "wasm" ]);
        this.instance = null;
        this.memory = null;
        this.dynamicIndices = [];
    }
    async init() {
        var bytes = await loadPhysXomWasmBytes(this.options), result = await WebAssembly.instantiate(bytes, {});
        this.instance = result.instance || result;
        this.memory = this.instance.exports.memory;
        if (!this.memory || typeof this.instance.exports.integrate !== "function") throw new Error("invalid PhysXom WASM kernel");
        return this;
    }
    ensureBytes(bytes) {
        var missing = bytes - this.memory.buffer.byteLength;
        if (missing > 0) this.memory.grow(Math.ceil(missing / 65536));
    }
    step(dt) {
        if (!this.instance) throw new Error("PhysXomWasmBackend.init() must complete before step()");
        var store = this.store, indices = this.dynamicIndices; indices.length = 0;
        for (var index = 0; index < store.count; index++) if (store.active[index] && store.type[index] === 1) indices.push(index);
        var count = indices.length, velocityOffset = count * 12, bytes = count * 24;
        this.ensureBytes(bytes);
        var values = new Float32Array(this.memory.buffer);
        for (var packed = 0; packed < count; packed++) {
            var source = indices[packed] * 3, target = packed * 3, velocity = velocityOffset / 4 + target;
            values[target] = store.position[source]; values[target + 1] = store.position[source + 1]; values[target + 2] = store.position[source + 2];
            values[velocity] = store.linearVelocity[source]; values[velocity + 1] = store.linearVelocity[source + 1]; values[velocity + 2] = store.linearVelocity[source + 2];
        }
        this.instance.exports.integrate(0, velocityOffset, count, dt, this.gravity.x, this.gravity.y, this.gravity.z);
        for (var output = 0; output < count; output++) {
            var destination = indices[output] * 3, packedOffset = output * 3, packedVelocity = velocityOffset / 4 + packedOffset;
            store.position[destination] = values[packedOffset]; store.position[destination + 1] = values[packedOffset + 1]; store.position[destination + 2] = values[packedOffset + 2];
            store.linearVelocity[destination] = values[packedVelocity]; store.linearVelocity[destination + 1] = values[packedVelocity + 1]; store.linearVelocity[destination + 2] = values[packedVelocity + 2];
        }
        store.syncToBodies();
        return { backend: this.kind, bodies: count, memoryBytes: this.memory.buffer.byteLength };
    }
    snapshot() { return this.store.snapshot(); }
    dispose() { this.instance = null; this.memory = null; this.dynamicIndices.length = 0; return this; }
}

async function createPhysXomWasmBackend(options) { return (new PhysXomWasmBackend(options)).init(); }

export { createPhysXomWasmBackend, loadPhysXomWasmBytes, PhysXomWasmBackend };
