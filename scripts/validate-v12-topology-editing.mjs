import assert from "node:assert/strict";
import { TopologyMesh, TopologyEditor, CatmullClarkModifier, Geometry, BufferAttribute, MeshRepair, RobustPredicates, TopologyDiagnostics, StableTopologyDocument, TopologyOperatorRegistry, TopologySelection } from "../src/index.js";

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

const squareTriangles = TopologyMesh.fromFaces([[0,0,0],[1,0,0],[1,1,0],[0,1,0]],[[0,1,2],[0,2,3]]);
const diagonal = squareTriangles.edges.find(edge => edge.vertices[0] === 0 && edge.vertices[1] === 2).id;
const flipped = new TopologyEditor(squareTriangles); flipped.flipEdge(diagonal); assert.equal(flipped.result().validate().valid,true); assert.ok(flipped.result().edges.some(edge => edge.vertices[0] === 1 && edge.vertices[1] === 3));
const dissolved = new TopologyEditor(squareTriangles); dissolved.dissolveEdge(diagonal); assert.equal(dissolved.result().faces.length,1); assert.equal(dissolved.result().faceVertices(0).length,4);
const dissolvedFaces = new TopologyEditor(squareTriangles); dissolvedFaces.dissolveFaces([0,1]); assert.equal(dissolvedFaces.result().faces.length,1); assert.equal(dissolvedFaces.result().faceVertices(0).length,4);
const valenceTwo = TopologyMesh.fromFaces([[0,0,0],[.5,0,0],[1,0,0],[1,1,0],[0,1,0]],[[0,1,2,3,4]]); const dissolvedVertex=new TopologyEditor(valenceTwo); dissolvedVertex.dissolveVertex(1); assert.equal(dissolvedVertex.result().vertices.length,4); assert.equal(dissolvedVertex.result().faceVertices(0).length,4);
const poked = new TopologyEditor(dissolved.result()); poked.pokeFace(0); assert.equal(poked.result().faces.length,4); assert.equal(poked.result().vertices.length,5);
const duplicated = new TopologyEditor(cube); duplicated.duplicateFaces([0],{offset:[0,0,-1]}); assert.equal(duplicated.result().faces.length,7); duplicated.deleteFaces([6],{removeOrphans:true}); assert.equal(duplicated.result().faces.length,6);
const bisected = new TopologyEditor(cube); bisected.bisectPlane([0,0,0],[1,0,0],{clearPositive:true,cap:true}); assert.equal(bisected.result().validate({closed:true}).valid,true); assert.equal(bisected.result().validate().closed,true);
const knife = new TopologyEditor(cube); knife.knifePlane([0,0,0],[1,0,0]); assert.equal(knife.result().validate({closed:true}).valid,true); assert.ok(knife.result().vertices.length>cube.vertices.length);
const projectedKnife = new TopologyEditor(cube); projectedKnife.knifeProject([[-.5,-2,0],[-.5,2,0],[.5,2,0]],[0,0,-1]); assert.equal(projectedKnife.result().validate({closed:true}).valid,true);
const transformed = new TopologyEditor(cube); transformed.shrinkFatten([0,1],.1).shear([0,1,2,3],[1,0,0],.2,{referenceAxis:[0,1,0]}); assert.equal(transformed.result().validate({closed:true}).valid,true);
const edgeSheet = TopologyMesh.fromFaces([[0,0,0],[1,0,0],[1,1,0],[0,1,0]],[[0,1,2,3]]); const edgeExtrusion = new TopologyEditor(edgeSheet); edgeExtrusion.extrudeEdges([0],[0,0,1]); assert.equal(edgeExtrusion.result().faces.length,2); assert.equal(edgeExtrusion.result().validate().valid,true);

const mergedVertices = new TopologyEditor(squareTriangles); mergedVertices.mergeVertices([1,2]); assert.equal(mergedVertices.result().validate().valid,true);
const separatedFaces = new TopologyEditor(cube); separatedFaces.separateFaces([0]); assert.equal(separatedFaces.result().vertices.length,12); assert.equal(separatedFaces.result().faces.length,6);
const rippedVertex = new TopologyEditor(cube); rippedVertex.ripVertex(0,[0]); assert.equal(rippedVertex.result().vertices.length,9);
const loopCut = new TopologyEditor(cube); loopCut.loopCut(0,.5); assert.equal(loopCut.result().validate().valid,true); assert.ok(loopCut.result().vertices.length>cube.vertices.length);

