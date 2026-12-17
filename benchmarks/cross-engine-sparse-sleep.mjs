import { performance } from "node:perf_hooks";
import { writeFile } from "node:fs/promises";
import * as CANNON from "cannon-es";
import RAPIER from "@dimforge/rapier3d-compat";
import { PhysicsWorld } from "../src/extras/PhysicsWorld.js";
import { RigidBody } from "../src/extras/RigidBody.js";
import { CollisionShape } from "../src/extras/CollisionShape.js";
import { Vector3 } from "../src/math/index.js";
const BODIES=Number(process.env.BODIES||5000),WARMUP=Number(process.env.WARMUP||120),STEPS=Number(process.env.STEPS||600),ROUNDS=Number(process.env.ROUNDS||5),DT=1/60;
function summary(values){const sorted=[...values].sort((a,b)=>a-b),pick=q=>sorted[Math.min(sorted.length-1,Math.floor((sorted.length-1)*q))];return{samples:values.length,medianMs:pick(.5),p95Ms:pick(.95),p99Ms:pick(.99),meanMs:values.reduce((a,b)=>a+b,0)/values.length};}
const adapters={
 faoxomjs:{create(){const world=new PhysicsWorld({gravity:new Vector3,iterations:8}),shape=new CollisionShape("box"),bodies=[];for(let i=0;i<BODIES;i++)bodies.push(world.addBody(new RigidBody({mass:1,shape,position:new Vector3(i*2,0,0),gravityScale:0})));return{world,bodies};},step(s){s.world.step(DT);},validate(s){return{ok:s.bodies.every((b,i)=>b.sleeping&&b.position.x===i*2&&b.position.y===0&&b.position.z===0),sleeping:s.bodies.filter(b=>b.sleeping).length};}},
 "cannon-es":{create(){const world=new CANNON.World({gravity:new CANNON.Vec3});world.allowSleep=true;const shape=new CANNON.Box(new CANNON.Vec3(.5,.5,.5)),bodies=[];for(let i=0;i<BODIES;i++){const body=new CANNON.Body({mass:1,position:new CANNON.Vec3(i*2,0,0),shape,allowSleep:true,sleepSpeedLimit:.03,sleepTimeLimit:.75});world.addBody(body);bodies.push(body);}return{world,bodies};},step(s){s.world.step(DT);},validate(s){return{ok:s.bodies.every((b,i)=>b.sleepState===CANNON.Body.SLEEPING&&Math.abs(b.position.x-i*2)<1e-6),sleeping:s.bodies.filter(b=>b.sleepState===CANNON.Body.SLEEPING).length};}},
 rapier:{create(){const world=new RAPIER.World({x:0,y:0,z:0}),bodies=[];for(let i=0;i<BODIES;i++){const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(i*2,0,0).setCanSleep(true));world.createCollider(RAPIER.ColliderDesc.cuboid(.5,.5,.5),body);bodies.push(body);}return{world,bodies};},step(s){s.world.timestep=DT;s.world.step();},validate(s){return{ok:s.bodies.every((b,i)=>b.isSleeping()&&Math.abs(b.translation().x-i*2)<1e-6),sleeping:s.bodies.filter(b=>b.isSleeping()).length};},dispose(s){s.world.free();}}
};
await RAPIER.init();const report={format:"faoxom-v10-cross-engine-sparse-sleep-1",bodies:BODIES,warmupSteps:WARMUP,measuredSteps:STEPS,rounds:ROUNDS,engines:{}};
for(const[name,adapter]of Object.entries(adapters)){const samples=[];let validation;for(let round=0;round<ROUNDS;round++){const state=adapter.create();for(let i=0;i<WARMUP;i++)adapter.step(state);for(let i=0;i<STEPS;i++){const start=performance.now();adapter.step(state);samples.push(performance.now()-start);}validation=adapter.validate(state);if(adapter.dispose)adapter.dispose(state);}report.engines[name]={timing:summary(samples),validation};}
const faoxom=report.engines.faoxomjs;report.comparisons={};for(const name of["rapier","cannon-es"]){const other=report.engines[name];report.comparisons[name]={sameQuality:faoxom.validation.ok&&other.validation.ok,medianAdvantagePercent:(other.timing.medianMs-faoxom.timing.medianMs)/other.timing.medianMs*100,p95AdvantagePercent:(other.timing.p95Ms-faoxom.timing.p95Ms)/other.timing.p95Ms*100};}
const output=process.argv[2]||"/home/user/reports/FAOXOM_V10_CROSS_ENGINE_SPARSE_SLEEP.json";await writeFile(output,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
