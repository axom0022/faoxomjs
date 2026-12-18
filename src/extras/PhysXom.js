import { Vector3 } from "../math/index.js";
import { PhysicsBackendRegistry } from "./PhysicsCertification.js";
import { PhysXom } from "./PhysicsWorld.js";
import { createPhysXomWasmBackend } from "./PhysXomWasmBackend.js";
import { createPhysXomThreadedWasmBackend } from "./PhysXomThreadedWasmBackend.js";

const PHYSXOM_VERSION = "v10";
const PHYSXOM_REQUIRED_AREAS = Object.freeze([ "data-oriented-core", "hybrid-backends", "runtime-negotiation", "broadphase", "narrowphase", "persistent-manifolds", "rigid-solver", "materials", "ccd", "constraints", "articulations", "characters", "vehicles", "destruction", "deformables", "multiphysics", "queries", "determinism", "networking", "parallelism", "native", "wasm", "memory", "reliability", "tooling", "platforms", "cross-engine-adapters", "correctness", "release-gates" ]);

class PhysXomBodyStore {
    constructor(capacity) { this.capacity = 0; this.count = 0; this.activeCount = 0; this.free = []; this.generations = null; this.active = null; this.type = null; this.position = null; this.rotation = null; this.linearVelocity = null; this.angularVelocity = null; this.force = null; this.torque = null; this.inverseMass = null; this.gravityScale = null; this.userBodies = []; this.ensureCapacity(Math.max(16, capacity || 1024)); }
    ensureCapacity(required) {
        if (required <= this.capacity) return this; var previous = this.capacity, next = Math.max(required, previous ? previous * 2 : 16);
        var grow = function(Current, old, length) { var value = new Current(length); if (old) value.set(old); return value; };
        this.generations = grow(Uint32Array, this.generations, next); this.active = grow(Uint8Array, this.active, next); this.type = grow(Uint8Array, this.type, next);
        this.position = grow(Float32Array, this.position, next * 3); this.rotation = grow(Float32Array, this.rotation, next * 4); this.linearVelocity = grow(Float32Array, this.linearVelocity, next * 3); this.angularVelocity = grow(Float32Array, this.angularVelocity, next * 3); this.force = grow(Float32Array, this.force, next * 3); this.torque = grow(Float32Array, this.torque, next * 3); this.inverseMass = grow(Float32Array, this.inverseMass, next); this.gravityScale = grow(Float32Array, this.gravityScale, next);
        this.userBodies.length = next; this.capacity = next; return this;
    }
    create(body) { var index = this.free.length ? this.free.pop() : this.count++; this.ensureCapacity(index + 1); this.active[index] = 1; this.activeCount++; this.userBodies[index] = body || null; this.syncFromBody(index, body || {}); return { index: index, generation: this.generations[index] }; }
    valid(handle) { return !!handle && handle.index >= 0 && handle.index < this.capacity && this.active[handle.index] === 1 && this.generations[handle.index] === handle.generation; }
    destroy(handle) { if (!this.valid(handle)) return false; var index = handle.index; this.active[index] = 0; this.activeCount--; this.generations[index]++; this.userBodies[index] = null; this.free.push(index); return true; }
    syncFromBody(index, body) { var offset = index * 3, rotation = index * 4, p = body.position || { x: 0, y: 0, z: 0 }, q = body.rotation || body.quaternion || { x: 0, y: 0, z: 0, w: 1 }, v = body.velocity || body.linearVelocity || { x: 0, y: 0, z: 0 }, av = body.angularVelocity || { x: 0, y: 0, z: 0 }; this.position[offset] = p.x || 0; this.position[offset + 1] = p.y || 0; this.position[offset + 2] = p.z || 0; this.rotation[rotation] = q.x || 0; this.rotation[rotation + 1] = q.y || 0; this.rotation[rotation + 2] = q.z || 0; this.rotation[rotation + 3] = q.w === undefined ? 1 : q.w; this.linearVelocity[offset] = v.x || 0; this.linearVelocity[offset + 1] = v.y || 0; this.linearVelocity[offset + 2] = v.z || 0; this.angularVelocity[offset] = av.x || 0; this.angularVelocity[offset + 1] = av.y || 0; this.angularVelocity[offset + 2] = av.z || 0; this.inverseMass[index] = body.inverseMass === undefined ? body.mass > 0 ? 1 / body.mass : 0 : body.inverseMass; this.gravityScale[index] = body.gravityScale === undefined ? 1 : body.gravityScale; this.type[index] = body.isStatic || body.type === "static" ? 0 : body.isKinematic || body.type === "kinematic" ? 2 : 1; return this; }
    syncToBodies() { for (var index = 0; index < this.count; index++) if (this.active[index] && this.userBodies[index]) { var body = this.userBodies[index], offset = index * 3, rotation = index * 4; if (body.position) body.position.set(this.position[offset], this.position[offset + 1], this.position[offset + 2]); var q = body.rotation || body.quaternion; if (q) q.set(this.rotation[rotation], this.rotation[rotation + 1], this.rotation[rotation + 2], this.rotation[rotation + 3]); if (body.velocity) body.velocity.set(this.linearVelocity[offset], this.linearVelocity[offset + 1], this.linearVelocity[offset + 2]); if (body.syncObject) body.syncObject(); } return this; }
    integrate(dt, gravity) { gravity = gravity || new Vector3(0, -9.81, 0); for (var index = 0; index < this.count; index++) if (this.active[index] && this.type[index] === 1) { var offset = index * 3, inv = this.inverseMass[index]; this.linearVelocity[offset] += (gravity.x * this.gravityScale[index] + this.force[offset] * inv) * dt; this.linearVelocity[offset + 1] += (gravity.y * this.gravityScale[index] + this.force[offset + 1] * inv) * dt; this.linearVelocity[offset + 2] += (gravity.z * this.gravityScale[index] + this.force[offset + 2] * inv) * dt; this.position[offset] += this.linearVelocity[offset] * dt; this.position[offset + 1] += this.linearVelocity[offset + 1] * dt; this.position[offset + 2] += this.linearVelocity[offset + 2] * dt; this.force[offset] = this.force[offset + 1] = this.force[offset + 2] = 0; } return this; }
    memoryUsage() { return { capacity: this.capacity, activeBodies: this.activeCount, allocatedBytes: this.generations.byteLength + this.active.byteLength + this.type.byteLength + this.position.byteLength + this.rotation.byteLength + this.linearVelocity.byteLength + this.angularVelocity.byteLength + this.force.byteLength + this.torque.byteLength + this.inverseMass.byteLength + this.gravityScale.byteLength }; }
    snapshot() { return { capacity: this.capacity, count: this.count, activeCount: this.activeCount, generations: this.generations.slice(), active: this.active.slice(), type: this.type.slice(), position: this.position.slice(), rotation: this.rotation.slice(), linearVelocity: this.linearVelocity.slice(), angularVelocity: this.angularVelocity.slice(), inverseMass: this.inverseMass.slice(), gravityScale: this.gravityScale.slice() }; }
}

