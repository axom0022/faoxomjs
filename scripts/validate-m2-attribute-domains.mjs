import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { AttributeDomainMesh, TopologyEditor, TopologyMesh } from "../src/modeling/index.js";

const mesh = new TopologyMesh({ userData: { fixture: "m2-attribute-domains" } });
[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[2,0,0],[2,1,0]].forEach((position, id) => mesh.addVertex(position, { weight: id / 5, color: [ id / 5, 0.25, 1 - id / 5 ] }));
mesh.addFace([0,1,2,3], { materialIndex: 3, attributes: { materialSlot: 3 }, cornerAttributes: [{uv:[0,0]},{uv:[1,0]},{uv:[1,1]},{uv:[0,1]}] });
mesh.addFace([1,4,5,2], { materialIndex: 7, attributes: { materialSlot: 7 }, cornerAttributes: [{uv:[0,0]},{uv:[1,0]},{uv:[1,1]},{uv:[0,1]}] });
let domain = new AttributeDomainMesh(mesh)
    .define("weight", { domain: "point", type: "float", interpolation: "linear" })
    .define("color", { domain: "point", type: "float", itemSize: 3, interpolation: "linear" })
    .define("crease", { domain: "edge", type: "float" })
    .define("materialSlot", { domain: "face", type: "int", interpolation: "discrete" })
    .define("uv", { domain: "corner", type: "float", itemSize: 2 })
    .define("visibility", { domain: "instance", type: "bool", default: true, interpolation: "discrete" });
