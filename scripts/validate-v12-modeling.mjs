import assert from "node:assert/strict";
import {
  TopologyMesh, CatmullClarkModifier, BevelModifier, SolidifyModifier, MirrorModifier, ArrayModifier, ModifierStack,
  AdvancedSweepGeometry, AdvancedExtrudeGeometry, LoftGeometry, AdvancedLatheGeometry, AdvancedCSG,
  SignedDistanceField, SDFMesher, ProceduralNoise, ProceduralDisplacement, GeometryMapBaker, TriplanarMaterial,
  SkeletonSkinModifier, PoseSpaceDeformer, BoxGeometry, CatmullRomCurve3, Vector3, Bone, Skeleton, SkinnedMesh
} from "../src/index.js";

const cube = TopologyMesh.fromFaces(
  [ [-1,-1,-1], [1,-1,-1], [1,1,-1], [-1,1,-1], [-1,-1,1], [1,-1,1], [1,1,1], [-1,1,1] ],
  [ [0,3,2,1], [4,5,6,7], [0,1,5,4], [1,2,6,5], [2,3,7,6], [3,0,4,7] ]
);
assert.deepEqual(cube.validate(), { valid:true, manifold:true, closed:true, errors:[], warnings:[], vertices:8, edges:12, faces:6, boundaryEdges:0 });
assert.equal(cube.faceVertices(0).length, 4); assert.equal(cube.adjacentVertices(0).length, 3);
cube.setEdgeCrease(0, 3, 1); assert.equal(cube.edges.find(edge => edge.vertices[0] === 0 && edge.vertices[1] === 3).crease, 1);

const radial = TopologyMesh.fromFaces([ [0,0,0], [1,0,0], [0,1,0], [0,-1,0], [0,0,1] ], [ [0,1,2], [1,0,3], [0,1,4] ]);
const radialEdge = radial.edges.find(edge => edge.vertices[0] === 0 && edge.vertices[1] === 1); assert.equal(radialEdge.halfEdges.length, 3); assert.equal(radial.validate({allowNonManifold:true}).manifold, false);

const subdivided = new CatmullClarkModifier({levels:1}).evaluate(cube); assert.equal(subdivided.faces.length, 24); assert.equal(subdivided.validate().closed, true);
const beveled = new BevelModifier({width:.12, segments:2, useWeights:false}).evaluate(cube); assert.equal(beveled.validate().valid, true); assert.equal(beveled.validate().closed, true);
const sheet = TopologyMesh.fromFaces([ [0,0,0], [1,0,0], [1,1,0], [0,1,0] ], [ [0,1,2,3] ]);
const solid = new SolidifyModifier({thickness:.1}).evaluate(sheet); assert.equal(solid.validate().closed, true);
assert.equal(new MirrorModifier({axis:"x", bisect:true, merge:true}).evaluate(cube).validate().closed, true);
assert.equal(new ArrayModifier({count:3, offset:[2,0,0]}).evaluate(sheet).faces.length, 3);
const stack = new ModifierStack([ {type:"solidify", options:{thickness:.1}}, {type:"catmullClark", options:{levels:1}} ], {output:"topology"});
const stackOutput = stack.evaluate(sheet, {output:"topology"}); assert.equal(stackOutput.validate().closed, true); assert.equal(ModifierStack.fromJSON(stack.toJSON()).modifiers.length, 2);

const path = new CatmullRomCurve3([ new Vector3(0,0,0), new Vector3(0,1,0), new Vector3(1,2,0) ]);
assert.equal(new ArrayModifier({count:4, path}).evaluate(sheet).faces.length, 4);
const sweep = new AdvancedSweepGeometry(path, {segments:8, radialSegments:6, radius:t=>.1+t*.05, tilt:t=>t}); assert.ok(sweep.index.length > 0);
const profile = [ [-.5,-.5], [.5,-.5], [.5,.5], [-.5,.5] ];
assert.ok(new AdvancedExtrudeGeometry(profile, {depth:2, steps:4, taper:.5, twist:.5}).index.length > 0);
assert.ok(new LoftGeometry([ {points:profile, position:[0,0,0]}, {points:profile, position:[0,0,1], scale:.5, rotation:.2} ]).index.length > 0);
assert.ok(new AdvancedLatheGeometry([ [0,0], [.5,.2], [.4,1], [0,1.2] ], {radialSegments:12}).index.length > 0);

const boxA = new BoxGeometry(1,1,1), boxB = new BoxGeometry(1,1,1); boxB.translate(.45,0,0);
const boolean = AdvancedCSG.union(boxA, boxB, {resolution:8}); assert.equal(boolean.userData.advancedCSG.manifold.closed, true);
const smoothBoolean = AdvancedCSG.smoothUnion(boxA, boxB, .12, {resolution:8}); assert.equal(smoothBoolean.userData.advancedCSG.backend, "sdf");
const sphereMesh = new SDFMesher({resolution:8}).mesh(SignedDistanceField.sphere()); assert.ok(sphereMesh.index.length > 0);

assert.equal(ProceduralNoise.fbm3(1,2,3,{seed:7}), ProceduralNoise.fbm3(1,2,3,{seed:7}));
assert.ok(Number.isFinite(ProceduralNoise.worley3(1,2,3))); assert.ok(Number.isFinite(ProceduralNoise.gabor3(.1,.2,.3)));
const displaced = new ProceduralDisplacement({type:"fbm", strength:.02, seed:2}).apply(boxA); assert.equal(displaced.attributes.position.count, boxA.attributes.position.count);
const maps = new GeometryMapBaker().apply(boxA); assert.ok(maps.attributes.curvature && maps.attributes.cavity && maps.attributes.proceduralAO);
assert.equal(new TriplanarMaterial().type, "TriplanarMaterial");

const root = new Bone(); root.name = "root"; const child = new Bone(); child.name = "child"; child.position.y = 1; root.add(child); root.updateMatrixWorld(true); const skeleton = new Skeleton([root, child]);
const skinGeometry = new SkeletonSkinModifier({resolution:8, radius:.2}).generate(skeleton); assert.equal(skinGeometry.attributes.skinIndex.count, skinGeometry.attributes.position.count); assert.equal(skinGeometry.attributes.skinWeight.count, skinGeometry.attributes.position.count);
for (let i=0; i<skinGeometry.attributes.skinWeight.count; i++) { const w=skinGeometry.attributes.skinWeight, total=w.array[i*4]+w.array[i*4+1]+w.array[i*4+2]+w.array[i*4+3]; assert.ok(Math.abs(total-1)<1e-5); }
const skinnedMesh = new SkinnedMesh(skinGeometry, null); skinnedMesh.bind(skeleton); const deformer = new PoseSpaceDeformer(); deformer.capture(skinnedMesh).addPose("neutral", [{bone:"child",components:["x"],value:[0]}], new Float32Array(skinGeometry.attributes.position.array.length)).addMuscle({startBone:"root",endBone:"child",radius:.3,bulge:.02}); assert.equal(deformer.apply(skinnedMesh).weights.length, 1);

console.log(JSON.stringify({format:"faoxom-v12-modeling-validation-1", topology:true, radialEdges:true, catmullClark:true, weightedCreases:true, bevel:true, solidify:true, mirrorArray:true, modifierStack:true, manifoldCSG:true, smoothCSG:true, splineModeling:true, proceduralDisplacement:true, triplanar:true, curvatureCavityAO:true, skeletonSkin:true, poseSpaceMuscle:true}, null, 2));
