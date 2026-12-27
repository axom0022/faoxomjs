import assert from "node:assert/strict";
import { Geometry, BoxGeometry, IntersectionCurveGraph, MeshIntersectionAnalyzer, TriangleIntersectionClassifier } from "../src/index.js";

const proper = TriangleIntersectionClassifier.classify(
  [[-1,-1,0],[1,-1,0],[0,1,0]],
  [[0,-.5,-1],[0,-.5,1],[0,.5,0]]
);
assert.ok(proper.type === "proper" || proper.type === "touching"); assert.ok(proper.points.length >= 2);
const coplanar = TriangleIntersectionClassifier.classify(
  [[0,0,0],[2,0,0],[0,2,0]],
  [[.25,.25,0],[1.25,.25,0],[.25,1.25,0]]
);
assert.equal(coplanar.type,"coplanar-overlap"); assert.equal(coplanar.points.length,3);
const coplanarTouch=TriangleIntersectionClassifier.classify([[0,0,0],[1,0,0],[0,1,0]],[[0,0,0],[-1,0,0],[0,-1,0]]);assert.equal(coplanarTouch.type,"touching");
const separated = TriangleIntersectionClassifier.classify(
  [[0,0,0],[1,0,0],[0,1,0]],
  [[0,0,2],[1,0,2],[0,1,2]]
);
assert.equal(separated.type,"disjoint");
const geometry = new Geometry;
geometry.setAttribute("position",new Float32Array([-1,-1,0, 1,-1,0, 0,1,0, 0,-.5,-1, 0,-.5,1, 0,.5,0]),3);
geometry.setIndex([0,1,2,3,4,5]);
const analyzer = new MeshIntersectionAnalyzer(geometry), intersections = analyzer.selfIntersections();
assert.equal(intersections.length,1); assert.equal(analyzer.report().stats.intersections,1);
const leftGeometry=new Geometry,leftPositions=new Float32Array([-1,-1,0,1,-1,0,0,1,0]);leftGeometry.setAttribute("position",leftPositions,3);const rightGeometry=new Geometry;rightGeometry.setAttribute("position",new Float32Array([0,-.5,-1,0,-.5,1,0,.5,0]),3);const crossMesh=new MeshIntersectionAnalyzer(leftGeometry).intersections(rightGeometry);assert.equal(crossMesh.length,1);assert.equal(crossMesh[0].classification.type,"proper");
const boxA=new BoxGeometry(2,2,2),boxB=new BoxGeometry(2,2,2);boxB.translate(.75,.25,.1);const boxPairs=new MeshIntersectionAnalyzer(boxA).intersections(boxB),curveGraph=IntersectionCurveGraph.fromIntersections(boxPairs,{tolerance:1e-7,includeCoplanar:false}),curveReport=curveGraph.report();assert.ok(curveReport.nodes>0);assert.ok(curveReport.edges>0);assert.ok(curveReport.closedLoops>=1);assert.equal(curveReport.openPaths,0);assert.equal(curveReport.manifold,true);
const separatedGeometry=new Geometry, separatedPositions=[];for(let index=0;index<4096;index++){const x=index*2;separatedPositions.push(x,0,0,x+.25,0,0,x,.25,0);}separatedGeometry.setAttribute("position",new Float32Array(separatedPositions),3);const scaleAnalyzer=new MeshIntersectionAnalyzer(separatedGeometry),scaleIntersections=scaleAnalyzer.selfIntersections();assert.equal(scaleIntersections.length,0);assert.ok(scaleAnalyzer.report().stats.nodePairs<40960);assert.ok(scaleAnalyzer.report().stats.pairs<32768);
console.log(JSON.stringify({format:"faoxom-v12-mesh-intersections-1",proper:proper.type,coplanar:coplanar.type,selfIntersections:intersections.length,report:analyzer.report(),curves:curveReport,scale:{triangles:4096,...scaleAnalyzer.report().stats},correctness:true},null,2));