const sharedEdge = domain.mesh.edges.find(edge => edge.vertices.includes(1) && edge.vertices.includes(2));
domain.set("edge", "crease", sharedEdge.id, 0.8);
domain.addInstance({ visibility: false }, [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
assert.equal(domain.validate().valid, true);

// The same topological points deliberately carry distinct UVs on each face.
const firstSeam = domain.mesh.faceHalfEdges(0).find(id => domain.mesh.halfEdges[id].vertex === 1);
const secondSeam = domain.mesh.faceHalfEdges(1).find(id => domain.mesh.halfEdges[id].vertex === 1);
assert.deepEqual(domain.get("corner", "uv", firstSeam), [1,0]);
assert.deepEqual(domain.get("corner", "uv", secondSeam), [0,0]);

const boundaryEdge = domain.mesh.edges.find(edge => edge.vertices[0] === 0 && edge.vertices[1] === 1);
domain.set("edge", "crease", boundaryEdge.id, 0.6);
const split = domain.execute("splitEdge", boundaryEdge.id, 0.25);
assert.equal(split.validate().valid, true);
assert.equal(split.mesh.vertices.length, 7);
assert.equal(split.get("point", "weight", 6), 0.05);
const splitCorners = split.mesh.faceHalfEdges(0).map(id => split.get("corner", "uv", id));
assert.deepEqual(splitCorners, [[0,0],[0.25,0],[1,0],[1,1],[0,1]]);
const inheritedCreases = split.mesh.edges.filter(edge => edge.vertices.includes(6)).map(edge => split.get("edge", "crease", edge.id)).sort();
assert.deepEqual(inheritedCreases, [0.6,0.6]);

const triangulated = domain.execute("triangulate", [0,1]);
assert.equal(triangulated.mesh.faces.filter(face => !face.deleted).length, 4);
assert.equal(triangulated.validate().valid, true);
for (const face of triangulated.mesh.faces) if (!face.deleted) assert.equal(triangulated.get("face", "materialSlot", face.id), face.materialIndex);

const extruded = domain.execute("extrudeFaces", [0], 0.2, { sideMaterialIndex: 11 });
assert.equal(extruded.validate().valid, true);
const cap = extruded.mesh.faces.find(face => !face.deleted && face.materialIndex === 3);
assert.ok(cap);
assert.deepEqual(extruded.mesh.faceHalfEdges(cap.id).map(id => extruded.get("corner", "uv", id)), [[0,0],[1,0],[1,1],[0,1]]);

const inset = domain.execute("insetFaces", [0], 0.2), insetCap = inset.mesh.faces.find(face => !face.deleted && inset.mesh.faceVertices(face.id).every(id => id >= 6));
assert.equal(inset.validate().valid, true); assert.deepEqual(inset.mesh.faceHalfEdges(insetCap.id).map(id => inset.get("corner", "uv", id)), [[0,0],[1,0],[1,1],[0,1]]);
const poked = domain.execute("pokeFace", 0), pokedCenter = poked.mesh.vertices.length - 1;
assert.equal(poked.validate().valid, true); for (const face of poked.mesh.faces.filter(face => !face.deleted && poked.mesh.faceVertices(face.id).includes(pokedCenter))) { const corner = poked.mesh.faceHalfEdges(face.id).find(id => poked.mesh.halfEdges[id].vertex === pokedCenter); assert.deepEqual(poked.get("corner", "uv", corner), [.5,.5]); }
const collapsed = domain.execute("collapseEdge", boundaryEdge.id, .5);
assert.equal(collapsed.validate().valid, true); for (const face of collapsed.mesh.faces.filter(face => !face.deleted)) assert.equal(collapsed.mesh.faceVertices(face.id).length, collapsed.mesh.faceHalfEdges(face.id).map(id => collapsed.get("corner", "uv", id)).length);
const bisected = domain.execute("bisectPlane", [.5,0,0], [1,0,0]);
assert.equal(bisected.validate().valid, true); for (const halfEdge of bisected.mesh.halfEdges.filter(value => !value.deleted)) assert.equal(bisected.get("corner", "uv", halfEdge.id).length, 2);
const loopCut = domain.execute("loopCut", boundaryEdge.id, .5);
assert.equal(loopCut.validate().valid, true); for (const halfEdge of loopCut.mesh.halfEdges.filter(value => !value.deleted)) assert.equal(loopCut.get("corner", "uv", halfEdge.id).length, 2);

const editor = new TopologyEditor(domain.mesh), topologyFingerprint = value => JSON.stringify({ vertices: value.vertices.map(vertex => [vertex.position, vertex.attributes]), faces: value.faces.filter(face => !face.deleted).map(face => [value.faceVertices(face.id), face.materialIndex, face.attributes, value.faceHalfEdges(face.id).map(id => value.halfEdges[id].cornerAttributes)]) });
editor.splitEdge(boundaryEdge.id, 0.5); const editedFingerprint = topologyFingerprint(editor.result());
assert.equal(editor.undo(), true); assert.equal(editor.result().vertices.length, 6);
assert.equal(editor.redo(), true); assert.equal(topologyFingerprint(editor.result()), editedFingerprint);

const serialized = domain.serialize(), restored = AttributeDomainMesh.deserialize(serialized);
assert.equal(restored.serialize(), serialized);
assert.equal(restored.validate().valid, true);
assert.equal(restored.get("edge", "crease", sharedEdge.id), 0.8);
assert.deepEqual(restored.get("corner", "uv", secondSeam), [0,0]);
assert.equal(restored.get("instance", "visibility", 0), false);
const geometry = restored.toGeometry();
assert.equal(geometry.attributes.position.count, 12);
assert.equal(geometry.attributes.uv.count, 12);
assert.equal(geometry.groups.length, 2);
assert.deepEqual(geometry.groups.map(group => group.materialIndex), [3,7]);

let seed = 0x9e3779b9; const random = () => ((seed = Math.imul(seed ^ seed >>> 15, 2246822519) ^ Math.imul(seed ^ seed >>> 13, 3266489917)) >>> 0) / 4294967296;
const started = performance.now(); let fuzzCases = 0;
for (let iteration = 0; iteration < 128; iteration++) {
    const copy = domain.clone(), edge = copy.mesh.edges[Math.floor(random() * copy.mesh.edges.length)], t = 0.05 + random() * 0.9, result = copy.execute("splitEdge", edge.id, t);
    assert.equal(result.validate().valid, true); assert.equal(result.mesh.vertices.length, 7); assert.equal(AttributeDomainMesh.deserialize(result.serialize()).validate().valid, true); fuzzCases++;
}
const elapsedMs = performance.now() - started;
assert.ok(elapsedMs < 5000, `attribute-domain fuzz exceeded local gate: ${elapsedMs.toFixed(1)}ms`);
console.log(JSON.stringify({ milestone: "M2", validator: "attribute-domains", definitions: domain.definitions.size, seamPreserved: true, splitInterpolation: true, undoRedo: true, deterministicSerialization: true, fuzzCases, elapsedMs: +elapsedMs.toFixed(2) }, null, 2));
