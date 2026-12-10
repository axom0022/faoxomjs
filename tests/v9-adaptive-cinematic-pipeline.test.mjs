import assert from "node:assert/strict";
import { AdaptiveCinematicPipeline } from "../src/renderers/AdaptiveCinematicPipeline.js";
import { EngineFlightRecorder } from "../src/extras/RuntimeDelivery.js";

const submissions=[],encoder={finish(){return{commands:true};}},device={createCommandEncoder(){return encoder;},queue:{submit(commands){submissions.push(commands);}}};
const released=[],encoded=[];function adapter(name){return{async prepare(plan){return{name,key:plan.key};},async encode(context){encoded.push({name,geometry:context.geometry,plan:context.plan.path});return{path:name,diagnostics:{ok:true}};},release(prepared){released.push(prepared.name);}};}
const geometry={update(camera,options){return{commands:{count:1},stats:{selected:2},camera,options};},report(){return{ok:true};}},shadows={feedback:0,rendered:0,encodeFeedback(){this.feedback++;},async readFeedback(){return[{id:1,weight:2}];},schedule(requests){return requests;},renderPages(pages){this.rendered+=pages.length;},report(){return{feedback:this.feedback};}},radiance={encoded:0,configure(){return this;},encode(){this.encoded++;},report(){return{encoded:this.encoded};}},recorder=new EngineFlightRecorder();
const pipeline=new AdaptiveCinematicPipeline(null,{device,virtualGeometry:geometry,virtualShadows:shadows,radianceCache:radiance,flightRecorder:recorder,retireFrames:1,paths:{forward:adapter("forward"),forwardPlus:adapter("forwardPlus"),deferred:adapter("deferred"),visibility:adapter("visibility"),hybrid:adapter("hybrid")}});
const capabilities={backend:"webgpu",features:["storageBuffers","indirectDraw","integerTargets","multipleRenderTargets","compute"],memoryBudgetMB:512};
const plan=await pipeline.configure({objects:50000,lights:100,materials:300,virtualGeometry:true,rayQueries:true},capabilities);assert.equal(plan.path,"hybrid");
const output=await pipeline.render({camera:{position:{x:0,y:0,z:0},fov:60},depthView:{},width:1280,height:720,consumeShadowFeedback:true});assert.equal(output.path,"hybrid");assert.equal(encoded[0].geometry.stats.selected,2);assert.equal(shadows.feedback,1);assert.equal(shadows.rendered,1);assert.equal(radiance.encoded,1);assert.equal(submissions.length,1);assert.ok(recorder.frames.length>=1);

const fallback=await pipeline.configure({objects:2,transparentRatio:.8},{backend:"webgl2",features:[],memoryBudgetMB:128});assert.equal(fallback.path,"forward");await pipeline.render({camera:{position:{x:0,y:0,z:0}},width:1,height:1,virtualGeometry:false,shadows:false,radiance:false});assert.equal(pipeline.report().active.name,"forward");pipeline.beginFrame();assert.ok(released.includes("hybrid"));

let resolveSlow;pipeline.registerPath("visibility",{prepare(){return new Promise(resolve=>{resolveSlow=resolve;});},encode(){}});const slow=pipeline.configure({objects:50001,materials:999,virtualGeometry:true},capabilities,{prefer:"visibility"});await Promise.resolve();const fast=pipeline.configure({objects:1},{backend:"webgl2",features:[],memoryBudgetMB:128});resolveSlow({dispose(){released.push("slow");}});await slow;await fast;assert.ok(pipeline.report().stats.superseded>=1);pipeline.beginFrame();assert.equal(pipeline.report().active.name,"forward");

pipeline.dispose();assert.equal(pipeline.disposed,true);assert.throws(()=>pipeline.beginFrame(),/disposed/);
console.log("v9 adaptive cinematic pipeline: ok");
