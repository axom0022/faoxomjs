import assert from "node:assert/strict";
import { PerspectiveCamera } from "../src/camera/PerspectiveCamera.js";
import { GPUBufferArena, GPUDrivenWorldPipeline, gpuDrivenWorldCullWGSL } from "../src/renderers/GPUDrivenWorldPipeline.js";

globalThis.GPUBufferUsage={MAP_READ:1,COPY_SRC:4,COPY_DST:8,INDEX:16,VERTEX:32,UNIFORM:64,STORAGE:128,INDIRECT:256};
globalThis.GPUMapMode={READ:1};
class Buffer { constructor(options){this.size=options.size;this.options=options;this.destroyed=0;} destroy(){this.destroyed++;} }
function device(){const calls={buffers:[],writes:[],dispatches:[],indirect:[],bundles:0,submits:0};const d={calls,queue:{writeBuffer(buffer,offset,data){calls.writes.push({buffer,offset,bytes:data.byteLength});},submit(){calls.submits++;},async onSubmittedWorkDone(){}},createBuffer(options){const b=new Buffer(options);calls.buffers.push(b);return b;},createShaderModule(options){return options;},createComputePipeline(options){return{options,getBindGroupLayout(){return{};}};},createBindGroup(options){return options;},createCommandEncoder(){return{clearBuffer(){},beginComputePass(){return{setPipeline(){},setBindGroup(){},dispatchWorkgroups(count){calls.dispatches.push(count);},end(){}};},copyBufferToBuffer(){},finish(){return{};}};},createRenderBundleEncoder(){return{setPipeline(){},setVertexBuffer(){},setIndexBuffer(){},drawIndexedIndirect(buffer,offset){calls.indirect.push({buffer,offset});},finish(){calls.bundles++;return{};}};}};return d;}
const d=device(),arena=new GPUBufferArena(d,{vertexStride:12,vertexCapacity:2,indexCapacity:3});
const vertices=new Float32Array([-1,-1,0,1,-1,0,0,1,0]),indices=new Uint32Array([0,1,2]);
const geometry=arena.addGeometry(new Uint8Array(vertices.buffer),indices);assert.equal(geometry,0);assert.equal(arena.vertexCount,3);assert.equal(arena.records[0].baseVertex,0);assert.ok(arena.vertexCapacity>=arena.vertexCount);assert.ok(arena.upload()>0);
const pipeline=new GPUDrivenWorldPipeline(d,{arena,objectCapacity:4});const id=pipeline.createInstance(geometry,{bounds:[0,0,0,2]});assert.equal(id,1);assert.equal(pipeline.scene.alive.BYTES_PER_ELEMENT,4,"GPU visibility flags must use storage-buffer-compatible u32 words");
const camera=new PerspectiveCamera(60,1,.1,100);camera.position.z=5;camera.updateMatrixWorld(false);camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
const encoder=d.createCommandEncoder();pipeline.encodeCull(encoder,camera);assert.deepEqual(d.calls.dispatches,[1]);assert.ok(d.calls.writes.some(write=>write.bytes===112));
const descriptor={colorFormats:["rgba8unorm"],depthStencilFormat:"depth24plus"};const bundleA=pipeline.recordRenderBundle(descriptor,render=>render.setPipeline({}));const bundleB=pipeline.recordRenderBundle(descriptor,render=>render.setPipeline({}));assert.equal(bundleA,bundleB,"render bundles must be reused while layout and capacity are unchanged");assert.equal(d.calls.indirect.length,pipeline.scene.count-1);assert.equal(pipeline.report().limitations.multiDrawIndirect.includes("does not expose"),true);
assert.match(gpuDrivenWorldCullWGSL,/drawIndexedIndirect|DrawIndexedIndirect/);pipeline.dispose();pipeline.dispose();assert.throws(()=>pipeline.encodeCull(encoder,camera),/disposed/);
console.log("GPU-driven world pipeline passed");
