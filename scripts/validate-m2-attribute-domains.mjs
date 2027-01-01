import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { AttributeDomainMesh, AttributeTransfer, AttributeTransferMap, TopologyEditor, TopologyMesh } from "../src/modeling/index.js";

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

const triangles = new TopologyMesh(); [[0,0,0],[1,0,0],[1,1,0],[0,1,0]].forEach((position,id)=>triangles.addVertex(position,{weight:id/3,color:[id/3,.25,1-id/3]}));
triangles.addFace([0,1,2],{materialIndex:3,attributes:{materialSlot:3},cornerAttributes:[{uv:[0,0]},{uv:[1,0]},{uv:[1,1]}]}); triangles.addFace([0,2,3],{materialIndex:7,attributes:{materialSlot:7},cornerAttributes:[{uv:[0,0]},{uv:[1,1]},{uv:[0,1]}]});
let triangleDomain = new AttributeDomainMesh(triangles,{definitions:[...domain.definitions.values()].filter(definition=>definition.domain!=="instance")}), diagonal = triangleDomain.mesh.edges.find(edge=>edge.vertices[0]===0&&edge.vertices[1]===2); triangleDomain.set("edge","crease",diagonal.id,.9);
const flipped = triangleDomain.execute("flipEdge",diagonal.id), flippedDiagonal = flipped.mesh.edges.find(edge=>edge.vertices[0]===1&&edge.vertices[1]===3);
assert.equal(flipped.validate().valid,true); assert.equal(flipped.get("edge","crease",flippedDiagonal.id),.9); for(const halfEdge of flipped.mesh.halfEdges.filter(value=>!value.deleted)) assert.equal(flipped.get("corner","uv",halfEdge.id).length,2);
const dissolved = triangleDomain.execute("dissolveEdge",diagonal.id,{attributePolicy:"average"});
assert.equal(dissolved.mesh.faces.filter(face=>!face.deleted).length,1); assert.equal(dissolved.get("face","materialSlot",0),5); assert.equal(dissolved.mesh.faceHalfEdges(0).map(id=>dissolved.get("corner","uv",id)).length,4);
const dissolvedFaces = domain.execute("dissolveFaces",[0,1],{attributePolicy:"average"});
assert.equal(dissolvedFaces.mesh.faces.filter(face=>!face.deleted).length,1); assert.equal(dissolvedFaces.get("face","materialSlot",0),5); assert.equal(dissolvedFaces.mesh.faceHalfEdges(0).map(id=>dissolvedFaces.get("corner","uv",id)).length,6);
const filled = triangleDomain.execute("fillHole",[0,3,2,1],{materialIndex:9,attributes:{materialSlot:9}}), filledFace=filled.mesh.faces.find(face=>face.materialIndex===9);
assert.equal(filled.validate().valid,true); assert.equal(filled.get("face","materialSlot",filledFace.id),9); for(const id of filled.mesh.faceHalfEdges(filledFace.id)) assert.equal(filled.get("corner","uv",id).length,2);
const bridgeMesh=new TopologyMesh(); [[0,0,0],[1,0,0],[.5,1,0],[0,0,1],[1,0,1],[.5,1,1]].forEach(position=>bridgeMesh.addVertex(position)); bridgeMesh.addFace([0,2,1],{cornerAttributes:[{uv:[0,0]},{uv:[.5,1]},{uv:[1,0]}]});bridgeMesh.addFace([3,4,5],{cornerAttributes:[{uv:[0,0]},{uv:[1,0]},{uv:[.5,1]}]});const bridgeDomain=new AttributeDomainMesh(bridgeMesh,{definitions:[{name:"uv",domain:"corner",itemSize:2},{name:"materialSlot",domain:"face",type:"int"}]});const bridged=bridgeDomain.execute("bridgeLoops",[0,1,2],[3,4,5],{materialIndex:4,attributes:{materialSlot:4}});
assert.equal(bridged.validate().valid,true); assert.equal(bridged.mesh.faces.filter(face=>!face.deleted).length,5); for(const face of bridged.mesh.faces.filter(face=>face.materialIndex===4)) for(const id of bridged.mesh.faceHalfEdges(face.id)) assert.equal(bridged.get("corner","uv",id).length,2);

