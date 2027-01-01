import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { PagedAttributeStore } from "../src/modeling/index.js";

const ELEMENTS = 1_000_000, PAGE_SIZE = 16_384, started = performance.now();
const store = new PagedAttributeStore(ELEMENTS, { pageSize:PAGE_SIZE, maximumBytes:128*1024*1024, maximumHistory:8, maximumTraceEvents:64 });
store.define("position",{type:"float32",itemSize:3}).define("weight",{type:"float32"}).define("selected",{type:"uint8"});
store.transaction("bootstrap", transaction => {
    transaction.editRange("position",0,ELEMENTS,(value,index)=>[index%1000,Math.floor(index/1000),0]);
    transaction.editRange("weight",0,ELEMENTS,(value,index)=>[index/ELEMENTS]);
});
store.checkpoint();
const baselineFingerprint=store.fingerprint(), probe=[0,123456,999999].map(index=>store.layer("position").read(index));
const editStarted=performance.now();
store.transaction("million-element-transform", transaction => {
    transaction.editRange("position",0,ELEMENTS,value=>[value[0]+2,value[1]-3,value[2]+1]);
    transaction.editRange("selected",0,ELEMENTS,(value,index)=>[index%7===0?1:0]);
});
const editMs=performance.now()-editStarted, editedFingerprint=store.fingerprint();
assert.notEqual(editedFingerprint,baselineFingerprint); assert.deepEqual(store.layer("position").read(123456),[458,120,1]); assert.equal(store.layer("selected").read(999998),0);
const undoStarted=performance.now();assert.equal(store.undo(),true);const undoMs=performance.now()-undoStarted;
assert.equal(store.fingerprint(),baselineFingerprint);for(let index=0;index<probe.length;index++)assert.deepEqual(store.layer("position").read([0,123456,999999][index]),probe[index]);assert.equal(store.layer("selected").read(0),0);
const redoStarted=performance.now();assert.equal(store.redo(),true);const redoMs=performance.now()-redoStarted;assert.equal(store.fingerprint(),editedFingerprint);

// Exercise bounded history, trace eviction, rollback, and deterministic page interchange.
for(let cycle=0;cycle<32;cycle++)store.transaction(`localized-${cycle}`,transaction=>transaction.editRange("weight",cycle*PAGE_SIZE,PAGE_SIZE,value=>[Math.min(1,value[0]+.001)]));
assert.equal(store.history.length,8);assert.ok(store.stats.historyEvictions>=24);assert.ok(store.trace.length<=64);assert.ok(store.droppedTraceEvents>0);
const beforeRollback=store.fingerprint();assert.throws(()=>store.transaction("invalid",transaction=>transaction.set("weight",5,NaN)),/non-finite/);assert.equal(store.fingerprint(),beforeRollback);assert.ok(store.stats.rollbacks>=1);
const pageRecord=store.serializePage("position",0), mirror=new PagedAttributeStore(ELEMENTS,{pageSize:PAGE_SIZE}).define("position",{type:"float32",itemSize:3});mirror.restorePage(pageRecord);assert.deepEqual(mirror.layer("position").read(0),store.layer("position").read(0));assert.deepEqual(mirror.serializePage("position",0),pageRecord);
const constrained=new PagedAttributeStore(100_000,{pageSize:4096,maximumBytes:32*1024,maximumHistory:2}).define("value",{type:"float32"});assert.throws(()=>constrained.transaction("over-budget",transaction=>transaction.editRange("value",0,100_000,()=>[1])),/memory budget exceeded/);assert.equal(constrained.allocatedBytes(),0);assert.equal(constrained.history.length,0);

const report=store.report(),elapsedMs=performance.now()-started;
assert.ok(editMs<5000,`million-element edit exceeded local gate: ${editMs.toFixed(1)}ms`);assert.ok(undoMs<1000,`million-element undo exceeded local gate: ${undoMs.toFixed(1)}ms`);assert.ok(redoMs<1000,`million-element redo exceeded local gate: ${redoMs.toFixed(1)}ms`);assert.ok(elapsedMs<15000,`M2 scale endurance exceeded local gate: ${elapsedMs.toFixed(1)}ms`);assert.ok(report.allocatedBytes+report.historyBytes<=report.maximumBytes);assert.ok(report.allocatedBytes<24*1024*1024);
console.log(JSON.stringify({format:"faoxom-m2-scale-endurance-1",elements:ELEMENTS,pageSize:PAGE_SIZE,layers:store.layers.size,pages:[...store.layers.values()].reduce((sum,layer)=>sum+layer.pages.size,0),editMs:+editMs.toFixed(2),undoMs:+undoMs.toFixed(2),redoMs:+redoMs.toFixed(2),elapsedMs:+elapsedMs.toFixed(2),allocatedBytes:report.allocatedBytes,historyBytes:report.historyBytes,historyEvictions:report.stats.historyEvictions,trace:report.trace,fingerprint:report.fingerprint,budgetRollback:true,pageInterchange:true,correctness:true},null,2));
