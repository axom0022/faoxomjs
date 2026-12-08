import { Vector3 } from "../math/index.js";

function crowdVector(value) { return value && value.x !== undefined ? new Vector3(value.x, value.y, value.z) : new Vector3(value && value[0] || 0, value && value[1] || 0, value && value[2] || 0); }

class NavmeshCrowd {
    constructor(navmesh, options = {}) {
        if (!navmesh || typeof navmesh.findPath !== "function") throw new Error("NavmeshCrowd requires a navmesh with findPath");
        this.navmesh = navmesh;
        this.capacity = Math.max(1, options.capacity | 0 || 128);
        this.fixedStep = Math.max(1 / 240, Number(options.fixedStep) || 1 / 60);
        this.maxSubsteps = Math.max(1, options.maxSubsteps | 0 || 8);
        this.positions = new Float32Array(this.capacity * 3); this.velocities = new Float32Array(this.capacity * 3); this.targets = new Float32Array(this.capacity * 3);
        this.speeds = new Float32Array(this.capacity); this.accelerations = new Float32Array(this.capacity); this.radii = new Float32Array(this.capacity); this.active = new Uint8Array(this.capacity); this.hasTarget = new Uint8Array(this.capacity);
        this.generations = new Uint32Array(this.capacity); this.paths = Array.from({ length: this.capacity }, () => []); this.waypoints = new Uint32Array(this.capacity); this.free = []; for (let i = this.capacity - 1; i >= 0; i--) this.free.push(i);
        this.accumulator = 0; this.stats = { agents: 0, added: 0, removed: 0, pathRequests: 0, pathFailures: 0, steps: 0, neighborChecks: 0, arrivals: 0, droppedTime: 0 };
    }
    _handle(index) { return `${index}:${this.generations[index]}`; }
    _index(handle) { const parts = String(handle).split(":"), index = Number(parts[0]), generation = Number(parts[1]); if (!Number.isInteger(index) || index < 0 || index >= this.capacity || !this.active[index] || this.generations[index] !== generation) throw new Error("Invalid crowd agent handle"); return index; }
    addAgent(options = {}) {
        if (!this.free.length) throw new Error("NavmeshCrowd capacity exhausted");
        const index = this.free.pop(), position = crowdVector(options.position); this.active[index] = 1; this.positions.set([ position.x, position.y, position.z ], index * 3); this.velocities.fill(0, index * 3, index * 3 + 3); this.speeds[index] = Math.max(0, Number(options.maxSpeed) || 2); this.accelerations[index] = Math.max(.01, Number(options.acceleration) || 8); this.radii[index] = Math.max(.01, Number(options.radius) || .3); this.paths[index] = []; this.hasTarget[index] = 0; this.stats.agents++; this.stats.added++; return this._handle(index);
    }
    removeAgent(handle) { const index = this._index(handle); this.active[index] = 0; this.hasTarget[index] = 0; this.paths[index] = []; this.generations[index]++; this.free.push(index); this.stats.agents--; this.stats.removed++; return true; }
    setTarget(handle, targetValue) {
        const index = this._index(handle), target = crowdVector(targetValue), offset = index * 3, start = new Vector3(this.positions[offset], this.positions[offset + 1], this.positions[offset + 2]), path = this.navmesh.findPath(start, target) || [];
        this.stats.pathRequests++; if (!path.length) { this.hasTarget[index] = 0; this.paths[index] = []; this.stats.pathFailures++; return false; }
        this.targets.set([ target.x, target.y, target.z ], offset); this.paths[index] = path.map(crowdVector); this.waypoints[index] = path.length > 1 ? 1 : 0; this.hasTarget[index] = 1; return true;
    }
    clearTarget(handle) { const index = this._index(handle); this.hasTarget[index] = 0; this.paths[index] = []; return this; }
    _step(delta) {
        for (let index = 0; index < this.capacity; index++) {
            if (!this.active[index]) continue;
            const offset = index * 3, position = new Vector3(this.positions[offset], this.positions[offset + 1], this.positions[offset + 2]), desired = new Vector3;
            if (this.hasTarget[index]) {
                const path = this.paths[index], waypoint = path[this.waypoints[index]], deltaTarget = waypoint.clone().sub(position), distance = deltaTarget.length();
                if (distance <= Math.max(.05, this.radii[index] * .5)) { if (this.waypoints[index] + 1 < path.length) this.waypoints[index]++; else { position.copy(waypoint); this.velocities.fill(0, offset, offset + 3); this.hasTarget[index] = 0; this.stats.arrivals++; } }
                if (this.hasTarget[index]) desired.copy(this.paths[index][this.waypoints[index]]).sub(position).normalize().multiplyScalar(this.speeds[index]);
            }
            for (let other = 0; other < this.capacity; other++) if (other !== index && this.active[other]) { this.stats.neighborChecks++; const oo = other * 3, dx = position.x - this.positions[oo], dz = position.z - this.positions[oo + 2], distanceSq = dx * dx + dz * dz, range = (this.radii[index] + this.radii[other]) * 2; if (distanceSq > 1e-8 && distanceSq < range * range) { const strength = (range - Math.sqrt(distanceSq)) / range * this.speeds[index]; desired.x += dx / Math.sqrt(distanceSq) * strength; desired.z += dz / Math.sqrt(distanceSq) * strength; } }
            if (desired.length() > this.speeds[index]) desired.setLength(this.speeds[index]);
            const velocity = new Vector3(this.velocities[offset], this.velocities[offset + 1], this.velocities[offset + 2]), change = desired.sub(velocity), maxChange = this.accelerations[index] * delta; if (change.length() > maxChange) change.setLength(maxChange); velocity.add(change); position.addScaledVector(velocity, delta); this.positions.set([ position.x, position.y, position.z ], offset); this.velocities.set([ velocity.x, velocity.y, velocity.z ], offset);
        }
        this.stats.steps++;
    }
    update(deltaSeconds) { this.accumulator += Math.max(0, Number(deltaSeconds) || 0); let steps = 0; while (this.accumulator >= this.fixedStep && steps < this.maxSubsteps) { this._step(this.fixedStep); this.accumulator -= this.fixedStep; steps++; } if (this.accumulator >= this.fixedStep) { this.stats.droppedTime += this.accumulator; this.accumulator = 0; } return steps; }
    getAgent(handle, target = {}) { const index = this._index(handle), offset = index * 3; target.handle = handle; target.position = target.position || new Vector3; target.velocity = target.velocity || new Vector3; target.position.set(this.positions[offset], this.positions[offset + 1], this.positions[offset + 2]); target.velocity.set(this.velocities[offset], this.velocities[offset + 1], this.velocities[offset + 2]); target.hasTarget = !!this.hasTarget[index]; target.waypoint = this.waypoints[index]; return target; }
    forEach(callback) { for (let index = 0; index < this.capacity; index++) if (this.active[index]) callback(this.getAgent(this._handle(index)), this._handle(index)); }
    snapshot() { const agents = []; this.forEach(agent => agents.push({ handle: agent.handle, position: agent.position.toArray([]), velocity: agent.velocity.toArray([]), hasTarget: agent.hasTarget, waypoint: agent.waypoint })); return { accumulator: this.accumulator, agents }; }
    report() { return { capacity: this.capacity, active: this.stats.agents, fixedStep: this.fixedStep, stats: Object.assign({}, this.stats), limitations: "Deterministic local steering baseline. It does not provide ORCA, dynamic navmesh carving, animation, or distributed crowd simulation." }; }
}

export { NavmeshCrowd };
