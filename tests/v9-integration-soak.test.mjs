import assert from "node:assert/strict";
import { Object3D } from "../src/core/Object3D.js";
import { Vector3 } from "../src/math/Vector3.js";
import { CRDTDocument } from "../src/extras/CRDTDocument.js";
import { NavmeshCrowd } from "../src/extras/NavmeshCrowd.js";
import { PortalSystem } from "../src/extras/PortalSystem.js";
import { ProceduralFoley } from "../src/audio/ProceduralFoley.js";
import { RuntimePermissionPolicy } from "../src/extras/RuntimePermissionPolicy.js";
import { RuntimeTelemetry } from "../src/extras/RuntimeTelemetry.js";
import { SceneCommandRuntime } from "../src/extras/SceneCommandRuntime.js";
import { StateArchive } from "../src/extras/StateArchive.js";
import { WorkflowRuntime } from "../src/extras/WorkflowRuntime.js";
const telemetry=new RuntimeTelemetry({maxEvents:64,maxSpans:64}),policy=new RuntimePermissionPolicy({defaultEffect:"deny",maxAudit:64});policy.defineRole("system",{allow:["scene.*"]}).assign("soak","system");const scene=new SceneCommandRuntime(new Object3D,{policy,principal:"soak",maxHistory:20});
for(let i=0;i<200;i++){const id=`object-${i}`;scene.execute({op:"create",id,type:"object"},{now:i});scene.execute({op:"transform",id,position:[i%11,i%7,i%5]},{now:i});if(i%2===0)scene.execute({op:"remove",id},{now:i});telemetry.event("scene-step",{i},i);}assert.ok(scene.objects.size>=100);assert.ok(scene.undoStack.length<=20);assert.ok(policy.audit.length<=64);assert.ok(telemetry.events.length<=64);
const a=new CRDTDocument({actor:"a"}),b=new CRDTDocument({actor:"b"});for(let i=0;i<500;i++){(i%2?a:b).increment("ticks",1);(i%3?a:b).set(`entities/${i%25}`,{frame:i});if(i%10===0){a.merge(b.delta(a.version()));b.merge(a.delta(b.version()));}}a.merge(b.delta(a.version()));b.merge(a.delta(b.version()));assert.equal(a.getCounter("ticks"),500);assert.equal(b.getCounter("ticks"),500);
const nav={findPath(start,target){return[start.clone(),target.clone()];}},crowd=new NavmeshCrowd(nav,{capacity:32,fixedStep:1/60,maxSubsteps:2}),handles=[];for(let i=0;i<32;i++){const handle=crowd.addAgent({position:[i%8,0,Math.floor(i/8)],maxSpeed:1+(i%3)*.2,radius:.15});crowd.setTarget(handle,[8-(i%8),0,4-Math.floor(i/8)]);handles.push(handle);}for(let i=0;i<300;i++)crowd.update(1/60);for(const handle of handles){const agent=crowd.getAgent(handle);assert.ok(agent.position.toArray([]).every(Number.isFinite));}
const portals=new PortalSystem;portals.addPortal("a",{normal:[0,0,1],zone:"a"});portals.addPortal("b",{center:[5,0,0],normal:[-1,0,0],zone:"b"});portals.link("a","b");for(let i=0;i<100;i++)assert.ok(portals.traverse("a",new Vector3(0,0,1),new Vector3(0,0,-.1),new Vector3(0,0,-1)));
const foley=new ProceduralFoley({sampleRate:8000,seed:7});for(let i=0;i<50;i++){const clip=foley.generate(i%2?"impact":"footstep",{material:i%3?"wood":"metal",seed:i});assert.ok(clip.samples.every(Number.isFinite));}
const workflow=new WorkflowRuntime({telemetry});workflow.registerHandler("value",value=>value);workflow.registerHandler("sum",(input,{dependencies})=>dependencies.a+dependencies.b);workflow.define([{id:"a",handler:"value",input:2},{id:"b",handler:"value",input:3},{id:"sum",handler:"sum",depends:["a","b"]}]);for(let i=0;i<100;i++)assert.equal((await workflow.execute({}, {now:i})).outputs.sum,5);assert.ok(telemetry.completedSpans.length<=64);
const archive=new StateArchive({maxBytes:2_000_000});for(let i=0;i<20;i++){const bytes=archive.capture({crdt:a.snapshot(),telemetry:telemetry.snapshot(),scene:scene.report()},{created:i});const restored=archive.restore(bytes);assert.equal(restored.sections.crdt.actor,"a");}
const report={scene:scene.report(),crdt:a.report(),crowd:crowd.report(),portals:portals.report(),foley:foley.report(),workflow:workflow.report(),telemetry:telemetry.report(),archive:archive.report(),heap:process.memoryUsage().heapUsed};assert.ok(Object.values(report).every(value=>value!==undefined));console.log(JSON.stringify({passed:true,systems:8,heap:report.heap,operations:{scene:scene.stats.commands,crdt:a.operations.size,crowdSteps:crowd.stats.steps,portalTeleports:portals.stats.teleports,foley:foley.stats.generated,workflowRuns:workflow.stats.runs,archives:archive.stats.captures}}));
