import assert from "node:assert/strict";
import {
  BoxGeometry, PlaneGeometry, TopologyMesh, WeightedNURBSCurve, WeightedNURBSSurface, TrimmedNURBSSurface, SmartUVUnwrapper,
  QuadRetopologizer, TangentSpaceGenerator, SculptSession, MultiresolutionSculpt,
  GeometryNodeGraph, HairGroom, ProceduralAssetFactory
} from "../src/index.js";

const curve = new WeightedNURBSCurve([ [0,0,0,1], [1,2,0,.7], [2,-1,1,1.3], [3,0,0,1] ]);
assert.deepEqual(curve.getPoint(0), [0,0,0]);
assert.ok(curve.adaptiveSample({tolerance:1e-3}).length > 16);
assert.ok(Math.abs(Math.hypot(...curve.tangent(.5)) - 1) < 1e-6);
const curveBefore=curve.getPoint(.37);curve.insertKnot(.4,2);const curveAfter=curve.getPoint(.37);assert.ok(Math.hypot(...curveBefore.map((value,index)=>value-curveAfter[index]))<1e-9);const [curveLeft,curveRight]=curve.split(.43);for(let index=0;index<=20;index++){const local=index/20,parentLeft=curve.getPoint(.43*local),childLeft=curveLeft.getPoint(local),parentRight=curve.getPoint(.43+(1-.43)*local),childRight=curveRight.getPoint(local);assert.ok(Math.hypot(...parentLeft.map((value,axis)=>value-childLeft[axis]))<1e-9);assert.ok(Math.hypot(...parentRight.map((value,axis)=>value-childRight[axis]))<1e-9);}assert.deepEqual(curve.continuityAt(.4),{parameter:.4,multiplicity:2,degree:3,continuity:1});const elevatedCurve=curve.clone().elevateDegree();assert.equal(elevatedCurve.degree,curve.degree+1);for(let index=0;index<=32;index++){const a=curve.getPoint(index/32),b=elevatedCurve.getPoint(index/32);assert.ok(Math.hypot(...a.map((value,axis)=>value-b[axis]))<1e-9);}const removableCurve=curve.clone(),curveCount=removableCurve.points.length;removableCurve.insertKnot(.29);const curveRemoval=removableCurve.removeKnot(.29,{tolerance:1e-8});assert.equal(curveRemoval.removed,true);assert.equal(removableCurve.points.length,curveCount);assert.ok(curveRemoval.error<1e-9);const rejectedRemoval=curve.clone().insertKnot(.31),rejectedCount=rejectedRemoval.points.length;rejectedRemoval.points[2][1]+=.05;const rejection=rejectedRemoval.removeKnot(.31,{tolerance:1e-12});assert.equal(rejection.removed,false);assert.equal(rejection.reason,"tolerance-exceeded");assert.equal(rejectedRemoval.points.length,rejectedCount);

