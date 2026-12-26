import assert from "node:assert/strict";
import { TopologyMesh, TopologyEditor, CatmullClarkModifier, Geometry, BufferAttribute } from "../src/index.js";

const positions = [ [-1,-1,-1], [1,-1,-1], [1,1,-1], [-1,1,-1], [-1,-1,1], [1,-1,1], [1,1,1], [-1,1,1] ];
const faces = [ [0,3,2,1], [4,5,6,7], [0,1,5,4], [1,2,6,5], [2,3,7,6], [3,0,4,7] ];
const cube = TopologyMesh.fromFaces(positions, faces);
cube.vertices.forEach((vertex, index) => { vertex.attributes.uv = [ index & 1, (index >> 1) & 1 ]; vertex.attributes.color = [ index / 8, .5, 1 ]; vertex.attributes.skinIndex = [ 0, 1, 0, 0 ]; vertex.attributes.skinWeight = [ .75, .25, 0, 0 ]; });

const split = new TopologyEditor(cube); split.splitEdge(0, .25); assert.equal(split.result().vertices.length, 9); assert.ok(split.result().faces.some(face => split.result().faceVertices(face.id).length === 5)); assert.equal(split.result().vertices[8].attributes.uv.length, 2); assert.equal(split.undo(), true); assert.equal(split.result().vertices.length, 8); assert.equal(split.redo(), true); assert.equal(split.result().vertices.length, 9);

const collapsed = new TopologyEditor(cube); collapsed.collapseEdge(0); assert.equal(collapsed.result().validate().valid, true); assert.ok(collapsed.result().vertices.length < cube.vertices.length);
const inset = new TopologyEditor(cube); inset.insetFaces([0], .2); assert.equal(inset.result().validate().valid, true); assert.equal(inset.result().faces.length, 10);
const extruded = new TopologyEditor(cube); extruded.extrudeFaces([1], .5); assert.equal(extruded.result().validate({closed:true}).valid, true); assert.equal(extruded.result().validate().closed, true);
const triangulated = new TopologyEditor(cube); triangulated.triangulate(); assert.equal(triangulated.result().faces.length, 12); assert.ok(triangulated.result().faces.every(face => triangulated.result().faceVertices(face.id).length === 3));

const twoLoops = TopologyMesh.fromFaces([ [0,0,0],[1,0,0],[1,1,0],[0,1,0], [0,0,1],[1,0,1],[1,1,1],[0,1,1] ], []);
const bridge = new TopologyEditor(twoLoops); bridge.bridgeLoops([0,1,2,3],[4,5,6,7]); bridge.fillHole([3,2,1,0]); bridge.fillHole([4,5,6,7]); assert.equal(bridge.result().validate({closed:true}).valid, true);
assert.ok(new TopologyEditor(cube).edgeLoop(0).length >= 2);

const subdivided = new CatmullClarkModifier({levels:1}).evaluate(cube); const generated = subdivided.vertices.find(vertex => vertex.attributes.subdivisionRole); assert.equal(generated.attributes.uv.length, 2); assert.equal(generated.attributes.skinWeight.length, 4);

const geometry = new Geometry(); geometry.setAttribute("position", new Float32Array([0,0,0, 1,0,0, 0,1,0]), 3); geometry.setAttribute("uv", new Float32Array([0,0, 1,0, 0,1]), 2); geometry.setIndex([0,1,2]); geometry.setMorphAttribute("position", [ new BufferAttribute(new Float32Array([0,0,.1, 1,0,.1, 0,1,.1]), 3) ]); geometry.morphTargetsRelative = false;
const roundTrip = TopologyMesh.fromGeometry(geometry).toGeometry(); assert.equal(roundTrip.morphAttributes.position.length, 1); assert.deepEqual(Array.from(roundTrip.morphAttributes.position[0].array), Array.from(geometry.morphAttributes.position[0].array)); assert.deepEqual(Array.from(roundTrip.attributes.uv.array), Array.from(geometry.attributes.uv.array));

console.log(JSON.stringify({format:"faoxom-v12-topology-editing-1", split:true, collapse:true, inset:true, extrude:true, bridge:true, fill:true, triangulate:true, undoRedo:true, loops:true, attributes:true, morphTargets:true}, null, 2));
