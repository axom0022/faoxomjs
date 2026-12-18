import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { PhysXomAccelerator } from "../src/extras/PhysXom.js";
import { Vector3 } from "../src/math/index.js";
const bodies = 1000000, steps = 100, rounds = 5, gravity = new Vector3(0, -9.81, 0), dt = 1 / 60;
function fill(store) { for (let index = 0; index < bodies; index++) { const handle = store.create({ mass: 1, position: { x: index, y: 10, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, velocity: { x: 0, y: 0, z: 0 } }); store.userBodies[handle.index] = null; } }
async function run(backend, threads) { const engine = new PhysXomAccelerator({ backend, threads, capacity: bodies, gravity }); fill(engine.bodyStore); await engine.init(); for (let warmup = 0; warmup < 10; warmup++) await engine.step(dt); const started = performance.now(); for (let step = 0; step < steps; step++) await engine.step(dt); const elapsedMs = performance.now() - started; const state = { y: engine.bodyStore.position[1], vy: engine.bodyStore.linearVelocity[1], memoryBytes: engine.backend.memory.buffer.byteLength }; await engine.dispose(); return { elapsedMs, ...state }; }
const scalarRounds = [], threadedRounds = [];
for (let round = 0; round < rounds; round++) { const scalar = await run("wasm-scalar", 1), threaded = await run("wasm-threads", 4); assert.ok(Math.abs(scalar.y - threaded.y) < 1e-4 && Math.abs(scalar.vy - threaded.vy) < 1e-4); scalarRounds.push(scalar); threadedRounds.push(threaded); }
function summarize(values) { const sorted = values.map(value => value.elapsedMs).sort((a, b) => a - b); return { rounds: values, medianMs: sorted[2], p95Ms: sorted[4], memoryBytes: values[0].memoryBytes }; }
const scalar = summarize(scalarRounds), threaded = summarize(threadedRounds), medianAdvantagePercent = (scalar.medianMs / threaded.medianMs - 1) * 100, p95AdvantagePercent = (scalar.p95Ms / threaded.p95Ms - 1) * 100, memoryAdvantagePercent = (scalar.memoryBytes / threaded.memoryBytes - 1) * 100;
assert.ok(medianAdvantagePercent >= 10, `threaded-WASM median advantage ${medianAdvantagePercent}% is below 10%`); assert.ok(p95AdvantagePercent >= 0, `threaded-WASM p95 regressed by ${-p95AdvantagePercent}%`); assert.ok(memoryAdvantagePercent >= 0, `threaded-WASM memory regressed by ${-memoryAdvantagePercent}%`);
console.log(JSON.stringify({ format: "faoxom-v10-threaded-wasm-validation-1", correctness: true, bodies, steps, rounds, scalar, threaded, medianAdvantagePercent, p95AdvantagePercent, memoryAdvantagePercent }, null, 2));