const net = [];
for (let u=0;u<4;u++) { const row=[]; for (let v=0;v<4;v++) row.push([u-1.5, Math.sin(u*1.2)*Math.cos(v*.8)*.35, v-1.5, 1]); net.push(row); }
const surface = new WeightedNURBSSurface(net), nurbsGeometry = surface.tessellate({segmentsU:40,segmentsV:40});
assert.equal(nurbsGeometry.attributes.position.count, 1681);
assert.equal(nurbsGeometry.attributes.uv.count, 1681);
assert.ok(nurbsGeometry.attributes.normal);
const coarseSurfaceError=surface.tessellationError(4,4),fineSurfaceError=surface.tessellationError(16,16);assert.ok(fineSurfaceError<coarseSurfaceError);const errorControlledGeometry=surface.tessellate({segmentsU:2,segmentsV:2,tolerance:1e-3,maximumSegments:128});assert.equal(errorControlledGeometry.userData.nurbs.toleranceSatisfied,true);assert.ok(errorControlledGeometry.userData.nurbs.errorEstimate<=1e-3);assert.ok(errorControlledGeometry.userData.nurbs.segmentsU>2);const intersectionSurface=new WeightedNURBSSurface([[[0,0,-1,1],[0,1,-1,1]],[[1,0,1,1],[1,1,1,1]]],{degreeU:1,degreeV:1}),planeCurves=intersectionSurface.intersectPlane({normal:[0,0,1],constant:0},{segmentsU:8,segmentsV:8,tolerance:1e-10});assert.equal(planeCurves.length,1);assert.equal(planeCurves[0].points.length,9);assert.ok(planeCurves.diagnostics.maxResidual<=1e-10);for(const point of planeCurves[0].points){assert.ok(Math.abs(point[0]-.5)<1e-10);assert.ok(Math.abs(point[2])<1e-10);}assert.deepEqual(planeCurves[0].uv[0],[.5,0]);assert.deepEqual(planeCurves[0].uv.at(-1),[.5,1]);
const surfacePoint=surface.getPoint(.31,.67);surface.insertKnotU(.45).insertKnotV(.55);const refinedPoint=surface.getPoint(.31,.67);assert.ok(Math.hypot(...surfacePoint.map((value,index)=>value-refinedPoint[index]))<1e-8);const [surfaceLeft,surfaceRight]=surface.splitU(.42),[surfaceBottom,surfaceTop]=surface.splitV(.61);for(let index=0;index<=8;index++){const local=index/8;for(const fixed of [.17,.73]){const left=surfaceLeft.getPoint(local,fixed),leftParent=surface.getPoint(.42*local,fixed),right=surfaceRight.getPoint(local,fixed),rightParent=surface.getPoint(.42+(1-.42)*local,fixed),bottom=surfaceBottom.getPoint(fixed,local),bottomParent=surface.getPoint(fixed,.61*local),top=surfaceTop.getPoint(fixed,local),topParent=surface.getPoint(fixed,.61+(1-.61)*local);for(const [a,b] of [[left,leftParent],[right,rightParent],[bottom,bottomParent],[top,topParent]])assert.ok(Math.hypot(...a.map((value,axis)=>value-b[axis]))<1e-8);}}
const joinA=new WeightedNURBSCurve([[0,0,0,1],[.3333333333,0,0,1],[.6666666667,0,0,1],[1,0,0,1]]),joinB=new WeightedNURBSCurve([[1,0,0,1],[1.3333333333,0,0,1],[1.6666666667,0,0,1],[2,0,0,1]]),joined=joinA.join(joinB,{continuity:1});for(let index=0;index<=16;index++){const local=index/16,a=joinA.getPoint(local),b=joined.getPoint(local*.5),c=joinB.getPoint(local),d=joined.getPoint(.5+local*.5);assert.ok(Math.hypot(...a.map((value,axis)=>value-b[axis]))<1e-9);assert.ok(Math.hypot(...c.map((value,axis)=>value-d[axis]))<1e-9);}assert.throws(()=>joinA.join(new WeightedNURBSCurve([[2,0,0],[2.3,0,0],[2.6,0,0],[3,0,0]])),/endpoints/);const ruled=WeightedNURBSSurface.ruled(joinA,joinB);for(let index=0;index<=8;index++){const t=index/8;assert.ok(Math.hypot(...ruled.getPoint(0,t).map((value,axis)=>value-joinA.getPoint(t)[axis]))<1e-9);assert.ok(Math.hypot(...ruled.getPoint(1,t).map((value,axis)=>value-joinB.getPoint(t)[axis]))<1e-9);}const loftSections=[0,1,2,3].map(offset=>new WeightedNURBSCurve(joinA.points.map(point=>[point[0],point[1]+offset,point[2]+offset*.2,point[3]]),{degree:joinA.degree,knots:joinA.knots})),loft=WeightedNURBSSurface.loft(loftSections);for(let section=0;section<4;section++)for(let index=0;index<=8;index++){const t=index/8,a=loft.getPoint(section/3,t),b=loftSections[section].getPoint(t);assert.ok(Math.hypot(...a.map((value,axis)=>value-b[axis]))<1e-8);}const skinGrid=Array.from({length:4},(_,u)=>Array.from({length:4},(_,v)=>[u,v,u*v/3,1])),skin=WeightedNURBSSurface.skin(skinGrid);for(let u=0;u<4;u++)for(let v=0;v<4;v++){const point=skin.getPoint(u/3,v/3);assert.ok(Math.hypot(...point.map((value,axis)=>value-skinGrid[u][v][axis]))<1e-8);}const sweepProfile=new WeightedNURBSCurve([[0,0,0,1],[0,.5,0,.8],[0,1,0,1]],{degree:2}),sweepRail=new WeightedNURBSCurve([[0,0,0,1],[1,0,.5,.9],[2,0,0,1]],{degree:2}),sweep=WeightedNURBSSurface.sweep(sweepProfile,sweepRail);for(const u of [0,.3,.8,1])for(const v of [0,.4,1]){const point=sweep.getPoint(u,v),railPoint=sweepRail.getPoint(u),profilePoint=sweepProfile.getPoint(v);assert.ok(Math.hypot(...point.map((value,axis)=>value-railPoint[axis]-profilePoint[axis]))<1e-8);}
const elevatedSurface=surface.clone().elevateDegreeU().elevateDegreeV();assert.equal(elevatedSurface.degreeU,surface.degreeU+1);assert.equal(elevatedSurface.degreeV,surface.degreeV+1);for(let u=0;u<=8;u++)for(let v=0;v<=8;v++){const a=surface.getPoint(u/8,v/8),b=elevatedSurface.getPoint(u/8,v/8);assert.ok(Math.hypot(...a.map((value,axis)=>value-b[axis]))<1e-8);}const removableSurface=surface.clone(),rows=removableSurface.controlNet.length,columns=removableSurface.controlNet[0].length;removableSurface.insertKnotU(.28).insertKnotV(.63);const removalU=removableSurface.removeKnotU(.28,{tolerance:1e-8}),removalV=removableSurface.removeKnotV(.63,{tolerance:1e-8});assert.equal(removalU.removed,true);assert.equal(removalV.removed,true);assert.equal(removableSurface.controlNet.length,rows);assert.equal(removableSurface.controlNet[0].length,columns);
const trimHole=[[[.35,.35],[.65,.35],[.65,.65],[.35,.65]]],trimmed=new TrimmedNURBSSurface(surface,{holes:trimHole}),trimmedGeometry=trimmed.tessellate({segmentsU:32,segmentsV:32});assert.equal(trimmedGeometry.userData.nurbs.boundaryConforming,true);assert.equal(trimmedGeometry.index.length/3,128);let trimmedUVArea=0;const trimEdges=new Map;for(let index=0;index<trimmedGeometry.index.length;index+=3){const ids=[trimmedGeometry.index[index],trimmedGeometry.index[index+1],trimmedGeometry.index[index+2]],points=ids.map(id=>[trimmedGeometry.attributes.uv.getX(id),trimmedGeometry.attributes.uv.getY(id)]),center=[points.reduce((sum,point)=>sum+point[0],0)/3,points.reduce((sum,point)=>sum+point[1],0)/3];assert.equal(trimmed.contains(center[0],center[1]),true);trimmedUVArea+=Math.abs((points[1][0]-points[0][0])*(points[2][1]-points[0][1])-(points[1][1]-points[0][1])*(points[2][0]-points[0][0]))/2;for(let edge=0;edge<3;edge++){const pair=[ids[edge],ids[(edge+1)%3]].sort((a,b)=>a-b),key=pair.join(":");trimEdges.set(key,(trimEdges.get(key)||0)+1);}}assert.ok(Math.abs(trimmedUVArea-.91)<1e-6);const onSegment=(point,a,b)=>Math.abs((b[0]-a[0])*(point[1]-a[1])-(b[1]-a[1])*(point[0]-a[0]))<1e-6&&point[0]>=Math.min(a[0],b[0])-1e-6&&point[0]<=Math.max(a[0],b[0])+1e-6&&point[1]>=Math.min(a[1],b[1])-1e-6&&point[1]<=Math.max(a[1],b[1])+1e-6,trimLoops=[trimmed.outer,...trimmed.holes];for(const [key,count] of trimEdges)if(count===1)for(const id of key.split(":").map(Number)){const point=[trimmedGeometry.attributes.uv.getX(id),trimmedGeometry.attributes.uv.getY(id)];assert.ok(trimLoops.some(loop=>loop.some((a,index)=>onSegment(point,a,loop[(index+1)%loop.length]))));}assert.throws(()=>new TrimmedNURBSSurface(surface,{outer:[[0,0],[1,1],[0,1],[1,0]]}),/zero area|self-intersects/);

