import assert from "node:assert/strict";
import { VCMPathVertex, VCMVertexMap, BidirectionalVCMIntegrator, vcmBalanceWeight } from "../src/renderers/BidirectionalVCM.js";
assert.ok(Math.abs(vcmBalanceWeight(2,[1],2)-.8)<1e-12);
const map=new VCMVertexMap(1);map.insert({position:[0,0,0],depth:1});map.insert({position:[2,0,0],depth:1});assert.equal(map.query([.5,0,0],.6).length,1);assert.equal(map.query([0,0,0],3).length,2);
const integrator=new BidirectionalVCMIntegrator({radius:1,alpha:.7});
const result=integrator.render({pixels:1,lightPaths:1,random:()=>.5,generateLightPath(){return[new VCMPathVertex({position:[0,0,0],normal:[0,1,0],throughput:[1,1,1],forwardPdf:1,pathPdf:1,depth:1})];},generateCameraPath(){return[new VCMPathVertex({position:[0,0,0],normal:[0,1,0],throughput:[1,1,1],forwardPdf:1,pathPdf:1,depth:1})];},evaluate(camera,light,strategy){return{contribution:[1,2,3],strategyPdf:strategy==="connection"?1:1/(Math.PI),alternativePdfs:[]};},visible(){return true;}});
assert.deepEqual(Array.from(result.pixels),[2,4,6]);assert.equal(integrator.stats.connections,1);assert.equal(integrator.stats.merges,1);assert.equal(integrator.stats.connectionVisible,1);
const second=integrator.render({pixels:1,lightPaths:1,generateLightPath(){return[{position:[0,0,0],depth:1,pathPdf:1}]},generateCameraPath(){return[{position:[0,0,0],depth:1,pathPdf:1,delta:true,emission:[.5,.5,.5]}]},evaluate(){throw new Error("delta vertex must not connect")}});assert.deepEqual(Array.from(second.pixels),[.5,.5,.5]);assert.ok(second.radius<1);assert.equal(integrator.report().strategies.length,3);
console.log("v9 bidirectional VCM: ok");
