const PHYSICS_RUNNER_KINDS = Object.freeze([ "native", "threaded-wasm", "browser", "node", "correctness", "memory", "endurance" ]);
const PHYSICS_ENDURANCE_PROFILES = Object.freeze({ oneHour: 3600000, eightHours: 28800000, twentyFourHours: 86400000 });

function runnerNow() { return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now(); }
function runnerPercentile(values, amount) { if (!values.length) return 0; var sorted = values.slice().sort(function(a, b) { return a - b; }); return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * amount))]; }
function runnerSummary(values) { var sum = 0, min = Infinity, max = -Infinity; for (var index = 0; index < values.length; index++) { var value = values[index]; sum += value; if (value < min) min = value; if (value > max) max = value; } return { samples: values.length, meanMs: values.length ? sum / values.length : 0, medianMs: runnerPercentile(values, .5), p95Ms: runnerPercentile(values, .95), p99Ms: runnerPercentile(values, .99), minMs: values.length ? min : 0, maxMs: values.length ? max : 0 }; }

class RunnerTimingAccumulator {
    constructor(maxSamples) { this.maxSamples = Math.max(1000, maxSamples || 100000); this.values = []; this.count = 0; this.sum = 0; this.min = Infinity; this.max = -Infinity; }
    add(value) { this.count++; this.sum += value; if (value < this.min) this.min = value; if (value > this.max) this.max = value; if (this.values.length < this.maxSamples) this.values.push(value); else this.values[(this.count * 2654435761 >>> 0) % this.maxSamples] = value; }
    summary() { return { samples: this.count, percentileSamples: this.values.length, meanMs: this.count ? this.sum / this.count : 0, medianMs: runnerPercentile(this.values, .5), p95Ms: runnerPercentile(this.values, .95), p99Ms: runnerPercentile(this.values, .99), minMs: this.count ? this.min : 0, maxMs: this.count ? this.max : 0 }; }
}

class PhysicsExecutionRunner {
    constructor(kind, options) { this.kind = kind; this.options = options || {}; this.name = this.options.name || kind; this.execute = this.options.execute || null; this.available = this.options.available === undefined ? !!this.execute : this.options.available; }
    async run(context) {
        var startedAt = new Date().toISOString(), started = runnerNow();
        if (!this.available || !this.execute) return { kind: this.kind, name: this.name, ok: false, unavailable: true, reason: this.options.reason || "runner is not configured", startedAt: startedAt, durationMs: 0 };
        try { var evidence = await this.execute(context || {}, this.options); return { kind: this.kind, name: this.name, ok: evidence && evidence.ok !== false, unavailable: false, startedAt: startedAt, finishedAt: new Date().toISOString(), durationMs: runnerNow() - started, evidence: evidence }; }
        catch (error) { return { kind: this.kind, name: this.name, ok: false, unavailable: false, startedAt: startedAt, finishedAt: new Date().toISOString(), durationMs: runnerNow() - started, error: String(error && error.stack || error) }; }
    }
}

class NativePhysicsRunner extends PhysicsExecutionRunner { constructor(options) { super("native", options); } }
class BrowserPhysicsRunner extends PhysicsExecutionRunner { constructor(options) { super("browser", options); } }
class NodePhysicsRunner extends PhysicsExecutionRunner { constructor(options) { super("node", options); } }

class ThreadedWasmPhysicsRunner extends PhysicsExecutionRunner {
    constructor(options) { super("threaded-wasm", options); }
    async run(context) {
        var supported = typeof WebAssembly !== "undefined" && typeof SharedArrayBuffer !== "undefined";
        if (!supported) return { kind: this.kind, name: this.name, ok: false, unavailable: true, reason: "WebAssembly and SharedArrayBuffer are required", durationMs: 0 };
        return super.run(Object.assign({ wasm: WebAssembly, sharedArrayBuffer: true, hardwareConcurrency: typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 1 : 1 }, context || {}));
    }
}

class PhysicsCorrectnessRunner extends PhysicsExecutionRunner {
    constructor(options) { super("correctness", options); this.cases = this.options.cases || []; this.maximumError = this.options.maximumError === undefined ? 1e-5 : this.options.maximumError; }
    async run(context) {
        var results = [], passed = 0;
        for (var index = 0; index < this.cases.length; index++) { var test = this.cases[index]; try { var result = await test.run(context || {}, test); var error = result && result.error === undefined ? 0 : result.error; var ok = result && result.ok !== false && Number.isFinite(error) && error <= (test.maximumError === undefined ? this.maximumError : test.maximumError); results.push({ name: test.name || "case-" + index, ok: ok, error: error, evidence: result }); if (ok) passed++; } catch (exception) { results.push({ name: test.name || "case-" + index, ok: false, exception: String(exception && exception.stack || exception) }); } }
        return { kind: this.kind, name: this.name, ok: results.length > 0 && passed === results.length, unavailable: results.length === 0, passed: passed, total: results.length, maximumError: this.maximumError, cases: results };
    }
}