const box = new BoxGeometry(2,2,2,4,4,4);
const unwrapper = new SmartUVUnwrapper({angle:.2,padding:.02}), unwrapped = unwrapper.unwrap(box);
assert.ok(unwrapper.report().charts >= 6);
for (let i=0;i<unwrapped.attributes.uv.count;i++) { assert.ok(unwrapped.attributes.uv.getX(i)>=0&&unwrapped.attributes.uv.getX(i)<=1); assert.ok(unwrapped.attributes.uv.getY(i)>=0&&unwrapped.attributes.uv.getY(i)<=1); }
TangentSpaceGenerator.generate(unwrapped); assert.equal(unwrapped.attributes.tangent.count, unwrapped.attributes.position.count);

const retopologizer = new QuadRetopologizer, retopology = retopologizer.retopologize(box,{maximumAngle:.1,relaxIterations:1});
assert.ok(retopologizer.report().quads > 0);
assert.ok(retopology.faces.some(face => !face.deleted && retopology.faceVertices(face.id).length === 4));

const before = box.attributes.position.array.slice(), sculpt = new SculptSession(box,{symmetry:{x:true}});
sculpt.stroke("inflate",[1,0,0],{radius:1.25,strength:.12}).stroke("smooth",[1,0,0],{radius:.6,strength:.1});
assert.ok(sculpt.report().verticesMoved > 0);
assert.notDeepEqual(Array.from(sculpt.result().attributes.position.array), Array.from(before));
assert.equal(sculpt.undo(), true);

