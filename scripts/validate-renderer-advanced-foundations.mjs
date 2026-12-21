import assert from "node:assert/strict";
import { LargeWorldOrigin } from "../src/renderers/LargeWorldOrigin.js";
import { LODRegionGraph } from "../src/renderers/LODRegionGraph.js";
import { WebGPUCompilationManager } from "../src/renderers/WebGPUCompilationManager.js";

const object = { position: { x: 125000, y: 20, z: -34000 }, updates: 0, updateMatrixWorld() { this.updates++; } };
const world = new LargeWorldOrigin({ threshold: 100000, granularity: 1000 }).register(object);
const shift = world.update(object.position);
assert.deepEqual(shift, { x: 125000, y: 0, z: -34000 });
assert.deepEqual(object.position, { x: 0, y: 20, z: 0 });
assert.deepEqual(world.localToGlobal(object.position), { x: 125000, y: 20, z: -34000 });
const split = world.split({ x: 1000000000.125, y: -2000000000.25, z: 3.5 });
assert.ok(Math.abs(split.high[0] + split.low[0] - 1000000000.125) < 1e-5);

const graph = new LODRegionGraph({ transitionFrames: 4 });
graph.addNode("low", { minimumPixels: 0, payload: "low" }).addNode("medium", { minimumPixels: 100, payload: "medium" }).addNode("high", { minimumPixels: 500, payload: "high" });
graph.connect("low", "medium").connect("medium", "high").setRegion("center", "low");
assert.equal(graph.select("center", 40, 0).current, "low");
const medium = graph.select("center", 120, 1);
assert.equal(medium.current, "medium");
assert.equal(medium.progress, .25);
assert.equal(graph.select("center", 800, 2).current, "high");
const restored = new LODRegionGraph().restore(graph.serialize());
assert.equal(restored.select("center", 800, 8).payload, "high");

const compilation = new WebGPUCompilationManager({ maximumEntries: 2 });
let calls = 0;
const first = compilation.compile("pipeline", async function() { calls++; return { ready: true }; });
const second = compilation.compile("pipeline", async function() { calls++; return { ready: false }; });
const results = await Promise.all([ first, second ]);
assert.equal(calls, 1);
assert.equal(results[0], results[1]);
assert.equal(compilation.report().stats.joined, 1);

console.log(JSON.stringify({ format: "faoxom-renderer-advanced-foundations-1", largeWorld: world.snapshot(), lod: { medium: medium, high: restored.select("center", 800, 9) }, compilation: compilation.report(), correctness: true }, null, 2));
