import assert from "node:assert/strict";
import { SemanticLODManager } from "../src/extras/SemanticLOD.js";

const makeLevels = () => [ { visible: false }, { visible: false }, { visible: false } ];
const representations = [
    { id: "hero", minPixels: 80, triangles: 1000, drawCalls: 2, memoryBytes: 4000 },
    { id: "reduced", minPixels: 20, triangles: 300, drawCalls: 1, memoryBytes: 1200 },
    { id: "impostor", minPixels: 0, triangles: 20, drawCalls: 1, memoryBytes: 128 }
];
const lod = new SemanticLODManager({ capacity: 16, cooldownFrames: 0, hysteresis: 0 });
const propObjects = makeLevels(), criticalObjects = makeLevels();
const prop = lod.register({ position: { x: 0, y: 0, z: -10 }, radius: 1, category: "prop", representations, object: propObjects });
const critical = lod.register({ position: { x: 2, y: 0, z: -10 }, radius: 1, category: "gameplay", critical: true, representations, object: criticalObjects });
let result = lod.select({ position: { x: 0, y: 0, z: 0 }, fovY: Math.PI / 3, viewportHeight: 1080 }, { triangles: 1300, drawCalls: 3, memoryBytes: 10000 });
assert.equal(result.withinBudget, true);
assert.equal(result.selected.find(item => item.handle === critical).representation.id, "hero");
assert.notEqual(result.selected.find(item => item.handle === prop).representation.id, "hero");
assert.equal(criticalObjects[0].visible, true);
assert.equal(propObjects.filter(object => object.visible).length, 1);
assert.equal(lod.gpuSnapshot().length, 16);
lod.update(prop, { position: { x: 0, y: 0, z: -1000 } });
result = lod.select({ x: 0, y: 0, z: 0, fovY: Math.PI / 3, viewportHeight: 1080 }, { triangles: Infinity, drawCalls: Infinity, memoryBytes: Infinity });
assert.equal(result.selected.find(item => item.handle === prop).representation.id, "impostor");
lod.update(prop, { visible: false });
result = lod.select({ x: 0, y: 0, z: 0 });
assert.equal(result.selected.find(item => item.handle === prop).representation, null);
assert.equal(propObjects.every(object => object.visible === false), true);
lod.unregister(prop);
assert.throws(() => lod.update(prop, {}), /stale/);
assert.equal(lod.report().count, 1);
lod.clear();
assert.equal(lod.count, 0);
console.log("Semantic LOD passed");
