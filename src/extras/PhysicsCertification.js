const PHYSICS_REFERENCE_ENGINES = Object.freeze([ "faoxomjs", "rapier", "jolt", "havok", "chaos", "bepu", "ammo", "cannon-es", "matter-js" ]);
const PHYSICS_CERTIFICATION_WORKLOADS = Object.freeze([ "sparse-broadphase", "dense-broadphase", "rigid-stack", "compound-shapes", "convex-collision", "triangle-mesh", "continuous-collision", "constraints", "ragdoll", "character-controller", "vehicle", "destruction", "cloth", "soft-body", "fluid", "queries", "sleeping", "determinism", "rollback", "memory", "endurance" ]);

function physicsNow() { return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now(); }
function physicsPercentile(values, amount) { if (!values.length) return 0; var sorted = values.slice().sort(function(a, b) { return a - b; }); return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * amount))]; }
function summarizePhysicsSamples(values) { return { samples: values.length, meanMs: values.length ? values.reduce(function(a, b) { return a + b; }, 0) / values.length : 0, medianMs: physicsPercentile(values, .5), p95Ms: physicsPercentile(values, .95), p99Ms: physicsPercentile(values, .99), minMs: values.length ? Math.min.apply(Math, values) : 0, maxMs: values.length ? Math.max.apply(Math, values) : 0 }; }
function physicsMemoryBytes(value) { if (value === null || value === undefined) return null; if (typeof value === "number") return Number.isFinite(value) ? value : null; if (typeof value.bytes === "number") return value.bytes; if (typeof value.allocatedBytes === "number") return value.allocatedBytes; if (typeof value.memoryBytes === "number") return value.memoryBytes; return null; }

class PhysicsBackendRegistry {
    constructor() { this.backends = new Map; }
    register(name, factory, capabilities) { if (!name || typeof factory !== "function") throw new TypeError("physics backend requires a name and factory"); this.backends.set(name, { name: name, factory: factory, capabilities: new Set(capabilities || []) }); return this; }
    unregister(name) { return this.backends.delete(name); }
    has(name) { return this.backends.has(name); }
    list() { return Array.from(this.backends.values()).map(function(entry) { return { name: entry.name, capabilities: Array.from(entry.capabilities) }; }); }
    async create(name, options) { var entry = this.backends.get(name); if (!entry) throw new Error("unknown physics backend: " + name); var backend = await entry.factory(options || {}); if (!backend || typeof backend.step !== "function") throw new TypeError(name + " backend must implement step()"); return backend; }
    negotiate(requirements, preference) {
        requirements = requirements || []; preference = preference || [ "native", "wasm-simd-threads", "wasm-simd", "webgpu", "worker", "js" ];
        for (var index = 0; index < preference.length; index++) { var entry = this.backends.get(preference[index]); if (entry && requirements.every(function(feature) { return entry.capabilities.has(feature); })) return entry.name; }
        for (var candidate of this.backends.values()) if (requirements.every(function(feature) { return candidate.capabilities.has(feature); })) return candidate.name;
        return null;
    }
}

