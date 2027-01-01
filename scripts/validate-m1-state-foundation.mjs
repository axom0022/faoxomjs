import assert from "node:assert/strict";
import {
  AtomicGenerationStore, DeterministicTickRuntime, IndexedDBGenerationBackend,
  MemoryGenerationBackend, OPFSGenerationBackend, PersistentProjectStore,
  TraceRing, VersionedSchemaRegistry, cloneCanonical, stableStringify
} from "../src/extras/ProjectStateKernel.js";

const schemas = new VersionedSchemaRegistry()
  .define("project", 1, { fields: {
    name: { type: "string", required: true },
    entities: { type: "array", required: true, items: { type: "object" } },
    gravity: { type: "number", default: -9.81 }
  } })
  .define("project", 2, { fields: {
    name: { type: "string", required: true },
    entities: { type: "array", required: true, items: { type: "object" } },
    gravity: { type: "number", required: true },
    units: { type: "string", required: true, enum: [ "meters" ], default: "meters" }
  } })
  .migrate("project", 1, 2, value => ({ ...value, units: "meters" }));

assert.deepEqual(schemas.upgrade("project", 1, { name: "world", entities: [] }).value, { name: "world", entities: [], gravity: -9.81, units: "meters" });
assert.equal(schemas.validate("project", 2, { name: "world", entities: [], gravity: -9.81, units: "meters", unknown: true }).valid, false);
assert.equal(stableStringify({ b: 2, a: 1 }), stableStringify({ a: 1, b: 2 }));
const typed = cloneCanonical({ values: new Float32Array([ 1, 2, 3 ]), large: 9n });
assert.ok(typed.values instanceof Float32Array); assert.equal(typed.large, 9n);

const store = new PersistentProjectStore({ schemas, maximumNodes: 64 });
const root = await store.commit({ name: "world", entities: [] }, { schema: "project", version: 1, branch: "main", tick: 0 });
assert.equal(root.version, 2); assert.equal(root.data.units, "meters"); assert.ok(Object.isFrozen(root));
const left = await store.commit({ ...root.data, entities: [ { id: "player", x: 1 } ] }, { schema: "project", parent: root.hash, branch: "left", tick: 1 });
const right = await store.commit({ ...root.data, gravity: -3.71 }, { schema: "project", parent: root.hash, branch: "right", tick: 1 });
const patch = store.diff(root.hash, left.hash), applied = await store.apply(root.hash, patch, { branch: "applied", tick: 1 });
assert.equal(stableStringify(applied.data), stableStringify(left.data));
const merged = await store.merge(root.hash, left.hash, right.hash, { branch: "main", tick: 2 });
assert.equal(merged.merged, true); assert.equal(merged.node.data.entities.length, 1); assert.equal(merged.node.data.gravity, -3.71);
const conflicting = await store.commit({ ...root.data, gravity: -1.62 }, { schema: "project", parent: root.hash, branch: "moon" });
const conflict = await store.merge(root.hash, right.hash, conflicting.hash);
assert.equal(conflict.merged, false); assert.equal(conflict.conflicts.length, 1);
const resolved = await store.merge(root.hash, right.hash, conflicting.hash, { resolve: issue => issue.right });
assert.equal(resolved.node.data.gravity, -1.62);
assert.equal(store.history("main").length, 2);
store.prune();

let state = { position: 0, velocity: 0, eventTotal: 0, randomTotal: 0 };
const traceClock = { value: 0 }, trace = new TraceRing({ capacity: 16, clock: () => ++traceClock.value });
const runtime = new DeterministicTickRuntime({ tickRate: 60, maximumSubsteps: 4, maximumFrameMicros: 50000, seed: 12345, trace });
runtime.registerState("simulation", () => state, value => { state = value; });
runtime.addSystem("motion", frame => {
  if (frame.input) state.velocity += frame.input.acceleration;
  for (const event of frame.events) state.eventTotal += event.payload.value;
  state.randomTotal += frame.random.uint32();
  state.position += state.velocity;
}, 0);
for (let tick = 0; tick < 120; tick++) runtime.setInput(tick, { acceleration: tick % 10 === 0 ? 1 : 0 });
runtime.scheduleEvent(70, "player", "impulse", { value: 5 });
runtime.scheduleEvent(70, "player", "impulse", { value: 5 });
runtime.runTicks(60);
const checkpoint = runtime.checkpoint();
runtime.runTicks(60);
const expectedFingerprint = runtime.stateFingerprint(), expectedState = cloneCanonical(state);
runtime.restore(checkpoint).runTicks(60);
assert.equal(runtime.stateFingerprint(), expectedFingerprint); assert.deepEqual(state, expectedState);
assert.equal(runtime.report().stats.duplicateEvents, 2);
const advance = runtime.advance(1); assert.ok(advance.substeps <= 4); assert.ok(advance.droppedMicros > 0);
for (let index = 0; index < 20; index++) trace.event("test", `event-${index}`);
const traceSnapshot = trace.snapshot(); assert.equal(traceSnapshot.records.length, 16); assert.ok(traceSnapshot.dropped > 0);

const backend = new MemoryGenerationBackend(), generations = new AtomicGenerationStore(backend, { namespace: "certification" });
const first = await generations.save("slot-a", { tick: 1, state: expectedState }, { metadata: { schema: 2 } });
assert.deepEqual((await generations.load("slot-a")).value.state, expectedState);
backend.failAfterWrites = backend.writes + 2;
await assert.rejects(generations.save("slot-a", { tick: 2, state: { broken: true } }));
assert.equal((await generations.load("slot-a")).generation, first.generation, "failed save must preserve previous generation");
backend.failAfterWrites = Infinity;
const second = await generations.save("slot-a", { tick: 3, state: { healthy: true } });
const secondPath = `certification/slot-a/${second.generation}.bin`;
backend.files.get(secondPath)[0] ^= 255;
await assert.rejects(generations.load("slot-a"), /corrupt/);
const recovered = await generations.recover("slot-a");
assert.equal(recovered.generation, first.generation); assert.deepEqual(recovered.value.state, expectedState);
assert.equal(typeof OPFSGenerationBackend.create, "function"); assert.equal(typeof IndexedDBGenerationBackend.open, "function");

const report = {
  format: "faoxom-m1-state-foundation-1",
  schemas: schemas.manifest(),
  project: store.report(),
  deterministic: { fingerprint: expectedFingerprint, checkpointTick: checkpoint.tick, report: runtime.report() },
  trace: { retained: traceSnapshot.records.length, dropped: traceSnapshot.dropped },
  generations: generations.report(),
  correctness: true
};
console.log(JSON.stringify(report, null, 2));
