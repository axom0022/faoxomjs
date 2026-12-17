import { Vector3 } from "../math/index.js";

const PHYSXOM_SCALAR_WASM = new Uint8Array([ 0, 97, 115, 109, 1, 0, 0, 0, 1, 13, 1, 96, 9, 127, 127, 127, 127, 127, 125, 125, 125, 125, 0, 3, 2, 1, 0, 5, 3, 1, 0, 1, 7, 22, 2, 6, 109, 101, 109, 111, 114, 121, 2, 0, 9, 105, 110, 116, 101, 103, 114, 97, 116, 101, 0, 0, 10, 211, 1, 1, 208, 1, 1, 3, 127, 2, 64, 3, 64, 32, 9, 32, 4, 79, 13, 1, 32, 2, 32, 9, 106, 45, 0, 0, 69, 4, 64, 5, 32, 3, 32, 9, 106, 45, 0, 0, 65, 1, 70, 4, 64, 32, 0, 32, 9, 65, 12, 108, 106, 33, 10, 32, 1, 32, 9, 65, 12, 108, 106, 33, 11, 32, 11, 32, 11, 42, 2, 0, 32, 6, 32, 5, 148, 146, 56, 2, 0, 32, 11, 65, 4, 106, 32, 11, 65, 4, 106, 42, 2, 0, 32, 7, 32, 5, 148, 146, 56, 2, 0, 32, 11, 65, 8, 106, 32, 11, 65, 8, 106, 42, 2, 0, 32, 8, 32, 5, 148, 146, 56, 2, 0, 32, 10, 32, 10, 42, 2, 0, 32, 11, 42, 2, 0, 32, 5, 148, 146, 56, 2, 0, 32, 10, 65, 4, 106, 32, 10, 65, 4, 106, 42, 2, 0, 32, 11, 65, 4, 106, 42, 2, 0, 32, 5, 148, 146, 56, 2, 0, 32, 10, 65, 8, 106, 32, 10, 65, 8, 106, 42, 2, 0, 32, 11, 65, 8, 106, 42, 2, 0, 32, 5, 148, 146, 56, 2, 0, 11, 11, 32, 9, 65, 1, 106, 33, 9, 12, 0, 11, 11, 11 ]);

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
        this.layout = null;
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
    bindStore() {
        var store = this.store, capacity = store.capacity, positionBytes = capacity * 12, velocityOffset = positionBytes, activeOffset = velocityOffset + positionBytes, typeOffset = activeOffset + capacity, bytes = typeOffset + capacity;
        var positions = store.position, velocities = store.linearVelocity, active = store.active, types = store.type;
        this.ensureBytes(bytes);
        store.position = new Float32Array(this.memory.buffer, 0, capacity * 3);
        store.linearVelocity = new Float32Array(this.memory.buffer, velocityOffset, capacity * 3);
        store.active = new Uint8Array(this.memory.buffer, activeOffset, capacity);
        store.type = new Uint8Array(this.memory.buffer, typeOffset, capacity);
        store.position.set(positions); store.linearVelocity.set(velocities); store.active.set(active); store.type.set(types);
        this.layout = { capacity: capacity, velocityOffset: velocityOffset, activeOffset: activeOffset, typeOffset: typeOffset };
        return this;
    }
    step(dt) {
        if (!this.instance) throw new Error("PhysXomWasmBackend.init() must complete before step()");
        if (!this.layout || this.layout.capacity !== this.store.capacity || this.store.position.buffer !== this.memory.buffer) this.bindStore();
        this.instance.exports.integrate(0, this.layout.velocityOffset, this.layout.activeOffset, this.layout.typeOffset, this.store.count, dt, this.gravity.x, this.gravity.y, this.gravity.z);
        this.store.syncToBodies();
        return { backend: this.kind, bodies: this.store.activeCount, memoryBytes: this.memory.buffer.byteLength, zeroCopy: true };
    }
    snapshot() { return this.store.snapshot(); }
    dispose() { this.instance = null; this.memory = null; this.layout = null; return this; }
}

async function createPhysXomWasmBackend(options) { return (new PhysXomWasmBackend(options)).init(); }

export { createPhysXomWasmBackend, loadPhysXomWasmBytes, PhysXomWasmBackend };
