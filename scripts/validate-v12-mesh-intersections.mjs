import assert from "node:assert/strict";
import { Geometry, MeshIntersectionAnalyzer, TriangleIntersectionClassifier } from "../src/index.js";

const proper = TriangleIntersectionClassifier.classify(
  [[-1,-1,0],[1,-1,0],[0,1,0]],
  [[0,-.5,-1],[0,-.5,1],[0,.5,0]]
);
assert.ok(proper.type === "proper" || proper.type === "touching"); assert.ok(proper.points.length >= 2);
const coplanar = TriangleIntersectionClassifier.classify(
  [[0,0,0],[2,0,0],[0,2,0]],
  [[.25,.25,0],[1.25,.25,0],[.25,1.25,0]]
);
assert.equal(coplanar.type,"coplanar-overlap");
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
console.log(JSON.stringify({format:"faoxom-v12-mesh-intersections-1",proper:proper.type,coplanar:coplanar.type,selfIntersections:intersections.length,report:analyzer.report(),correctness:true},null,2));
