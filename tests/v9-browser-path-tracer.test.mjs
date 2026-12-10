import assert from "node:assert/strict";
import { BrowserPathTracingProvider } from "../src/renderers/BrowserPathTracingProvider.js";
import { BrowserPathTracedPhotoMode } from "../src/renderers/AutonomousRendering.js";

const scene={materials:[{color:[1,1,1],emission:[4,2,1],emissionStrength:1}],spheres:[{center:[0,0,0],radius:1,material:0}],triangles:[{a:[-2,-1,-2],b:[2,-1,-2],c:[2,-1,2],material:0},{a:[-2,-1,-2],b:[2,-1,2],c:[-2,-1,2],material:0}],environment:[0,0,0]},camera={position:[0,0,5],target:[0,0,0],up:[0,1,0],fov:40};
const provider=new BrowserPathTracingProvider({width:3,height:3,maxBounces:4,seed:9}),first=await provider.renderSample(scene,camera,{sample:0}),second=await provider.renderSample(scene,camera,{sample:0});assert.deepEqual(first,second);assert.equal(first.length,36);const center=4*4;assert.ok(first[center]>0);assert.ok(first[center+1]>0);assert.equal(first[center+3],1);const report=provider.report();assert.equal(report.scene.spheres,1);assert.equal(report.scene.triangles,2);assert.equal(report.scene.bvh,true);assert.ok(report.stats.rays>=18);assert.ok(report.stats.triangleTests>0);

const mode=new BrowserPathTracedPhotoMode(provider,{maxSamples:2,timeBudgetMs:1000});mode.start(scene,camera,{maxSamples:2});await mode.step({width:3,height:3});assert.equal(mode.state,"complete");assert.equal(mode.samples,2);assert.equal(mode.result().length,36);

const glass=new BrowserPathTracingProvider({width:1,height:1,maxBounces:5,seed:4});const glassResult=await glass.renderSample({materials:[{color:[1,1,1],transmission:1,ior:1.5}],spheres:[{center:[0,0,0],radius:1,material:0}],environment:[.2,.3,.4]},camera,{sample:1});assert.ok(glassResult[0]>=0&&glassResult[1]>=0&&glassResult[2]>=0);
console.log("v9 browser path tracer: ok");