class PhysXomJSBackend {
    constructor(options) { this.kind = "js"; this.world = new PhysXom(options || {}); this.capabilities = new Set([ "rigid", "ccd", "constraints", "queries", "characters", "vehicles", "deformables", "fluids", "destruction", "determinism", "rollback" ]); }
    step(dt) { this.world.step(dt); return this.world.stats; }
    snapshot() { return this.world.snapshot(); }
    restore(state) { this.world.restore(state); return this; }
    dispose() { this.world.bodies.length = 0; this.world.constraints.length = 0; return this; }
}

// Low-level data-oriented execution component used by the full PhysXom engine and bulk workloads.
class PhysXomAccelerator {
    constructor(options) { this.options = options || {}; this.registry = this.options.registry || new PhysicsBackendRegistry; this.bodyStore = new PhysXomBodyStore(this.options.capacity); this.backend = null; this.backendName = null; this.registerStaticBackends(); }
    registerStaticBackends() { if (!this.registry.has("js")) this.registry.register("js", async options => new PhysXomJSBackend(options), [ "rigid", "ccd", "constraints", "queries", "determinism", "rollback" ]); if (typeof WebAssembly !== "undefined" && !this.registry.has("wasm-scalar")) this.registry.register("wasm-scalar", createPhysXomWasmBackend, [ "data-oriented-core", "integration", "wasm" ]); if (typeof WebAssembly !== "undefined" && typeof SharedArrayBuffer !== "undefined" && !this.registry.has("wasm-threads")) this.registry.register("wasm-threads", createPhysXomThreadedWasmBackend, [ "data-oriented-core", "integration", "wasm", "threads" ]); return this; }
    async init(options) { options = Object.assign({ bodyStore: this.bodyStore }, this.options, options || {}); options.bodyStore = this.bodyStore; var requested = options.backend || "auto"; this.backendName = requested === "auto" ? this.registry.negotiate(options.requiredCapabilities || [], options.preference || [ "native", "wasm-simd-threads", "wasm-simd", "webgpu", "worker", "js", "wasm-scalar" ]) : requested; if (!this.backendName) throw new Error("no PhysXom backend satisfies the requested capabilities"); this.backend = await this.registry.create(this.backendName, options); return this; }
    step(dt) { if (!this.backend) throw new Error("PhysXomAccelerator.init() must complete before step()"); return this.backend.step(dt); }
    capabilityReport() { return { version: PHYSXOM_VERSION, selectedBackend: this.backendName, availableBackends: this.registry.list(), requiredAreas: PHYSXOM_REQUIRED_AREAS.slice(), memory: this.bodyStore.memoryUsage() }; }
    dispose() { if (this.backend && this.backend.dispose) this.backend.dispose(); this.backend = null; return this; }
}

