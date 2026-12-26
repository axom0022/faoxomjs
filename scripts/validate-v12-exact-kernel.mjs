import assert from "node:assert/strict";
import { BoxGeometry, CertifiedBooleanSolver, Matrix4, TopologyMesh } from "../src/index.js";

function volume(geometry){const position=geometry.attributes.position,index=geometry.index||Array.from({length:position.count},(_,id)=>id);let result=0;for(let offset=0;offset+2<index.length;offset+=3){const a=index[offset],b=index[offset+1],c=index[offset+2],ax=position.getX(a),ay=position.getY(a),az=position.getZ(a),bx=position.getX(b),by=position.getY(b),bz=position.getZ(b),cx=position.getX(c),cy=position.getY(c),cz=position.getZ(c);result+=(ax*(by*cz-bz*cy)-ay*(bx*cz-bz*cx)+az*(bx*cy-by*cx))/6;}return Math.abs(result);}
function signature(geometry){const position=geometry.attributes.position,index=geometry.index||[];return JSON.stringify([Array.from(position.array,value=>Math.round(value*1e9)/1e9),Array.from(index)]);}
function box(size=2,translation=[0,0,0]){const geometry=new BoxGeometry(size,size,size);geometry.translate(...translation);return geometry;}

const cases=[];
cases.push({name:"non-coplanar-overlap",a:box(),b:box(2,[.75,.25,.1]),expected:{union:11.84375,subtract:3.84375,intersect:4.15625}});
const rotated=box();rotated.applyMatrix4(new Matrix4().makeRotationZ(.37));rotated.translate(.4,.2,.1);cases.push({name:"rotated-overlap",a:box(),b:rotated});
cases.push({name:"nested-shell",a:box(),b:box(1),expected:{union:8,subtract:7,intersect:1}});
cases.push({name:"disjoint-shells",a:box(),b:box(1,[4,0,0]),expected:{union:9,subtract:8,intersect:0}});
cases.push({name:"coincident-shells",a:box(),b:box(),expected:{union:8,subtract:0,intersect:8}});
cases.push({name:"coplanar-face-contact",a:box(),b:box(2,[2,0,0]),expected:{union:16,subtract:8,intersect:0}});
cases.push({name:"edge-contact",a:box(),b:box(2,[2,2,0]),expected:{union:16,subtract:8,intersect:0},contact:2});
cases.push({name:"vertex-contact",a:box(),b:box(2,[2,2,2]),expected:{union:16,subtract:8,intersect:0},contact:3});
cases.push({name:"near-degenerate-overlap",a:box(),b:box(2,[1.99999,.2,.1]),tolerance:1e-7});
cases.push({name:"thin-cutter",a:box(),b:new BoxGeometry(.02,3,3)});
cases.push({name:"large-coordinate-overlap",a:box(2,[100000,100000,100000]),b:box(2,[100000.75,100000.25,100000.1])});
cases.push({name:"small-scale-overlap",a:box(.001),b:box(.001,[.0004,.0002,.0001]),tolerance:1e-10});

let operations=0,exactContactOperations=0,curveNodes=0;const reports=[];
for(const fixture of cases){const operationReports=[];for(const operation of ["union","subtract","intersect"]){const options={requireExactIntersectionCurves:true,intersectionTolerance:fixture.tolerance||1e-7,resolution:8},solver=new CertifiedBooleanSolver({baseResolution:8,maximumResolution:12,maximumAttempts:2}),output=solver.solve(fixture.a,fixture.b,operation,options),record=output.userData.certifiedBoolean,attempt=record.attempts.at(-1),topology=TopologyMesh.fromGeometry(output);
    assert.equal(record.passed,true,`${fixture.name} ${operation} was not certified`);assert.equal(attempt.certification.passed,true,`${fixture.name} ${operation} topology failed`);assert.equal(attempt.intersectionCurves.passed,true,`${fixture.name} ${operation} curve reconstruction failed`);assert.equal(topology.validate({closed:true}).valid,true,`${fixture.name} ${operation} is not closed`);
    if(fixture.contact>=2){assert.equal(attempt.backend,"exact-contact",`${fixture.name} ${operation} expected exact-contact`);assert.equal(attempt.intersectionCurves.codimension,fixture.contact);exactContactOperations++;}else assert.equal(attempt.backend,"bsp");
    const second=new CertifiedBooleanSolver({baseResolution:8,maximumResolution:12,maximumAttempts:2}).solve(fixture.a,fixture.b,operation,options);assert.equal(signature(output),signature(second),`${fixture.name} ${operation} is not deterministic`);
    const measuredVolume=volume(output),expected=fixture.expected&&fixture.expected[operation];if(expected!==undefined)assert.ok(Math.abs(measuredVolume-expected)<=Math.max(1e-7,expected*1e-7),`${fixture.name} ${operation} volume ${measuredVolume} != ${expected}`);
    curveNodes+=record.preflight.curves?.nodes||0;operations++;operationReports.push({operation,backend:attempt.backend,vertices:attempt.certification.vertices,faces:attempt.certification.faces,volume:+measuredVolume.toFixed(9),curveNodes:record.preflight.curves?.nodes||0});}
  reports.push({name:fixture.name,operations:operationReports});}
assert.equal(operations,cases.length*3);
console.log(JSON.stringify({format:"faoxom-v12-exact-kernel-1",fixtures:cases.length,operations,exactContactOperations,curveNodes,reports,deterministic:true,strictIntersectionCurves:true,correctness:true},null,2));