class PhysicsMemoryRunner extends PhysicsExecutionRunner {
    constructor(options) { super("memory", options); this.sample = this.options.sample || null; this.operation = this.options.operation || null; this.iterations = Math.max(1, this.options.iterations || 600); this.maximumGrowthBytes = this.options.maximumGrowthBytes === undefined ? 0 : this.options.maximumGrowthBytes; }
    async run(context) {
        if (!this.sample || !this.operation) return { kind: this.kind, name: this.name, ok: false, unavailable: true, reason: "sample() and operation() are required" };
        var samples = [], before = await this.sample(context || {});
        for (var index = 0; index < this.iterations; index++) { await this.operation(context || {}, index); if (index === 0 || index === this.iterations - 1 || index % Math.max(1, Math.floor(this.iterations / 20)) === 0) samples.push(await this.sample(context || {})); }
        var after = await this.sample(context || {}), beforeBytes = before.bytes === undefined ? before : before.bytes, afterBytes = after.bytes === undefined ? after : after.bytes, growthBytes = afterBytes - beforeBytes;
        return { kind: this.kind, name: this.name, ok: Number.isFinite(growthBytes) && growthBytes <= this.maximumGrowthBytes, unavailable: false, iterations: this.iterations, before: before, after: after, growthBytes: growthBytes, maximumGrowthBytes: this.maximumGrowthBytes, samples: samples };
    }
}

class PhysicsEnduranceRunner extends PhysicsExecutionRunner {
    constructor(options) { super("endurance", options); this.durationMs = this.options.durationMs || PHYSICS_ENDURANCE_PROFILES.oneHour; this.step = this.options.step || null; this.sample = this.options.sample || null; this.sampleEvery = Math.max(1, this.options.sampleEvery || 600); this.maximumTelemetrySamples = Math.max(100, this.options.maximumTelemetrySamples || 10000); this.maximumErrors = this.options.maximumErrors === undefined ? 0 : this.options.maximumErrors; this.maximumP99Ms = this.options.maximumP99Ms === undefined ? Infinity : this.options.maximumP99Ms; }
    async run(context) {
        if (!this.step) return { kind: this.kind, name: this.name, ok: false, unavailable: true, reason: "step() is required" };
        var started = runnerNow(), times = new RunnerTimingAccumulator(this.options.maximumTimingSamples), errors = [], samples = [], steps = 0, signal = context && context.signal;
        while (runnerNow() - started < this.durationMs) { if (signal && signal.aborted) break; var tick = runnerNow(); try { await this.step(context || {}, steps); } catch (error) { errors.push(String(error && error.stack || error)); } times.add(runnerNow() - tick); steps++; if (this.sample && (steps === 1 || steps % this.sampleEvery === 0)) { var telemetry = await this.sample(context || {}, steps); if (samples.length < this.maximumTelemetrySamples) samples.push(telemetry); else samples[(steps * 2654435761 >>> 0) % this.maximumTelemetrySamples] = telemetry; } }
        var elapsedMs = runnerNow() - started, timing = times.summary(), completed = elapsedMs >= this.durationMs;
        return { kind: this.kind, name: this.name, ok: completed && errors.length <= this.maximumErrors && timing.p99Ms <= this.maximumP99Ms, unavailable: false, requestedDurationMs: this.durationMs, elapsedMs: elapsedMs, completed: completed, steps: steps, errors: errors, timing: timing, samples: samples };
    }
}

class PhysicsExecutionMatrix {
    constructor(options) { this.options = options || {}; this.runners = new Map; }
    add(runner) { if (!runner || !PHYSICS_RUNNER_KINDS.includes(runner.kind)) throw new TypeError("invalid physics execution runner"); if (!this.runners.has(runner.kind)) this.runners.set(runner.kind, []); this.runners.get(runner.kind).push(runner); return this; }
    missing() { var matrix = this; return PHYSICS_RUNNER_KINDS.filter(function(kind) { return !matrix.runners.has(kind) || matrix.runners.get(kind).length === 0; }); }
    async run(context) {
        var report = { format: "faoxom-v10-physics-execution-matrix-1", version: "v10", startedAt: new Date().toISOString(), environment: context && context.environment || {}, missing: this.missing(), runners: {}, passed: 0, failed: 0, unavailable: 0 };
        for (var kind of PHYSICS_RUNNER_KINDS) { var group = this.runners.get(kind) || [], results = []; for (var index = 0; index < group.length; index++) { var result = await group[index].run(context || {}); results.push(result); if (result.unavailable) report.unavailable++; else if (result.ok) report.passed++; else report.failed++; } report.runners[kind] = results; }
        report.finishedAt = new Date().toISOString(); report.ok = report.missing.length === 0 && report.failed === 0 && report.unavailable === 0; return report;
    }
}

export { BrowserPhysicsRunner, NativePhysicsRunner, NodePhysicsRunner, PHYSICS_ENDURANCE_PROFILES, PHYSICS_RUNNER_KINDS, PhysicsCorrectnessRunner, PhysicsEnduranceRunner, PhysicsExecutionMatrix, PhysicsExecutionRunner, PhysicsMemoryRunner, ThreadedWasmPhysicsRunner };
