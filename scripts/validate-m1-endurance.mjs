import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { DeterministicTickRuntime, TraceRing } from "../src/extras/ProjectStateKernel.js";
import { CopyOnWritePageArena, GenerationalHandlePool } from "../src/extras/StateMemoryKernel.js";

globalThis.gc?.();
const started = performance.now(), memoryBefore = process.memoryUsage().heapUsed;
let state = { x: 0, checksum: 0 };
const trace = new TraceRing({ capacity: 1024 });
const runtime = new DeterministicTickRuntime({ tickRate: 60, maximumSubsteps: 8, seed: 0x12345678, trace });
runtime.registerState("world", () => state, value => { state = value; });
runtime.addSystem("endurance", frame => { const random = frame.random.uint32(); state.x = (state.x + (random & 1023)) >>> 0; state.checksum = Math.imul(state.checksum ^ state.x ^ frame.tick, 16777619) >>> 0; });
runtime.runTicks(240000);
const firstFingerprint = runtime.stateFingerprint(), firstState = { ...state };
const replayRuntime = new DeterministicTickRuntime({ tickRate: 60, maximumSubsteps: 8, seed: 0x12345678, trace: new TraceRing({ capacity: 16, enabled: false }) });
let replayState = { x: 0, checksum: 0 };
replayRuntime.registerState("world", () => replayState, value => { replayState = value; });
replayRuntime.addSystem("endurance", frame => { const random = frame.random.uint32(); replayState.x = (replayState.x + (random & 1023)) >>> 0; replayState.checksum = Math.imul(replayState.checksum ^ replayState.x ^ frame.tick, 16777619) >>> 0; });
replayRuntime.runTicks(240000);
assert.equal(replayRuntime.stateFingerprint(), firstFingerprint); assert.deepEqual(replayState, firstState);

const arena = new CopyOnWritePageArena({ pageSize: 4096, maximumBytes: 8 * 1024 * 1024 });
arena.reserve(256 * 1024); const baseline = arena.report().physicalPages;
for (let index = 0; index < 5000; index++) { const name = `branch-${index}`; arena.fork(name); const bytes = new Uint32Array([index, index ^ 0x55aa55aa]); arena.write(name, (index * 97) % (arena.length - bytes.byteLength), bytes); arena.release(name); }
assert.equal(arena.report().physicalPages, baseline, "released branches leaked physical pages"); assert.equal(arena.report().branches.length, 1);

const handles = new GenerationalHandlePool({ maximumHandles: 4096 }), live = new Array(2048).fill(null);
for (let index = 0; index < 200000; index++) { const slot = index % live.length, removed = live[slot]; if (removed) { assert.equal(handles.remove(removed), true); assert.equal(handles.has(removed), false); } live[slot] = handles.create(index); }
for (const handle of live) if (handle) handles.remove(handle);
assert.equal(handles.report().active, 0); assert.ok(handles.report().stats.reused > 190000);

globalThis.gc?.();
const elapsedMs = performance.now() - started, memoryAfter = process.memoryUsage().heapUsed, traceReport = trace.snapshot();
assert.equal(traceReport.records.length, 1024); assert.ok(traceReport.dropped > 400000); assert.ok(elapsedMs < 30000, `M1 endurance exceeded 30 seconds: ${elapsedMs}`); assert.ok(memoryAfter - memoryBefore < 16 * 1024 * 1024, `M1 endurance retained too much heap: ${memoryAfter - memoryBefore}`);
const report = { format: "faoxom-m1-endurance-1", ticksPerRun: 240000, deterministicRuns: 2, fingerprint: firstFingerprint, branchCycles: 5000, handleCycles: 200000, trace: { retained: traceReport.records.length, dropped: traceReport.dropped }, arena: arena.report(), handles: handles.report(), memory: { before: memoryBefore, after: memoryAfter, delta: memoryAfter - memoryBefore }, elapsedMs, correctness: true };
console.log(JSON.stringify(report, null, 2));
