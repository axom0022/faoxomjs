import assert from "node:assert/strict";
import { Object3D } from "../src/core/Object3D.js";
import { SceneCommandRuntime } from "../src/extras/SceneCommandRuntime.js";
const root=new Object3D, runtime=new SceneCommandRuntime(root,{maxHistory:10});
runtime.registerFactory("node",()=>new Object3D);
const result=runtime.execute([
 {op:"create",id:"parent",type:"node",properties:{name:"Parent"}},
 {op:"create",id:"child",type:"node",parent:"parent",transform:{position:[1,2,3],scale:[2,2,2]},properties:{visible:false}},
 {op:"set",id:"child",property:"renderOrder",value:7}
]);
assert.equal(result.commands,3); assert.equal(runtime.get("parent").name,"Parent"); assert.deepEqual(runtime.get("child").position.toArray([]),[1,2,3]); assert.deepEqual(runtime.get("child").scale.toArray([]),[2,2,2]); assert.equal(runtime.get("child").visible,false); assert.equal(runtime.get("child").parent,runtime.get("parent"));
runtime.execute({op:"reparent",id:"child",parent:"root"}); assert.equal(runtime.get("child").parent,root); assert.equal(runtime.undo(),true); assert.equal(runtime.get("child").parent,runtime.get("parent")); assert.equal(runtime.redo(),true); assert.equal(runtime.get("child").parent,root);
runtime.execute({op:"transform",id:"child",position:[4,5,6]}); assert.deepEqual(runtime.get("child").position.toArray([]),[4,5,6]); runtime.undo(); assert.deepEqual(runtime.get("child").position.toArray([]),[1,2,3]); runtime.redo();
runtime.execute({op:"remove",id:"child"}); assert.equal(runtime.get("child"),null); runtime.undo(); assert.ok(runtime.get("child")); runtime.redo(); assert.equal(runtime.get("child"),null);
runtime.executeResponse({output:{commands:[{op:"create",id:"ai",type:"object",properties:{name:"Generated"}}]}}); assert.equal(runtime.get("ai").name,"Generated");
runtime.registerFactory("bad",()=>null); const auditBefore=runtime.audit.length; assert.throws(()=>runtime.execute([{op:"create",id:"temporary",type:"object"},{op:"create",id:"failure",type:"bad"}]),/incompatible/); assert.equal(runtime.get("temporary"),null); assert.equal(runtime.audit.length,auditBefore);
assert.throws(()=>runtime.execute({op:"set",id:"ai",property:"__proto__",value:{}}),/not allowed/); assert.throws(()=>runtime.execute({op:"create",id:"ai",type:"object"}),/duplicate/); assert.throws(()=>runtime.execute({op:"remove",id:"root"}),/protected/);
assert.deepEqual(runtime.schema().operations,["create","remove","transform","set","reparent"]); assert.ok(runtime.report().stats.failures===1);
console.log("Scene command runtime passed");
