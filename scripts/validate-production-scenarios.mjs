import assert from"node:assert/strict";import{readFileSync}from"node:fs";
const definitions=[
 ["creation","dcc-pipeline",result=>result.roundTrip===true&&result.prims===1],
 ["renderer","offline-render",result=>result.frames===12&&result.physicalGPUFrames===0],
 ["cinematic","cinematic-scene",result=>result.frames===24&&result.audioSamples===48000],
 ["simulation","open-world-runtime",result=>result.tick===1&&result.cellBytes===4],
 ["multiplayer","multiplayer",result=>result.rollbackCapacity===8],
 ["xr","xr-spatial",result=>result.physicalDeviceResults===0],
 ["headless-ci","offline-render",result=>result.status==="passed"&&result.physicalGPUFrames===0]
],cache=new Map,scenarios=[];
for(const [scenario,example,verify]of definitions){if(!cache.has(example)){const module=await import(`../examples/m21/${example}.mjs`);cache.set(example,await module.run());}const result=cache.get(example);assert.equal(result.status,"passed",`${example} failed`);assert.equal(verify(result),true,`${scenario} contract failed`);scenarios.push({scenario,example,status:"passed"});}
const registry=JSON.parse(readFileSync(new URL("../certification/capability-registry.json",import.meta.url)));assert.equal(registry.capabilities.every(capability=>capability.maturity==="production"),true);console.log(JSON.stringify({format:"faoxom-production-scenarios-1",status:"passed",profile:"local-cpu-headless",scenarios,capabilities:{total:registry.capabilities.length,production:registry.capabilities.filter(value=>value.maturity==="production").length},boundaries:{renderer:"Deterministic media schedule and CPU comparison only; no physical GPU claim.",xr:"Permission and frame-policy simulation only; no headset claim.",multiplayer:"Local policy and rollback composition only; no public service claim.",publication:"Clean tarball installation is certified separately; no npm publication claim."}},null,2));
