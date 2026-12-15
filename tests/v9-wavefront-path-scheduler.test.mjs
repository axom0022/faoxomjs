import assert from "node:assert/strict";
import { WavefrontPathStore, WavefrontQueue, WavefrontPathScheduler, wavefrontQueueWGSL } from "../src/renderers/WavefrontPathScheduler.js";

const queue=new WavefrontQueue(2);assert.equal(queue.push(3),true);assert.equal(queue.push(4),true);assert.equal(queue.push(5),false);assert.equal(queue.overflow,1);assert.equal(new Uint32Array(queue.pack())[0],2);queue.clear();assert.equal(queue.overflow,0);
const store=new WavefrontPathStore(1);store.set(0,{origin:[1,2,3],direction:[0,0,-1],throughput:[1,.5,.25],radiance:[0,0,0],pixel:7,depth:2,randomState:9,wavelength:550,flags:1});assert.equal(store.pack().byteLength,80);assert.deepEqual(store.get(0).origin,[1,2,3]);
const callbacks={
  generate(pixel,sample,rng){return{origin:[pixel,0,0],direction:[0,0,-1],randomState:rng.value};},
  intersect(state,index,depth){return depth<2?{position:[state.origin[0],0,-depth-1],normal:[0,0,1]}:null;},
  shade(state,hit,rng,index,depth){if(depth===0)return{emission:[.2,.2,.2],shadow:{direction:[0,1,0],distance:10,contribution:[.5,.5,.5]},scatter:{origin:hit.position,direction:[0,0,-1],throughput:[.5,.5,.5]}};return{emission:[.4,.4,.4],terminate:true};},
  visibility(state,shadow){return state.pixel===0;},
  miss(){return[.1,.1,.1];}
};
const scheduler=new WavefrontPathScheduler({width:2,height:1,samplesPerPixel:2,maxDepth:4,rouletteDepth:99,seed:11});
const result=scheduler.run(callbacks);
for(const channel of result.pixels.slice(0,3))assert.ok(Math.abs(channel-.9)<1e-6);
for(const channel of result.pixels.slice(3,6))assert.ok(Math.abs(channel-.4)<1e-6);
assert.equal(result.stats.generated,4);assert.equal(result.stats.intersections,8);assert.equal(result.stats.shadowRays,4);assert.equal(result.stats.visibleShadowRays,2);assert.equal(result.stats.queueOverflow,0);
const replay=new WavefrontPathScheduler({width:2,height:1,samplesPerPixel:2,maxDepth:4,rouletteDepth:99,seed:11}).run(callbacks);assert.deepEqual(replay.pixels,result.pixels);
const gpu=scheduler.gpuBuffers();assert.equal(gpu.pathStride,80);assert.equal(gpu.paths.byteLength,2*2*80);assert.match(wavefrontQueueWGSL,/atomicAdd/);assert.equal(scheduler.report().backend,"portable-wavefront-reference");
console.log("v9 wavefront path scheduler: ok");
