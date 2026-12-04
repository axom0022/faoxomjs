import assert from "node:assert/strict";
import { PerspectiveCamera } from "../src/camera/PerspectiveCamera.js";
import { GPUDrivenWorldPipeline } from "../src/renderers/GPUDrivenWorldPipeline.js";
import { GPUDrivenVisibilityBuffer, gpuDrivenVisibilityWGSL, gpuDrivenVisibilityShadeWGSL } from "../src/renderers/GPUDrivenVisibilityBuffer.js";

globalThis.GPUBufferUsage={MAP_READ:1,COPY_SRC:4,COPY_DST:8,INDEX:16,VERTEX:32,UNIFORM:64,STORAGE:128,INDIRECT:256};
globalThis.GPUTextureUsage={COPY_SRC:1,COPY_DST:2,TEXTURE_BINDING:4,STORAGE_BINDING:8,RENDER_ATTACHMENT:16};
class Buffer{constructor(options){this.size=options.size;}destroy(){}}
function device(){const calls={render:0,compute:0,bundles:0,submitted:0};const queue={writeBuffer(){},writeTexture(){},submit(){calls.submitted++;},async onSubmittedWorkDone(){}};const pipeline=options=>({options,getBindGroupLayout(){return{};}});return{calls,queue,createBuffer(options){return new Buffer(options);},createTexture(options){return{options,createView(){return{texture:options};},destroy(){}};},createShaderModule(options){return options;},createComputePipeline:pipeline,createRenderPipeline:pipeline,createBindGroup(options){return options;},createRenderBundleEncoder(){return{setPipeline(){},setBindGroup(){},setVertexBuffer(){},setIndexBuffer(){},drawIndexedIndirect(){},finish(){calls.bundles++;return{};}};},createCommandEncoder(){return{clearBuffer(){},beginComputePass(){return{setPipeline(){},setBindGroup(){},dispatchWorkgroups(){calls.compute++;},end(){}};},beginRenderPass(){return{setPipeline(){},setBindGroup(){},executeBundles(){calls.render++;},end(){}};},finish(){return{};}};}};}
const d=device(),world=new GPUDrivenWorldPipeline(d,{vertexStride:12,objectCapacity:4});
const vertices=new Float32Array([-1,-1,0,1,-1,0,0,1,0]);const geometry=world.registerGeometry(new Uint8Array(vertices.buffer),new Uint32Array([0,1,2]),{meshletGroup:7});world.createInstance(geometry,{bounds:[0,0,0,1],material:1});
const visibility=new GPUDrivenVisibilityBuffer(world,{width:32,height:16,materials:[{baseColor:[1,1,1,1]},{baseColor:[0.2,0.4,0.8,1],emissive:[0.1,0,0],roughness:0.5}]});
const camera=new PerspectiveCamera(60,2,.1,100);camera.position.z=5;camera.updateMatrixWorld(false);camera.matrixWorldInverse.copy(camera.matrixWorld).invert();visibility.execute(camera);
assert.equal(d.calls.render,1);assert.equal(d.calls.compute,2);assert.equal(d.calls.bundles,1);assert.equal(visibility.report().ids.meshlet,"g");assert.equal(visibility.bindings().compactVisibility,world.visibleBuffer);assert.match(gpuDrivenVisibilityWGSL,/meshletId/);assert.match(gpuDrivenVisibilityShadeWGSL,/arrayLength/);visibility.resize(64,32);assert.equal(visibility.width,64);visibility.dispose();visibility.dispose();assert.throws(()=>visibility.resize(1,1),/disposed/);world.dispose();
console.log("GPU-driven visibility buffer passed");