class PhysicsCertificationSuite {
    constructor(options) {
        this.options = Object.assign({ warmupSteps: 120, measuredSteps: 600, rounds: 5, minimumAdvantagePercent: 10, maximumP95RegressionPercent: 0, maximumMemoryRegressionPercent: 0, maximumError: 1e-5 }, options || {});
        this.engines = new Map;
        this.workloads = new Map;
    }
    addEngine(name, adapter) { if (!adapter || typeof adapter.create !== "function") throw new TypeError(name + " adapter requires create()"); this.engines.set(name, adapter); return this; }
    addWorkload(name, definition) { if (!definition || typeof definition.setup !== "function") throw new TypeError(name + " workload requires setup()"); this.workloads.set(name, definition); return this; }
    missingWorkloads() { var suite = this; return PHYSICS_CERTIFICATION_WORKLOADS.filter(function(name) { return !suite.workloads.has(name); }); }
    missingEngines() { var suite = this; return PHYSICS_REFERENCE_ENGINES.filter(function(name) { return !suite.engines.has(name); }); }
    async runOne(engineName, adapter, workloadName, workload, environment) {
        var options = Object.assign({}, this.options, workload.options || {}), samples = [], memoryBefore = null, memoryAfter = null, validation = null, diagnostics = null;
        for (var round = 0; round < options.rounds; round++) {
            var engine = await adapter.create({ workload: workloadName, round: round, environment: environment }), state = await workload.setup(engine, adapter, round);
            if (adapter.memory) memoryBefore = await adapter.memory(engine, state);
            for (var warmup = 0; warmup < options.warmupSteps; warmup++) { if (workload.beforeStep) await workload.beforeStep(engine, state, warmup, true); await adapter.step(engine, workload.timeStep || 1 / 60); }
            for (var step = 0; step < options.measuredSteps; step++) { if (workload.beforeStep) await workload.beforeStep(engine, state, step, false); var started = physicsNow(); await adapter.step(engine, workload.timeStep || 1 / 60); if (adapter.synchronize) await adapter.synchronize(engine); samples.push(physicsNow() - started); }
            if (workload.validate) validation = await workload.validate(engine, state, options.maximumError);
            if (adapter.memory) memoryAfter = await adapter.memory(engine, state);
            if (adapter.diagnostics) diagnostics = await adapter.diagnostics(engine, state);
            if (workload.dispose) await workload.dispose(engine, state); if (adapter.dispose) await adapter.dispose(engine);
        }
        return { engine: engineName, workload: workloadName, timing: summarizePhysicsSamples(samples), memoryBefore: memoryBefore, memoryAfter: memoryAfter, validation: validation || { ok: true }, diagnostics: diagnostics };
    }
    async run(environment) {
        environment = environment || {}; var report = { format: "faoxom-v10-physics-certification-1", version: "v10", environment: environment, engines: {}, workloads: {}, missingEngines: this.missingEngines(), missingWorkloads: this.missingWorkloads(), wins: 0, losses: 0, inconclusive: 0, startedAt: new Date().toISOString() };
        for (var [ workloadName, workload ] of this.workloads) {
            var entries = {};
            for (var [ engineName, adapter ] of this.engines) try { entries[engineName] = await this.runOne(engineName, adapter, workloadName, workload, environment); } catch (error) { entries[engineName] = { engine: engineName, workload: workloadName, error: String(error && error.stack || error), validation: { ok: false } }; }
            var faoxom = entries.faoxomjs, comparisons = {};
            for (var engine of PHYSICS_REFERENCE_ENGINES) if (engine !== "faoxomjs" && entries[engine]) {
                var other = entries[engine], comparison = { proven: false };
                if (faoxom && faoxom.timing && other.timing && faoxom.validation && faoxom.validation.ok && other.validation && other.validation.ok && other.timing.medianMs > 0) {
                    comparison.correctness = true;
                    comparison.medianAdvantagePercent = (other.timing.medianMs - faoxom.timing.medianMs) / other.timing.medianMs * 100;
                    comparison.p95AdvantagePercent = other.timing.p95Ms > 0 ? (other.timing.p95Ms - faoxom.timing.p95Ms) / other.timing.p95Ms * 100 : null;
                    var faoxomMemory = physicsMemoryBytes(faoxom.memoryAfter), otherMemory = physicsMemoryBytes(other.memoryAfter);
                    comparison.memoryAdvantagePercent = faoxomMemory !== null && otherMemory !== null && otherMemory > 0 ? (otherMemory - faoxomMemory) / otherMemory * 100 : null;
                    comparison.proven = comparison.medianAdvantagePercent >= this.options.minimumAdvantagePercent && (comparison.p95AdvantagePercent === null || comparison.p95AdvantagePercent >= -this.options.maximumP95RegressionPercent) && comparison.memoryAdvantagePercent !== null && comparison.memoryAdvantagePercent >= -this.options.maximumMemoryRegressionPercent;
                } else comparison.correctness = false;
                comparisons[engine] = comparison; if (comparison.proven) report.wins++; else if (faoxom && faoxom.timing && other.timing) report.losses++; else report.inconclusive++;
            }
            report.workloads[workloadName] = { engines: entries, comparisons: comparisons };
        }
        report.finishedAt = new Date().toISOString(); report.ok = report.missingEngines.length === 0 && report.missingWorkloads.length === 0 && report.losses === 0 && report.inconclusive === 0; return report;
    }
}

export { PHYSICS_CERTIFICATION_WORKLOADS, PHYSICS_REFERENCE_ENGINES, PhysicsBackendRegistry, PhysicsCertificationSuite, summarizePhysicsSamples };
