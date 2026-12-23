import assert from "node:assert/strict";
import { WorldExecutionPlan } from "../src/renderers/WorldExecutionPlan.js";
import { RealityCompiler } from "../src/renderers/RealityCompiler.js";
import { ConservativeVisibilitySystem } from "../src/renderers/ConservativeVisibilitySystem.js";
import { ParallelWorkerTaskGraph } from "../src/extras/ParallelWorkerTaskGraph.js";
import { ExactAdaptiveSimulationScheduler } from "../src/extras/ExactAdaptiveSimulationScheduler.js";
import { IncrementalStateArchive } from "../src/extras/IncrementalStateArchive.js";
import { DeterministicIslandScheduler } from "../src/extras/DeterministicIslandScheduler.js";

const objects = [ { id: "a", geometryId: 1, materialId: 1, version: 0 }, { id: "b", geometryId: 1, materialId: 1, version: 0 } ];
const plan = new WorldExecutionPlan({ smallSceneThreshold: 8 }).compile(objects);
assert.equal(plan.report().smallSceneFastPath, true);
assert.equal(plan.batches.size, 1);
assert.equal(plan.executeSmall(function(records) { return records.length; }), 2);
plan.compile(objects);
assert.equal(plan.report().stats.reused, 2);
plan.update("a", { visible: false });
let uploaded = 0;
assert.equal(plan.flush(function(records) { uploaded = records.length; }), 1);
assert.equal(uploaded, 1);
plan.addDependency("render", "visibility");
assert.deepEqual(plan.executionOrder([ "render" ]), [ "visibility", "render" ]);
const compiledPlan = new WorldExecutionPlan, compiledArtifact = await new RealityCompiler().register("execution", { run: async function(input) { return input.world.objects.length; } }).compileWorldExecutionPlan({ objects: objects }, compiledPlan);
assert.equal(compiledArtifact.ok, true);
assert.equal(compiledPlan.records.length, 2);

const commits = [];
const graph = new ParallelWorkerTaskGraph().add("physics", { run: async function() { return 2; }, commit() { commits.push("physics"); } }).add("animation", { run: async function() { return 3; }, commit() { commits.push("animation"); } }).add("render", { dependencies: [ "physics", "animation" ], run: async function(input) { return input.dependencies.physics + input.dependencies.animation; }, commit() { commits.push("render"); } });
const graphResult = await graph.execute();
assert.equal(graphResult.outputs.get("render"), 5);
assert.deepEqual(commits, [ "physics", "animation", "render" ]);
assert.equal(graphResult.waves, 2);

const visibility = new ConservativeVisibilitySystem({ confirmations: 2, transitionFrames: 4 });
const visibleObject = { id: "cube", version: 1, bounds: { center: [ 0, 0, 0 ], radius: 1 }, projectedPixels: 200, levels: [ { minimumPixels: 100, name: "high" }, { minimumPixels: 0, name: "low" } ] };
const occlusion = function(object, context) { return { occluded: true, conservative: true, cameraToken: context.cameraToken, objectVersion: object.version }; };
visibility.beginFrame("camera-a");
assert.equal(visibility.test(visibleObject, { cameraToken: "camera-a", occlusion: occlusion }).visible, true);
visibility.beginFrame("camera-a");
assert.equal(visibility.test(visibleObject, { cameraToken: "camera-a", occlusion: occlusion }).visible, false);
visibility.beginFrame("camera-b");
assert.equal(visibility.test(visibleObject, { cameraToken: "camera-b", occlusion: occlusion }).visible, true);
visibleObject.version++;
visibility.beginFrame("camera-b");
assert.equal(visibility.test(visibleObject, { cameraToken: "camera-b", occlusion: occlusion }).visible, true);
assert.equal(visibility.report().unlimitedOcclusionCandidates, true);

class CounterSystem {
    constructor() { this.value = 0; }
    exactBatchStep(steps) { this.value += steps; }
    snapshot() { return { value: this.value }; }
    restore(state) { this.value = state.value; }
}
const counter = new CounterSystem, adaptive = new ExactAdaptiveSimulationScheduler().add("far", { physics: counter }, { importance: 0 });
for (let tick = 0; tick < 10; tick++) adaptive.update(function() { return 0; });
assert.equal(counter.value, 1);
assert.equal(adaptive.materialize("far").state.systems.physics.value, 10);
assert.equal(adaptive.report().exact, true);
const adaptiveSnapshot = adaptive.snapshot();
const restoredCounter = new CounterSystem;
const restoredAdaptive = new ExactAdaptiveSimulationScheduler().restore(adaptiveSnapshot, function() { return { physics: restoredCounter }; });
assert.equal(restoredCounter.value, 10);
assert.equal(restoredAdaptive.verify(restoredAdaptive.synchronizationPacket()).synchronized, true);

const archive = new IncrementalStateArchive();
const firstManifest = archive.capture({ physics: { tick: 1, values: new Float32Array([ 1, 2 ]) }, world: { day: 3 } }, { tick: 1 });
const secondManifest = archive.capture({ physics: { tick: 2, values: new Float32Array([ 1, 2 ]) }, world: { day: 3 } }, { tick: 2, base: firstManifest.id });
assert.deepEqual(secondManifest.changed, [ "physics" ]);
const restoredState = archive.restore(secondManifest);
assert.ok(restoredState.sections.physics.values instanceof Float32Array);
assert.deepEqual(Array.from(restoredState.sections.physics.values), [ 1, 2 ]);
const importedArchive = new IncrementalStateArchive();
const importedId = importedArchive.import(archive.export(secondManifest));
assert.equal(importedArchive.restore(importedId).sections.physics.tick, 2);

const body = { id: 1, linearVelocity: [ 0, 0, 0 ], angularVelocity: [ 0, 0, 0 ], force: [ 0, 0, 0 ], torque: [ 0, 0, 0 ], sleeping: false };
const island = { id: 1, bodies: [ body ], pairs: [], constraints: [] };
const islands = new DeterministicIslandScheduler({ validationFrames: 2 });
islands.classify([ island ]);
islands.classify([ island ]);
assert.equal(islands.classify([ island ])[0].active, false);
body.force[0] = 1;
assert.equal(islands.classify([ island ])[0].active, true);
let solved = 0;
const solveReport = await islands.solve([ island ], { solve() { solved++; } }, 1 / 60);
assert.equal(solveReport.accuracyReduced, false);
assert.equal(solved, 1);
const parallelCommits = [], parallelReport = await islands.solve([ island ], { prepare(value) { return value.id; }, solvePrepared(value) { return value * 2; }, commit(value, result) { parallelCommits.push([ value, result ]); } }, 1 / 60, new ParallelWorkerTaskGraph());
assert.equal(parallelReport.deterministic, true);
assert.deepEqual(parallelCommits, [ [ 1, 2 ] ]);
console.log("Execution optimization validation passed");
