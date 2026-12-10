import assert from "node:assert/strict";
import { DirectionalRadianceCache } from "../src/renderers/DirectionalRadianceCache.js";

const uploads=[],cache=new DirectionalRadianceCache({resolution:4,cascadeCount:2,baseExtent:4,extentScale:4,temporalBlend:.5,propagationDecay:.9,uploadProvider(payload){uploads.push(payload);return{ok:true};}});cache.configure([0,0,0]);assert.equal(cache.inject({position:[1,1,1],direction:[1,0,0],radiance:[4,1,.5],distance:2}),true);cache.resolve();const forward=cache.sample([1,1,1],[1,0,0]),backward=cache.sample([1,1,1],[-1,0,0]);assert.ok(forward[0]>backward[0]);assert.ok(forward[0]>0);assert.equal(cache.report().validProbes[0],1);

cache.inject({position:[1,1,1],direction:[1,0,0],radiance:[0,0,4],distance:4});cache.resolve();const blended=cache.sample([1,1,1],[1,0,0]);assert.ok(blended[0]>0&&blended[2]>0);assert.ok(cache.cascades[0].distance[cache.index(2,2,2)]>2);

cache.propagate(2);const propagated=cache.sample([3,1,1],[1,0,0]);assert.ok(propagated[0]>0||propagated[2]>0);assert.ok(cache.report().stats.propagatedProbes>0);
const snapshot=cache.snapshot(),before=cache.sample([1,1,1],[1,0,0]);const invalidated=cache.invalidate({min:[.5,.5,.5],max:[1.5,1.5,1.5]});assert.ok(invalidated>0);assert.deepEqual(cache.sample([1,1,1],[1,0,0]),[0,0,0]);cache.restore(snapshot);const restored=cache.sample([1,1,1],[1,0,0]);for(let i=0;i<3;i++)assert.ok(Math.abs(restored[i]-before[i])<1e-6);
assert.deepEqual(cache.upload(),{ok:true});assert.equal(uploads.length,1);assert.equal(uploads[0].length,2);

let barriers=0;const blocked=new DirectionalRadianceCache({resolution:3,cascadeCount:1,baseExtent:3,barrierProvider(){barriers++;return true;}});blocked.inject({position:[0,0,0],direction:[0,1,0],radiance:[1,1,1]});blocked.resolve().propagate(1);assert.ok(barriers>0);assert.ok(blocked.report().stats.leakRejected>0);
cache.dispose();assert.throws(()=>cache.sample([0,0,0]),/disposed/);
console.log("v9 directional radiance cache: ok");
