import assert from "node:assert/strict";
import { BoxGeometry, CertifiedBooleanSolver } from "../src/index.js";

const left = new BoxGeometry(2,2,2), overlap = new BoxGeometry(2,2,2); overlap.translate(.75,.25,.1);
const solver = new CertifiedBooleanSolver({baseResolution:12,maximumResolution:24,maximumAttempts:3});
for (const operation of ["union","subtract","intersect"]) {
  const output = solver.solve(left,overlap,operation,{resolution:12,intersectionTolerance:1e-6,requireExactIntersectionCurves:true});
  assert.equal(output.userData.certifiedBoolean.passed,true);
  assert.equal(output.userData.certifiedBoolean.attempts.at(-1).backend,"bsp");
  assert.ok(output.userData.certifiedBoolean.preflight.intersections>0);
  assert.ok(output.userData.certifiedBoolean.preflight.curveSegments>0);
  assert.ok(output.userData.certifiedBoolean.preflight.curves.closedLoops>=1);
  assert.equal(output.userData.certifiedBoolean.attempts[0].intersectionCurves.passed,true);
  const final = output.userData.certifiedBoolean.attempts.at(-1).certification;
  assert.equal(final.passed,true); assert.equal(final.validation.closed,true); assert.ok(final.faces>0);
}
const strictSolver=new CertifiedBooleanSolver({baseResolution:8,maximumResolution:8,maximumAttempts:1}),strictOutput=strictSolver.union(left,overlap,{resolution:8,requireExactIntersectionCurves:true,intersectionTolerance:1e-6});assert.equal(strictOutput.userData.certifiedBoolean.attempts.at(-1).backend,"bsp");assert.equal(strictOutput.userData.certifiedBoolean.attempts.at(-1).certification.passed,true);assert.equal(strictOutput.userData.certifiedBoolean.attempts.at(-1).intersectionCurves.passed,true);assert.equal(strictOutput.userData.tJunctionRepair.resultBoundaryEdges,0);
const coplanar = new BoxGeometry(2,2,2); coplanar.translate(2,0,0);
const touching = solver.union(left,coplanar,{resolution:16});
assert.equal(touching.userData.certifiedBoolean.passed,true);
console.log(JSON.stringify({format:"faoxom-v12-certified-booleans-1",overlapOperations:3,coplanarContact:true,stats:solver.report(),correctness:true},null,2));
