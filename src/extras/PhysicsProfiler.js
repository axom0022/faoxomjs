class PhysicsProfiler {
    constructor(options) {
        options = options || {}; this.capacity = Math.max(16, options.capacity || 2048); this.samples = new Array(this.capacity); this.count = 0; this.cursor = 0; this.invalidStates = 0;
    }
    record(world) {
        var stats = world.stats, sample = { step: stats.steps, stepMs: stats.stepMs, bodies: stats.bodies, broadphasePairs: stats.broadphasePairs, narrowphaseTests: stats.narrowphaseTests, contacts: stats.contacts, manifolds: stats.manifolds, islands: stats.islands, activeIslands: stats.activeIslands, sleeping: stats.sleeping };
        for (var i = 0; i < world.bodies.length; i++) { var body = world.bodies[i]; if (!Number.isFinite(body.position.x + body.position.y + body.position.z + body.velocity.x + body.velocity.y + body.velocity.z)) { this.invalidStates++; break; } }
        this.samples[this.cursor] = sample; this.cursor = (this.cursor + 1) % this.capacity; this.count = Math.min(this.capacity, this.count + 1); return sample;
    }
    values() { var result = []; for (var i = 0; i < this.count; i++) result.push(this.samples[(this.cursor - this.count + i + this.capacity) % this.capacity]); return result; }
    report() {
        var samples = this.values(), times = samples.map(function(sample) { return sample.stepMs; }).sort(function(a, b) { return a - b; });
        var pick = function(q) { return times.length ? times[Math.min(times.length - 1, Math.floor((times.length - 1) * q))] : 0; };
        var latest = samples.length ? samples[samples.length - 1] : null;
        return { samples: samples.length, medianStepMs: pick(.5), p95StepMs: pick(.95), p99StepMs: pick(.99), maximumStepMs: times.length ? times[times.length - 1] : 0, invalidStates: this.invalidStates, latest: latest };
    }
    reset() { this.samples.fill(undefined); this.count = 0; this.cursor = 0; this.invalidStates = 0; return this; }
}

export { PhysicsProfiler };
