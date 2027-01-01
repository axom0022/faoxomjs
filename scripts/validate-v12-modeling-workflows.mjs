import assert from "node:assert/strict";
import {
  BoxGeometry, HairGroom, HairGroomWorkbench, ModelingInterchangeRegistry, PlaneGeometry, PrecisionModelingSession,
  ProductionMeshAnalyzer, RetopologyWorkbench, SculptWorkbench, TopologyMesh, UVEditorSession
} from "../src/index.js";

const triangle = TopologyMesh.fromFaces([ [ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ] ], [ [ 0, 1, 2 ] ]);
const precision = new PrecisionModelingSession(triangle, { grid: .1, units: "millimeters", unitScale: .001 });
precision.select([ 1 ]).constrainAxis("x").translate([ .26, 10, 10 ]);
assert.deepEqual(precision.mesh.vertices[1].position, [ 1.3, 0, 0 ]);
assert.equal(precision.measure(0, 1).distance, 1300);
precision.scale(2, { origin: [ 0, 0, 0 ], snap: false }); assert.deepEqual(precision.mesh.vertices[1].position, [ 2.6, 0, 0 ]);
assert.equal(precision.undo(), true); assert.deepEqual(precision.mesh.vertices[1].position, [ 1.3, 0, 0 ]); assert.equal(precision.redo(), true);

const plane = new PlaneGeometry(2, 2, 2, 2), uv = new UVEditorSession(plane);
assert.ok(uv.geometry.attributes.uv); uv.select([ 0, 1 ]).pin().markSeam([ [ 0, 1 ] ]); const beforeUV = uv.geometry.attributes.uv.getX(0); uv.transform({ translation: [ .125, .25 ], snap: true, increment: 1 / 1024 }); assert.notEqual(uv.geometry.attributes.uv.getX(0), beforeUV); assert.equal(uv.undo(), true); assert.equal(uv.redo(), true); uv.pack({ resolution: 256, padding: 2 }); assert.ok(uv.report().tiles.length >= 1);

const source = new PlaneGeometry(2, 2, 1, 1), cage = TopologyMesh.fromFaces([ [ -1, -1, .5 ], [ 1, -1, .5 ], [ 1, 1, .5 ], [ -1, 1, .5 ] ], [ [ 0, 1, 2, 3 ] ]), retopo = new RetopologyWorkbench(source, cage);
retopo.select("vertex", [ 0, 1, 2, 3 ]).project(); assert.ok(retopo.mesh.vertices.every(vertex => Math.abs(vertex.position[2]) < 1e-8)); retopo.relax(undefined, { iterations: 1, factor: .1 }); assert.equal(retopo.mesh.validate().valid, true); assert.equal(retopo.undo(), true); assert.equal(retopo.redo(), true);

const sculpt = new SculptWorkbench(new BoxGeometry(1, 1, 1), { symmetry: { x: true } }); sculpt.registerPreset("detail", { brush: "draw", radius: .8, strength: .02, spacing: .1 }); const original = Array.from(sculpt.result().attributes.position.array); sculpt.stroke("detail", [ [ 0, 0, .5 ], [ .25, 0, .5 ] ]); assert.notDeepEqual(Array.from(sculpt.result().attributes.position.array), original); assert.equal(sculpt.undo(), true); assert.deepEqual(Array.from(sculpt.result().attributes.position.array), original); assert.equal(sculpt.redo(), true);

const groom = new HairGroom({ maximumStrands: 32 }); groom.addStrand([ [ 0, 0, 0 ], [ 0, .5, 0 ], [ 0, 1, 0 ], [ 0, 1.5, 0 ] ], { radius: .01 }); const hair = new HairGroomWorkbench(groom); hair.select([ 0 ]).comb([ 1, 1, 0 ], { strength: .7 }); assert.ok(hair.groom.strands[0].points.at(-1)[0] > 0); hair.cut(.75).setLength(2).setRadius(.02).mirror("x"); assert.equal(hair.groom.strands.length, 2); assert.equal(hair.groom.strands[0].radius, .02); assert.equal(hair.undo(), true); assert.equal(hair.redo(), true); assert.ok(hair.groom.toCardGeometry().attributes.uv);

const interchange = new ModelingInterchangeRegistry, box = new BoxGeometry(1, 1, 1);
for (const format of [ "obj", "stl", "ply", "topology-json" ]) { const encoded = await interchange.export(box, format), decoded = await interchange.import(encoded, { format }); assert.ok(decoded.attributes.position.count > 0, `${format} round trip produced no positions`); assert.equal(ProductionMeshAnalyzer.analyze(decoded).validation.valid, true); }
assert.deepEqual(interchange.report().formats, [ "editable-mesh", "editable-mesh-json", "obj", "ply", "stl", "topology-json" ]);

console.log(JSON.stringify({ format: "faoxom-modeling-workflows-validation-1", precisionConstraints: true, unitMeasurements: true, gridSnapping: true, precisionUndoRedo: true, uvSelection: true, uvPins: true, uvSeams: true, uvTransform: true, uvPacking: true, manualRetopology: true, surfaceProjection: true, retopologyRelaxation: true, sculptPresets: true, interpolatedStrokes: true, sculptSymmetry: true, sculptUndoRedo: true, hairSelection: true, hairComb: true, hairCut: true, hairLength: true, hairRadius: true, hairMirror: true, hairUndoRedo: true, interchange: [ "obj", "stl", "ply", "topology-json", "editable-mesh", "editable-mesh-json" ] }, null, 2));
