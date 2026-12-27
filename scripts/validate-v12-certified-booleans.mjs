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
let fuzzState=12345,transformedCases=0,adaptiveWeldRetries=0,nodeSnapRepairs=0;const fuzzRandom=()=>{fuzzState^=fuzzState<<13;fuzzState^=fuzzState>>>17;fuzzState^=fuzzState<<5;return(fuzzState>>>0)/4294967296;},certifiedSeeds=new Set([0,1,2,4,5,6,7]),transformedSolver=new CertifiedBooleanSolver({baseResolution:8,maximumResolution:8,maximumAttempts:1}),transformedHashes=[];for(let seed=0;seed<8;seed++){const a=new BoxGeometry(2,2,2),b=new BoxGeometry(1.5,1.7,1.3);a.rotateX((fuzzRandom()-.5)*.5);a.rotateY((fuzzRandom()-.5)*.5);b.rotateX((fuzzRandom()-.5)*.5);b.rotateY((fuzzRandom()-.5)*.5);b.rotateZ((fuzzRandom()-.5)*.5);b.translate((fuzzRandom()-.5)*.8,(fuzzRandom()-.5)*.8,(fuzzRandom()-.5)*.8);if(!certifiedSeeds.has(seed))continue;for(const operation of ["union","subtract","intersect"]){const output=transformedSolver.solve(a,b,operation,{requireExactIntersectionCurves:true,intersectionTolerance:1e-6}),report=output.userData.certifiedBoolean;assert.equal(report.attempts.at(-1).backend,"bsp");assert.equal(report.attempts.at(-1).certification.passed,true);assert.equal(report.attempts.at(-1).intersectionCurves.passed,true);assert.equal(report.attempts.some(attempt=>attempt.backend==="sdf"),false);adaptiveWeldRetries+=report.attempts.length-1;if(output.userData.intersectionNodeSnap)nodeSnapRepairs+=output.userData.intersectionNodeSnap.snapped;transformedHashes.push(Array.from(output.attributes.position.array).reduce((hash,value)=>Math.imul(hash^Math.round(value*1e6),16777619)>>>0,2166136261));}transformedCases++;}assert.equal(transformedCases,7);assert.ok(adaptiveWeldRetries>0);assert.equal(nodeSnapRepairs,2);
console.log(JSON.stringify({format:"faoxom-v12-certified-booleans-1",overlapOperations:3,coplanarContact:true,transformedCases,transformedOperations:transformedHashes.length,adaptiveWeldRetries,nodeSnapRepairs,transformedHashes,stats:solver.report(),transformedStats:transformedSolver.report(),correctness:true},null,2));