const weldMesh = new TopologyMesh(); [[0,0,0],[1,0,0],[1,1,0],[0,0,0],[1,1,0],[0,1,0]].forEach((position,id)=>weldMesh.addVertex(position,{weight:id<3?0:1})); weldMesh.addFace([0,1,2],{cornerAttributes:[{uv:[0,0]},{uv:[1,0]},{uv:[1,1]}]}); weldMesh.addFace([3,4,5],{cornerAttributes:[{uv:[0,0]},{uv:[1,1]},{uv:[0,1]}]}); const firstEdge=weldMesh.edges.find(edge=>edge.vertices[0]===0&&edge.vertices[1]===2),secondEdge=weldMesh.edges.find(edge=>edge.vertices[0]===3&&edge.vertices[1]===4);firstEdge.attributes.crease=.2;secondEdge.attributes.crease=.8;
const weldedMesh=weldMesh.weld(1e-9,{attributePolicy:"average"}), weldedDomain=new AttributeDomainMesh(weldedMesh,{definitions:[{name:"weight",domain:"point"},{name:"crease",domain:"edge"},{name:"uv",domain:"corner",itemSize:2}]});
assert.equal(weldedDomain.validate().valid,true); assert.equal(weldedMesh.vertices.length,4); assert.equal(weldedDomain.get("point","weight",0),.5); const weldedDiagonal=weldedMesh.edges.find(edge=>edge.vertices[0]===0&&edge.vertices[1]===2); assert.equal(weldedDomain.get("edge","crease",weldedDiagonal.id),.5); for(const halfEdge of weldedMesh.halfEdges) assert.equal(weldedDomain.get("corner","uv",halfEdge.id).length,2);

const targetMesh=domain.mesh.clone(); for(const vertex of targetMesh.vertices) vertex.position[2]+=.05; const target=new AttributeDomainMesh(targetMesh), transfer=new AttributeTransfer(domain,{maximumDistance:.2}), transferred=transfer.transfer(target);
assert.equal(transferred.validate().valid,true); assert.equal(transferred.definitions.size,domain.definitions.size); assert.deepEqual(transferred.get("corner","uv",transferred.mesh.faceHalfEdges(0)[0]),[0,0]); assert.equal(transferred.get("face","materialSlot",0),3); assert.equal(transferred.get("edge","crease",sharedEdge.id),.8); assert.equal(transferred.get("instance","visibility",0),false); assert.equal(transfer.report().rejected,0);
const reusableMap=AttributeTransferMap.fromJSON(transfer.lastMap.toJSON()),reused=transfer.transfer(target,{map:reusableMap,domains:["point","corner"]});assert.equal(reused.get("point","weight",5),1);assert.deepEqual(reused.get("corner","uv",reused.mesh.faceHalfEdges(1)[0]),[1,0]);const topologyTransferred=new AttributeTransfer(domain,{method:"topology"}).transfer(target);assert.deepEqual(topologyTransferred.get("corner","uv",topologyTransferred.mesh.faceHalfEdges(1)[0]),[0,0]);
const blendTarget=new AttributeDomainMesh(targetMesh.clone(),{definitions:[...domain.definitions.values()].filter(definition=>definition.domain==="point")});for(const vertex of blendTarget.mesh.vertices)blendTarget.set("point","weight",vertex.id,0);const blended=new AttributeTransfer(domain,{maximumDistance:.2}).transfer(blendTarget,{domains:["point"],attributes:["weight"],blend:.25});assert.equal(blended.get("point","weight",5),.25);
const raycast=new AttributeTransfer(domain,{method:"raycast",direction:[0,0,-1],maximumDistance:.2}),raycastOutput=raycast.transfer(target,{domains:["point","corner"]});assert.equal(raycastOutput.validate().valid,true);assert.equal(raycast.report().map.misses,0);
const nearestVertex=new AttributeTransfer(domain,{method:"nearestVertex",maximumDistance:.2}).transfer(target,{domains:["point"],attributes:["weight"]});assert.ok(Math.abs(nearestVertex.get("point","weight",2)-.4)<1e-6);
const farMesh=domain.mesh.clone();for(const vertex of farMesh.vertices)vertex.position[2]+=10;const farTarget=new AttributeDomainMesh(farMesh,{definitions:[...domain.definitions.values()].filter(definition=>definition.domain==="point")}),farTransfer=new AttributeTransfer(domain,{maximumDistance:.01});assert.throws(()=>farTransfer.transfer(farTarget,{domains:["point"],missPolicy:"error"}),/missed/);const defaulted=farTransfer.transfer(farTarget,{domains:["point"],missPolicy:"default"});assert.equal(defaulted.get("point","weight",5),0);assert.ok(farTransfer.report().defaults>0);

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
console.log(JSON.stringify({ milestone: "M2", validator: "attribute-domains", definitions: domain.definitions.size, seamPreserved: true, splitInterpolation: true, generatedTopologyPolicies: ["fill","bridge","flip","dissolve","weld"], nearestSurfaceDataTransfer: true, advancedTransferPolicies: ["topology","raycast","nearest-vertex","reusable-map","blend","miss-policy"], undoRedo: true, deterministicSerialization: true, fuzzCases, elapsedMs: +elapsedMs.toFixed(2) }, null, 2));