assert.ok(RobustPredicates.orient2d([0,0],[1,0],[0,1]) > 0); assert.ok(RobustPredicates.orient3d([0,0,0],[1,0,0],[0,1,0],[0,0,1]) < 0);
const dirty = TopologyMesh.fromFaces([[0,0,0],[1,0,0],[2,0,0],[0,1,0]],[[0,1,2],[0,1,3],[0,1,3]]); const repaired = MeshRepair.clean(dirty); assert.equal(repaired.faces.length,1); assert.equal(TopologyDiagnostics.inspect(repaired).valid,true);
const tJunction=TopologyMesh.fromFaces([[0,0,0],[1,0,0],[0,1,0],[0,0,1],[.5,0,0]],[[0,2,1],[0,4,1,3],[1,2,3],[2,0,3]]),conformed=MeshRepair.conformTJunctions(tJunction,{tolerance:1e-9});assert.equal(tJunction.validate().boundaryEdges,3);assert.equal(conformed.validate({closed:true}).valid,true);assert.equal(conformed.userData.tJunctionRepair.splits,1);assert.equal(TopologyDiagnostics.inspect(TopologyMesh.fromGeometry(conformed.toGeometry())).degenerateFaces.length,0);
const constrainedPolygon=TopologyMesh.fromFaces([[0,0,0],[1,0,0],[2,0,0],[2,1,0],[1,.4,0],[0,1,0]],[[0,1,2,3,4,5]]),constrainedGeometry=constrainedPolygon.toGeometry(),constrainedTopology=TopologyMesh.fromGeometry(constrainedGeometry);assert.equal(constrainedGeometry.index.length,12);assert.equal(new Set(Array.from(constrainedGeometry.index)).size,6);assert.equal(TopologyDiagnostics.inspect(constrainedTopology).degenerateFaces.length,0);

const selection = new TopologySelection(cube); selection.select("face",[0]).grow("face"); assert.ok(selection.faces.size>1); selection.convert("face","edge"); assert.ok(selection.edges.size>0);
const document = new StableTopologyDocument(cube,{prefix:"cert"}); const serialized=document.toJSON(),restored=StableTopologyDocument.fromJSON(serialized); assert.equal(restored.mesh.validate({closed:true}).valid,true); assert.equal(restored.toJSON().vertices[0].id,serialized.vertices[0].id);
const operators = new TopologyOperatorRegistry; operators.execute("mesh.splitEdge",restored,{args:[0,.5]}); assert.equal(restored.mesh.vertices.length,9); assert.ok(restored.mesh.vertices.every(vertex=>vertex.attributes.__stableId));

const subdivided = new CatmullClarkModifier({levels:1}).evaluate(cube); const generated = subdivided.vertices.find(vertex => vertex.attributes.subdivisionRole); assert.equal(generated.attributes.uv.length, 2); assert.equal(generated.attributes.skinWeight.length, 4);

const geometry = new Geometry(); geometry.setAttribute("position", new Float32Array([0,0,0, 1,0,0, 0,1,0]), 3); geometry.setAttribute("uv", new Float32Array([0,0, 1,0, 0,1]), 2); geometry.setIndex([0,1,2]); geometry.setMorphAttribute("position", [ new BufferAttribute(new Float32Array([0,0,.1, 1,0,.1, 0,1,.1]), 3) ]); geometry.morphTargetsRelative = false;
const roundTrip = TopologyMesh.fromGeometry(geometry).toGeometry(); assert.equal(roundTrip.morphAttributes.position.length, 1); assert.deepEqual(Array.from(roundTrip.morphAttributes.position[0].array), Array.from(geometry.morphAttributes.position[0].array)); assert.deepEqual(Array.from(roundTrip.attributes.uv.array), Array.from(geometry.attributes.uv.array));

console.log(JSON.stringify({format:"faoxom-v12-topology-editing-1", split:true, collapse:true, inset:true, extrude:true, bridge:true, fill:true, triangulate:true, undoRedo:true, loops:true, attributes:true, morphTargets:true,flip:true,dissolve:true,dissolveFaces:true,dissolveVertex:true,poke:true,duplicateDelete:true,robustPredicates:true,repair:true,tJunctionRepair:true,robustTriangulation:true,constrainedCollinearTriangulation:true,mergeVertices:true,separateFaces:true,ripVertex:true,loopCut:true,bisectPlane:true,knifePlane:true,knifeProject:true,shrinkFatten:true,shear:true,extrudeEdges:true,selection:true,stableSerialization:true,operatorRegistry:true}, null, 2));
