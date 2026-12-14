import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { ContentAddressedAssetGraph } from "../src/extras/ContentAddressedAssetGraph.js";

const graph=new ContentAddressedAssetGraph({crypto:webcrypto,maxBytes:1024});
graph.registerTransform("concat",{version:2,contentType:"text/plain",run(inputs,{parameters}){const prefix=new TextEncoder().encode(parameters.prefix);const size=inputs.reduce((sum,value)=>sum+value.length,0)+prefix.length,out=new Uint8Array(size);let cursor=0;out.set(prefix,cursor);cursor+=prefix.length;for(const input of inputs){out.set(input,cursor);cursor+=input.length;}return{data:out,metadata:{deterministic:true},claims:[{type:"maxBytes",value:32}]};},validate(data){return data.length>0;}});
const a=await graph.source("a","alpha",{contentType:"text/plain"}),b=await graph.source("b","beta",{contentType:"text/plain"});
assert.equal((await graph.source("a-alias","alpha",{contentType:"text/plain"})).record.key,a.record.key);
const first=await graph.build("combined","concat",[a,b],{parameters:{prefix:">"}}),second=await graph.build("combined-alias","concat",["a","b"],{parameters:{prefix:">"}});
assert.equal(first.record.key,second.record.key);assert.equal(new TextDecoder().decode(first.data()),">alphabeta");assert.deepEqual((await graph.verify(first)).violations,[]);
assert.equal(graph.provenance(first).nodes.length,3);assert.equal(graph.evict(a),false);assert.equal(graph.report().stats.cacheHits,1);
first.record.data[0]=0;assert.match((await graph.verify(first)).violations[0],/content hash/);
assert.equal(graph.manifest().format,"faoxom-content-graph-1");
console.log("v9 content-addressed assets: ok");
