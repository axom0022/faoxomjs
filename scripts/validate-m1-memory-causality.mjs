import assert from "node:assert/strict";
import {
  CausalMutationGraph, CopyOnWritePageArena, DirtyHierarchy,
  GenerationalHandlePool, MemoryBudgetLedger, MortonSpatialIndex,
  QualityFallbackController, morton3D
} from "../src/extras/StateMemoryKernel.js";

const arena = new CopyOnWritePageArena({ pageSize: 256, maximumBytes: 1024 * 1024 });
const region = arena.reserve(4096);
const initial = Uint8Array.from({ length: region.byteLength }, (_, index) => index & 255);
arena.write("main", region.address, initial);
const mainFingerprint = arena.fingerprint("main");
arena.fork("alternate");
const replacement = new Uint8Array(400).fill(219);
arena.write("alternate", 240, replacement);
assert.deepEqual(arena.read("main", 240, 400), initial.slice(240, 640), "copy-on-write branch changed its parent");
assert.deepEqual(arena.read("alternate", 240, 400), replacement);
assert.equal(arena.fingerprint("main"), mainFingerprint);
assert.notEqual(arena.fingerprint("alternate"), mainFingerprint);
assert.ok(arena.report().stats.copiedPages >= 3, "cross-page write must copy shared pages only");
arena.fork("alternate-child", "alternate");
assert.equal(arena.fingerprint("alternate-child"), arena.fingerprint("alternate"));
arena.release("alternate-child");

const handles = new GenerationalHandlePool({ maximumHandles: 4096 }), created = [];
for (let index = 0; index < 2000; index++) created.push(handles.create({ id: index }));
for (let index = 0; index < created.length; index += 2) assert.equal(handles.remove(created[index]), true);
for (let index = 0; index < created.length; index += 2) assert.equal(handles.has(created[index]), false);
const replacements = [];
for (let index = 0; index < 1000; index++) replacements.push(handles.create({ replacement: index }));
for (const handle of replacements) assert.ok(handle.generation > 1, "reused handles require a new generation");
for (let index = 1; index < created.length; index += 2) assert.equal(handles.get(created[index]).id, index);
const handleSnapshot = handles.snapshot(), restoredHandles = new GenerationalHandlePool().restore(handleSnapshot);
assert.deepEqual(restoredHandles.report(), handles.report());

const dirty = new DirtyHierarchy({ maximumNodes: 4096 });
dirty.register("world");
for (let regionIndex = 0; regionIndex < 32; regionIndex++) {
  const regionId = `region-${regionIndex}`; dirty.register(regionId, "world");
  for (let entity = 0; entity < 32; entity++) dirty.register(`${regionId}/entity-${entity}`, regionId);
}
dirty.compile().mark("region-7");
const regionDirty = dirty.consume();
assert.equal(regionDirty.length, 33); assert.equal(regionDirty[0], "region-7");
dirty.mark("world");
assert.equal(dirty.consume().length, 1057, "root invalidation must reach every descendant");

assert.equal(morton3D(0, 0, 0), 0n);
assert.equal(morton3D(1, 0, 0), 1n);
assert.equal(morton3D(0, 1, 0), 2n);
assert.equal(morton3D(0, 0, 1), 4n);
const spatial = new MortonSpatialIndex({ cellSize: 2, maximumCellsPerQuery: 10000 });
for (let x = -10; x <= 10; x++) for (let z = -10; z <= 10; z++) spatial.insert(`${x}:${z}`, [ x, 0, z ], { x, z });
const nearby = spatial.queryRadius([ 0, 0, 0 ], 2.01);
assert.equal(nearby.length, 13); assert.ok(nearby.some(record => record.id === "0:0"));
spatial.update("0:0", [ 100, 0, 100 ]);
assert.equal(spatial.queryRadius([ 0, 0, 0 ], .1).length, 0);
assert.equal(spatial.ordered().length, 441);
await assert.rejects(async () => spatial.queryRadius([ 0, 0, 0 ], 1000), /cell budget/);

const causal = new CausalMutationGraph({ maximumMutations: 20000 }), mutations = [];
mutations.push(causal.append({ actor: "builder", tick: 0, operation: "create", target: "city", payload: { blocks: 1 } }));
for (let index = 1; index < 10000; index++) mutations.push(causal.append({ actor: index % 2 ? "traffic" : "builder", tick: index, operation: "update", target: `cell-${index}`, payload: { value: index }, dependencies: [ mutations[index - 1].id ] }));
const affected = causal.affected([ mutations[9000].id ]);
assert.equal(affected.length, 1000); assert.equal(affected[0].tick, 9000); assert.equal(affected.at(-1).tick, 9999);
let replayChecksum = 0;
const replay = causal.replay([ mutations[9990].id ], mutation => replayChecksum = (replayChecksum + mutation.tick) >>> 0);
assert.equal(replay.mutations.length, 10); assert.ok(replayChecksum > 0);
assert.throws(() => causal.append({ actor: "bad", dependencies: [ "missing" ] }), /Unknown causal dependency/);

const memory = new MemoryBudgetLedger({ budgets: { geometry: 1024, textures: 2048 } });
const geometry = memory.allocate("geometry", 512), texture = memory.allocate("textures", 1536);
assert.equal(memory.pressure("geometry"), .5); assert.equal(memory.pressure("textures"), .75);
assert.throws(() => memory.resize(geometry, 2048), /budget exceeded/);
memory.resize(geometry, 768); memory.release(texture);
assert.equal(memory.report().categories.find(entry => entry.category === "geometry").highWater, 768);

const quality = new QualityFallbackController({ minimumDwellFrames: 1, upgradeThreshold: .75 });
quality.addLevel("ultra", { rank: 3, maximumFrameMs: 12, maximumMemoryPressure: .6, values: { resolution: 1 } });
quality.addLevel("balanced", { rank: 2, maximumFrameMs: 18, maximumMemoryPressure: .8, values: { resolution: .8 } });
quality.addLevel("safe", { rank: 1, maximumFrameMs: 33, maximumMemoryPressure: 1, values: { resolution: .5 } });
assert.equal(quality.evaluate({ frameMs: 8, memoryPressure: .3 }).id, "ultra");
assert.equal(quality.evaluate({ frameMs: 25, memoryPressure: .95 }).id, "safe");
assert.equal(quality.evaluate({ frameMs: 17, memoryPressure: .7 }).id, "safe", "upgrade hysteresis must reject marginal headroom");
assert.equal(quality.evaluate({ frameMs: 10, memoryPressure: .5 }).id, "balanced", "quality must recover one fitting tier with headroom");

const report = {
  format: "faoxom-m1-memory-causality-1",
  arena: arena.report(), handles: handles.report(), dirty: dirty.report(), spatial: spatial.report(), causal: causal.report(), memory: memory.report(), quality: quality.report(), correctness: true
};
console.log(JSON.stringify(report, null, 2));
