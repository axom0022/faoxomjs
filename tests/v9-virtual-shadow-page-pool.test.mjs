import assert from "node:assert/strict";
import { VirtualShadowMap } from "../src/renderers/VirtualShadowMap.js";
import { VirtualShadowPhysicalPagePool } from "../src/renderers/VirtualShadowPhysicalPagePool.js";

let destroyed=0;const texture={createView(options){return{options};},destroy(){destroyed++;}},device={limits:{maxTextureArrayLayers:8},createTexture(){return texture;},createSampler(options){return{options};}},pool=new VirtualShadowPhysicalPagePool(device,{pageSize:64,physicalPages:2});assert.equal(pool.report().free,2);assert.equal(pool.layer(1).options.baseArrayLayer,1);
function map(){const value=Object.create(VirtualShadowMap.prototype);value.pagePool=pool;value.pagesPerSide=4;value.resident=new Map();value.tableData=new Uint32Array(16);value.tileOwners=new Array(2).fill(-1);value.freeTiles=[];value.frame=0;value.stats={allocated:0,evicted:0,cacheHits:0};value.flushPageTable=()=>value;return value;}
const first=map(),second=map(),a=first.allocate({id:1,weight:10}),b=second.allocate({id:2,weight:5});assert.notEqual(a.tile,b.tile);assert.equal(pool.report().resident,2);first.pin(0,1,0,true); // page id 1 at level 0, x 1, y 0
const c=second.allocate({id:3,weight:20});assert.ok(c);assert.equal(first.resident.has(1),true);assert.equal(second.resident.has(2),false);assert.equal(second.resident.has(3),true);assert.equal(pool.report().stats.evictions,1);
second.pin(0,3,0,true);assert.equal(pool.allocate(first,{id:4,weight:1}),null);assert.equal(pool.report().stats.pinnedFailures,1);second.pin(0,3,0,false);const d=first.allocate({id:4,weight:1});assert.ok(d);assert.equal(pool.report().resident,2);
assert.equal(pool.releaseOwner(first)>=1,true);assert.ok(pool.report().free>=1);pool.dispose();assert.equal(destroyed,1);assert.throws(()=>pool.allocate(first,{id:9}),/disposed/);
console.log("v9 virtual shadow page pool: ok");