const cubeTopology = TopologyMesh.fromFaces(
  [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],
  [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]
);
const multires = new MultiresolutionSculpt(cubeTopology).subdivide(2);
assert.equal(multires.report().levels,3);
assert.ok(multires.topology().vertices.length > cubeTopology.vertices.length);
multires.applyDetail(0,[.01,.02,0]); assert.ok(multires.geometry().attributes.normal);

const graph = new GeometryNodeGraph;
graph.addNode("source","value",{value:cubeTopology}).addNode("subdivision","subdivide",{levels:2}).addNode("result","output");
graph.connect("source","subdivision","geometry").connect("subdivision","result","geometry").setOutput("result");
const graphGeometry = await graph.evaluate({cacheKey:"certification"});
assert.ok(graphGeometry.attributes.position.count > cubeTopology.vertices.length);
await graph.evaluate({cacheKey:"certification"}); assert.ok(graph.report().stats.cacheHits > 0);

const scalp = new PlaneGeometry(2,2,8,8), groom = new HairGroom({seed:42}).generateFromSurface(scalp,{count:32,segments:8,length:.4,curl:2}).interpolateGuides(16);
assert.equal(groom.strands.length,48);
const cards = groom.toCardGeometry({width:.02}), tubes = groom.toTubeGeometry({radialSegments:4});
assert.ok(cards.attributes.position.count > 500); assert.ok(tubes.attributes.position.count > cards.attributes.position.count);

const assets = { gear:ProceduralAssetFactory.gear({teeth:32}), panel:ProceduralAssetFactory.beveledPanel({bevelSegments:3}), staircase:ProceduralAssetFactory.staircase({steps:10}), vessel:ProceduralAssetFactory.vessel({radialSegments:48}), facade:ProceduralAssetFactory.facade({columns:5,rows:3}) };
for (const geometry of Object.values(assets)) { assert.ok(geometry.attributes.position.count > 0); assert.ok(geometry.attributes.normal); }

console.log(JSON.stringify({
  format:"faoxom-v12-code-modeling-parity-1", nurbs:{curveSamples:curve.adaptiveSample({tolerance:1e-3}).length,surfaceVertices:nurbsGeometry.attributes.position.count,trimmedTriangles:trimmedGeometry.index.length/3,knotInsertion:true,curveSplit:true,surfaceSplitUV:true,continuityDiagnostics:true,degreeElevation:true,errorBoundedKnotRemoval:true,continuityJoin:true,ruledSurface:true,loftSurface:true,skinSurface:true,translationalSweep:true,errorControlledTessellation:true,planeIntersectionCurves:true,boundaryConformingTrims:true},
  uv:{charts:unwrapper.report().charts,tangents:unwrapped.attributes.tangent.count}, retopology:retopologizer.report(), sculpt:sculpt.report(),
  multires:multires.report(), geometryNodes:graph.report(), hair:{strands:groom.strands.length,cardVertices:cards.attributes.position.count,tubeVertices:tubes.attributes.position.count}, proceduralAssets:Object.fromEntries(Object.entries(assets).map(([name,geometry])=>[name,geometry.attributes.position.count])), correctness:true
},null,2));
