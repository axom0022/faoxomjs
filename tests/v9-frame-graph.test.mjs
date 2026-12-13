import assert from "node:assert/strict";
import { FrameGraph } from "../src/renderers/FrameGraph.js";

const submitted = [];
const device = {
    textures: [], buffers: [],
    createTexture(options) { const value = { options, destroyed: false, createView() { return {}; }, destroy() { this.destroyed = true; } }; this.textures.push(value); return value; },
    createBuffer(options) { const value = { options, destroyed: false, destroy() { this.destroyed = true; } }; this.buffers.push(value); return value; },
    createCommandEncoder() { return { finish() { return {}; } }; },
    queue: { submit(commands) { submitted.push(commands); } }
};
const outputA = { imported: "a" }, outputB = { imported: "b" };
const graph = new FrameGraph(device);
graph.addTexture("tempA", { width: 4, height: 4 });
graph.addTexture("tempB", { width: 4, height: 4 });
graph.addBuffer("state", { size: 13 });
graph.importTexture("outputA", outputA).importTexture("outputB", outputB);
const executed = [];
graph.addPass("read-before-write", { reads: ["state"], writes: ["tempA"], execute: () => executed.push("read-before-write") });
graph.addPass("write-after-read", { writes: ["state"], sideEffect: true, execute: context => { context.buffer("state"); executed.push("write-after-read"); } });
graph.addPass("consume-a", { reads: ["tempA"], writes: ["outputA"], execute: context => { context.view("tempA"); executed.push("consume-a"); } });
graph.addPass("produce-b", { writes: ["tempB"], execute: () => executed.push("produce-b") });
graph.addPass("consume-b", { reads: ["tempB"], writes: ["outputB"], execute: context => { context.view("tempB"); executed.push("consume-b"); } });
graph.addPass("dead", { writes: ["tempA"] });
graph.compile();
assert.deepEqual(graph.compiledOrder(), ["read-before-write", "write-after-read", "consume-a", "produce-b", "consume-b"]);
assert.ok(graph.compiled.edges.some(edge => edge.kind === "WAR" && edge.from === 0 && edge.to === 1));
assert.ok(graph.culledPasses().includes("dead"));
assert.equal(graph.aliasMap().tempA, graph.aliasMap().tempB, "non-overlapping textures alias");
graph.execute();
assert.deepEqual(executed, ["read-before-write", "write-after-read", "consume-a", "produce-b", "consume-b"]);
assert.equal(device.buffers[0].options.size, 16);
assert.ok((device.buffers[0].options.usage & 128) !== 0, "default buffer includes STORAGE usage");
assert.equal(submitted.length, 1);
graph.dispose();
assert.equal(device.textures[0].destroyed, true);
assert.equal(device.buffers[0].destroyed, true);
console.log("v9 frame graph: ok");