class PhysXomReleaseGate {
    constructor(options) { this.options = Object.assign({ minimumAdvantagePercent: 10, maximumP95RegressionPercent: 0, maximumMemoryRegressionPercent: 0 }, options || {}); }
    evaluate(evidence) { evidence = evidence || {}; var failures = [], areas = evidence.areas || {}; for (var index = 0; index < PHYSXOM_REQUIRED_AREAS.length; index++) { var name = PHYSXOM_REQUIRED_AREAS[index], result = areas[name]; if (!result || result.ok !== true) failures.push(name + " is not certified"); } var comparisons = evidence.comparisons || {}; for (var engine in comparisons) { var comparison = comparisons[engine]; if (!comparison.correctness) failures.push(engine + " correctness failed"); if (!(comparison.medianAdvantagePercent >= this.options.minimumAdvantagePercent)) failures.push(engine + " median advantage is below threshold"); if (!(comparison.p95AdvantagePercent >= -this.options.maximumP95RegressionPercent)) failures.push(engine + " p95 regressed"); if (!(comparison.memoryAdvantagePercent >= -this.options.maximumMemoryRegressionPercent)) failures.push(engine + " memory regressed"); } return { ok: failures.length === 0, failures: failures, requiredAreas: PHYSXOM_REQUIRED_AREAS.slice(), thresholds: Object.assign({}, this.options) }; }
}

// PhysXomEngine now names the full engine. Use PhysXomAccelerator only for low-level SoA/WASM/native batch execution.
const PhysXomEngine = PhysXom;
const PhysXomBackendEngine = PhysXomAccelerator;

export { PHYSXOM_REQUIRED_AREAS, PHYSXOM_VERSION, PhysXom, PhysXomEngine, PhysXomAccelerator, PhysXomBackendEngine, PhysXomBodyStore, PhysXomJSBackend, PhysXomReleaseGate };
