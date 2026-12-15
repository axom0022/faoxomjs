import assert from "node:assert/strict";
import { ReSTIRReservoir, ReSTIRReservoirSampler, restirDirectLightingWGSL } from "../src/renderers/ReSTIRDirectLighting.js";
import { restirCandidateWGSL, restirSpatialWGSL } from "../src/renderers/AdvancedLighting.js";

const reservoir=new ReSTIRReservoir;
reservoir.update({id:0},2,.5,0,1);
reservoir.update({id:1},1,.5,.99,1);
assert.equal(reservoir.sample.id,0);
assert.equal(reservoir.weightSum,6);
assert.equal(reservoir.sampleCount,2);
assert.equal(reservoir.normalization(),1.5);
const merged=new ReSTIRReservoir;
merged.merge(reservoir,4,0,{maxSampleCount:1});
assert.equal(merged.sampleCount,1);
assert.equal(merged.weightSum,6);
assert.equal(merged.normalization(),1.5);

const lights=[{id:0,radiance:[2,1,.5]},{id:1,radiance:[.5,1,2]},{id:2,radiance:[1,1,1]}];
const surfaces=Array.from({length:8},(_,index)=>({valid:true,normal:[0,1,0],depth:1+index*.001}));
const callbacks={
  sample(surface,u){const index=Math.min(lights.length-1,Math.floor(u*lights.length));return{sample:lights[index],proposalPdf:1/lights.length};},
  target(light){return light.radiance.reduce((sum,value)=>sum+value,0)/3;},
  contribution(light){return light.radiance;},
  reproject(pixel){return pixel;},
  temporalValid(current,history){return Math.abs(current.depth-history.depth)<.01;},
  spatialValid(current,neighbor){return Math.abs(current.depth-neighbor.depth)<.01;},
  neighbors(pixel){return[(pixel+1)%surfaces.length];},
  visibility(light,surface,pixel){return !(light.id===2&&pixel===0);}
};
const restir=new ReSTIRReservoirSampler({width:8,height:1,candidates:32,spatialRounds:1,spatialNeighbors:1,seed:7});
const first=restir.run(surfaces,callbacks),second=restir.run(surfaces,callbacks);
assert.equal(first.reservoirs.length,8);
assert.equal(second.reservoirs.every(value=>value.sampleCount>32),true);
assert.equal(second.reservoirs.some(value=>value.source==="temporal"||value.source==="spatial"),true);
assert.equal(second.estimates.every(value=>Array.isArray(value)&&value.every(Number.isFinite)),true);
assert.equal(restir.stats.temporalTests,8);
assert.equal(restir.stats.spatialTests,16);
assert.equal(restir.stats.visibilityTests,16);
const replay=new ReSTIRReservoirSampler({width:8,height:1,candidates:32,spatialRounds:1,spatialNeighbors:1,seed:7});
assert.deepEqual(replay.run(surfaces,callbacks).estimates,first.estimates);
assert.match(restirDirectLightingWGSL,/restirMerge/);
assert.match(restirCandidateWGSL,/acceptedWeight=candidateWeight\*f32\(acceptedCount\)\/f32\(candidateCount\)/);
assert.match(restirSpatialWGSL,/f32\(acceptedCount\) \/ f32\(max\(neighbor.count,1u\)\)/);
assert.equal(restir.report().backend,"portable-restir-di-reference");
console.log("v9 ReSTIR direct lighting: ok");
