import { Vector3 } from "../math/index.js";

const REQUIRED_HAVOK_BRIDGE_METHODS = ["createWorld", "stepWorld", "createCharacterController", "setCharacterInput", "getCharacterState", "destroyCharacterController", "destroyWorld"];

class HavokPhysicsAdapter {
    constructor(options = {}) {
        this.factory = options.factory || null;
        this.runtime = options.runtime || null;
        this.bridge = options.bridge || null;
        this.world = null;
        this.initialized = false;
        this.disposed = false;
        this.fixedTimeStep = options.fixedTimeStep || 1 / 60;
        this.maxSubSteps = options.maxSubSteps || 4;
        this.accumulator = 0;
        this.stats = { steps: 0, substeps: 0, controllers: 0 };
        this.controllers = new Set();
        this.isHavokPhysicsAdapter = true;
    }
    async init(options = {}) {
        if (this.disposed) throw new Error("HavokPhysicsAdapter is disposed");
        if (!this.runtime && this.factory) this.runtime = await this.factory(options.runtimeOptions || {});
        if (!this.bridge && this.runtime && this.runtime.bridge) this.bridge = this.runtime.bridge;
        if (!this.bridge) throw new Error("Havok adapter requires an injected bridge; the zero-dependency core does not download Havok");
        for (const method of REQUIRED_HAVOK_BRIDGE_METHODS) if (typeof this.bridge[method] !== "function") throw new Error("Havok bridge is missing " + method + "()");
        this.world = await this.bridge.createWorld(this.runtime, options.world || {});
        this.initialized = true;
        return this;
    }
    assertReady() { if (!this.initialized || this.disposed || !this.world) throw new Error("HavokPhysicsAdapter is not initialized"); }
    async step(delta) {
        this.assertReady();
        if (!Number.isFinite(delta) || delta < 0) throw new RangeError("physics delta must be finite and non-negative");
        this.accumulator += Math.min(delta, this.fixedTimeStep * this.maxSubSteps);
        let count = 0;
        while (this.accumulator + 1e-12 >= this.fixedTimeStep && count < this.maxSubSteps) {
            await this.bridge.stepWorld(this.world, this.fixedTimeStep);
            this.accumulator -= this.fixedTimeStep;
            count++;
        }
        this.stats.steps++;
        this.stats.substeps += count;
        for (const controller of this.controllers) await controller.sync();
        return count;
    }
    createCharacterController(options = {}) {
        this.assertReady();
        const controller = new HavokCharacterController(this, options);
        this.controllers.add(controller);
        this.stats.controllers = this.controllers.size;
        return controller;
    }
    async dispose() {
        if (this.disposed) return this;
        for (const controller of Array.from(this.controllers)) await controller.dispose();
        if (this.world && this.bridge) await this.bridge.destroyWorld(this.world);
        this.controllers.clear();
        this.world = null;
        this.initialized = false;
        this.disposed = true;
        return this;
    }
}

class HavokCharacterController {
    constructor(adapter, options = {}) {
        this.adapter = adapter;
        this.object = options.object || null;
        this.position = options.position?.clone ? options.position.clone() : new Vector3(options.position?.x || 0, options.position?.y || 0, options.position?.z || 0);
        this.velocity = new Vector3();
        this.desiredVelocity = new Vector3();
        this.grounded = false;
        this.options = {
            radius: options.radius === undefined ? .4 : options.radius,
            height: options.height === undefined ? 1.8 : options.height,
            stepHeight: options.stepHeight === undefined ? .35 : options.stepHeight,
            slopeLimit: options.slopeLimit === undefined ? Math.PI / 4 : options.slopeLimit,
            mass: options.mass === undefined ? 80 : options.mass
        };
        this.handle = adapter.bridge.createCharacterController(adapter.world, { ...this.options, position: [this.position.x, this.position.y, this.position.z] });
        this.disposed = false;
        this.isHavokCharacterController = true;
    }
    move(direction, speed = 1) {
        this.desiredVelocity.copy(direction);
        if (this.desiredVelocity.lengthSq() > 1) this.desiredVelocity.normalize();
        this.desiredVelocity.multiplyScalar(speed);
        this.adapter.bridge.setCharacterInput(this.handle, { velocity: this.desiredVelocity.toArray(), jump: false });
        return this;
    }
    jump(speed = 5) {
        this.adapter.bridge.setCharacterInput(this.handle, { velocity: this.desiredVelocity.toArray(), jump: true, jumpSpeed: speed });
        return this;
    }
    async sync() {
        if (this.disposed) return this;
        const state = await this.adapter.bridge.getCharacterState(this.handle);
        if (state.position) this.position.fromArray(state.position);
        if (state.velocity) this.velocity.fromArray(state.velocity);
        this.grounded = state.grounded === true;
        if (this.object && this.object.position) this.object.position.copy(this.position);
        return this;
    }
    async teleport(position) {
        if (typeof this.adapter.bridge.teleportCharacter !== "function") throw new Error("Havok bridge does not support teleportCharacter()");
        await this.adapter.bridge.teleportCharacter(this.handle, [position.x, position.y, position.z]);
        this.position.copy(position);
        if (this.object) this.object.position.copy(position);
        return this;
    }
    async dispose() {
        if (this.disposed) return this;
        await this.adapter.bridge.destroyCharacterController(this.handle);
        this.adapter.controllers.delete(this);
        this.adapter.stats.controllers = this.adapter.controllers.size;
        this.handle = null;
        this.disposed = true;
        return this;
    }
}

export { HavokPhysicsAdapter, HavokCharacterController, REQUIRED_HAVOK_BRIDGE_METHODS };
