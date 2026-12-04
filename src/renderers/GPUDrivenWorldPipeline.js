import { PersistentGPUScene } from "./PersistentGPUScene.js";

const gpuDrivenWorldCullWGSL = `
struct Uniforms {
    planes: array<vec4<f32>, 6>,
    counts: vec4<u32>,
};
struct DrawIndexedIndirect {
    indexCount: u32,
    instanceCount: u32,
    firstIndex: u32,
    baseVertex: i32,
    firstInstance: u32,
};
struct GeometryRecord {
    indexCount: u32,
    firstIndex: u32,
    baseVertex: i32,
    flags: u32,
};
struct Counter {
    visible: atomic<u32>,
    frustumCulled: atomic<u32>,
    dead: atomic<u32>,
    invalidGeometry: atomic<u32>,
};
@group(0) @binding(0) var<uniform> uniforms: Uniforms;
@group(0) @binding(1) var<storage, read> transforms: array<mat4x4<f32>>;
@group(0) @binding(2) var<storage, read> bounds: array<vec4<f32>>;
struct Metadata { resources: vec4<u32>, state: vec4<u32> };
@group(0) @binding(3) var<storage, read> metadata: array<Metadata>;
@group(0) @binding(4) var<storage, read> alive: array<u32>;
@group(0) @binding(5) var<storage, read> geometry: array<GeometryRecord>;
@group(0) @binding(6) var<storage, read_write> commands: array<DrawIndexedIndirect>;
@group(0) @binding(7) var<storage, read_write> visibleIds: array<u32>;
@group(0) @binding(8) var<storage, read_write> counter: Counter;

fn visibleSphere(center: vec3<f32>, radius: f32) -> bool {
    for (var plane = 0u; plane < 6u; plane++) {
        if (dot(uniforms.planes[plane].xyz, center) + uniforms.planes[plane].w < -radius) { return false; }
    }
    return true;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) invocation: vec3<u32>) {
    let id = invocation.x;
    if (id >= uniforms.counts.x) { return; }
    commands[id].instanceCount = 0u;
    if (alive[id] == 0u) { atomicAdd(&counter.dead, 1u); return; }
    let geometryId = metadata[id].resources.x;
    if (geometryId >= uniforms.counts.y) { atomicAdd(&counter.invalidGeometry, 1u); return; }
    let local = bounds[id];
    let world = transforms[id];
    let center = (world * vec4<f32>(local.xyz, 1.0)).xyz;
    let sx = length(world[0].xyz); let sy = length(world[1].xyz); let sz = length(world[2].xyz);
    let radius = local.w * max(sx, max(sy, sz));
    if (!visibleSphere(center, radius)) { atomicAdd(&counter.frustumCulled, 1u); return; }
    let draw = geometry[geometryId];
    commands[id].indexCount = draw.indexCount;
    commands[id].instanceCount = 1u;
    commands[id].firstIndex = draw.firstIndex;
    commands[id].baseVertex = draw.baseVertex;
    commands[id].firstInstance = id;
    let output = atomicAdd(&counter.visible, 1u);
    visibleIds[output] = id;
}`;

class GPUBufferArena {
    constructor(device, options = {}) {
        this.device = device && device.device ? device.device : device || null;
        this.vertexStride = Math.max(4, options.vertexStride || 32);
        this.vertexCapacity = Math.max(1024, options.vertexCapacity || 65536);
        this.indexCapacity = Math.max(1024, options.indexCapacity || 196608);
        this.vertices = new Uint8Array(this.vertexCapacity * this.vertexStride);
        this.indices = new Uint32Array(this.indexCapacity);
        this.vertexCount = 0; this.indexCount = 0; this.records = [];
        this.vertexBuffer = null; this.indexBuffer = null; this.geometryBuffer = null;
        this.vertexDirty = null; this.indexDirty = null; this.geometryDirty = false;
        this.stats = { geometries: 0, uploads: 0, uploadedBytes: 0, resizes: 0 };
    }
    usage(kind) {
        const usage = typeof GPUBufferUsage !== "undefined" ? GPUBufferUsage : {};
        return kind === "vertex" ? (usage.VERTEX || 32) | (usage.COPY_DST || 8) | (usage.STORAGE || 128) : kind === "index" ? (usage.INDEX || 16) | (usage.COPY_DST || 8) | (usage.STORAGE || 128) : (usage.STORAGE || 128) | (usage.COPY_DST || 8);
    }
    grow(vertexCount, indexCount) {
        let resized = false;
        if (vertexCount > this.vertexCapacity) { let capacity=this.vertexCapacity; while(capacity<vertexCount)capacity*=2; const next=new Uint8Array(capacity*this.vertexStride); next.set(this.vertices); this.vertices=next; this.vertexCapacity=capacity; resized=true; }
        if (indexCount > this.indexCapacity) { let capacity=this.indexCapacity; while(capacity<indexCount)capacity*=2; const next=new Uint32Array(capacity); next.set(this.indices); this.indices=next; this.indexCapacity=capacity; resized=true; }
        if (resized) { this.destroyBuffers(); this.vertexDirty={start:0,end:this.vertexCount}; this.indexDirty={start:0,end:this.indexCount}; this.geometryDirty=true; this.stats.resizes++; }
    }
    addGeometry(vertexBytes, indices, options = {}) {
        const bytes = vertexBytes instanceof Uint8Array ? vertexBytes : new Uint8Array(vertexBytes.buffer || vertexBytes, vertexBytes.byteOffset || 0, vertexBytes.byteLength);
        if (bytes.byteLength % this.vertexStride) throw new Error("GPUBufferArena vertex data must align to vertexStride");
        const vertexCount=bytes.byteLength/this.vertexStride, indexData=indices instanceof Uint32Array?indices:Uint32Array.from(indices);
        const firstVertex=this.vertexCount, firstIndex=this.indexCount;
        this.grow(firstVertex+vertexCount,firstIndex+indexData.length);
        this.vertices.set(bytes,firstVertex*this.vertexStride); this.indices.set(indexData,firstIndex);
        this.vertexCount+=vertexCount; this.indexCount+=indexData.length;
        this.vertexDirty={start:this.vertexDirty?Math.min(this.vertexDirty.start,firstVertex):firstVertex,end:this.vertexCount};
        this.indexDirty={start:this.indexDirty?Math.min(this.indexDirty.start,firstIndex):firstIndex,end:this.indexCount};
        const id=this.records.length; this.records.push({id,indexCount:indexData.length,firstIndex,baseVertex:firstVertex,flags:options.flags||0}); this.geometryDirty=true; this.stats.geometries=this.records.length; return id;
    }
    ensureBuffers() {
        if (!this.device) return;
        if (!this.vertexBuffer) this.vertexBuffer=this.device.createBuffer({size:Math.max(4,this.vertices.byteLength),usage:this.usage("vertex")});
        if (!this.indexBuffer) this.indexBuffer=this.device.createBuffer({size:Math.max(4,this.indices.byteLength),usage:this.usage("index")});
        if (!this.geometryBuffer) this.geometryBuffer=this.device.createBuffer({size:Math.max(16,this.records.length*16),usage:this.usage("geometry")});
    }
    upload() {
        if (!this.device || !this.device.queue) return 0; this.ensureBuffers(); let bytes=0;
        if(this.vertexDirty){const start=this.vertexDirty.start*this.vertexStride,end=this.vertexDirty.end*this.vertexStride,view=this.vertices.subarray(start,end);this.device.queue.writeBuffer(this.vertexBuffer,start,view);bytes+=view.byteLength;this.vertexDirty=null;}
        if(this.indexDirty){const start=this.indexDirty.start,end=this.indexDirty.end,view=this.indices.subarray(start,end);this.device.queue.writeBuffer(this.indexBuffer,start*4,view);bytes+=view.byteLength;this.indexDirty=null;}
        if(this.geometryDirty){if(this.geometryBuffer&&this.geometryBuffer.size<this.records.length*16){this.geometryBuffer.destroy();this.geometryBuffer=null;this.ensureBuffers();}const data=new ArrayBuffer(this.records.length*16),u=new Uint32Array(data),i=new Int32Array(data);for(let n=0;n<this.records.length;n++){const r=this.records[n],o=n*4;u[o]=r.indexCount;u[o+1]=r.firstIndex;i[o+2]=r.baseVertex;u[o+3]=r.flags;}if(data.byteLength)this.device.queue.writeBuffer(this.geometryBuffer,0,data);bytes+=data.byteLength;this.geometryDirty=false;}
        this.stats.uploads++;this.stats.uploadedBytes+=bytes;return bytes;
    }
    destroyBuffers(){for(const name of ["vertexBuffer","indexBuffer","geometryBuffer"]){if(this[name]&&this[name].destroy)this[name].destroy();this[name]=null;}}
    report(){return{vertexStride:this.vertexStride,vertexCount:this.vertexCount,indexCount:this.indexCount,vertexCapacity:this.vertexCapacity,indexCapacity:this.indexCapacity,stats:{...this.stats}};}
    dispose(){this.destroyBuffers();return this;}
}

class GPUDrivenWorldPipeline {
    constructor(deviceOrRenderer, options = {}) {
        this.renderer=deviceOrRenderer&&deviceOrRenderer.device?deviceOrRenderer:null;this.device=this.renderer?this.renderer.device:deviceOrRenderer;
        if(!this.device)throw new Error("GPUDrivenWorldPipeline requires a WebGPU device or renderer");
        this.scene=options.scene||new PersistentGPUScene(this.device,{capacity:options.objectCapacity||1024});this.ownsScene=!options.scene;
        this.arena=options.arena||new GPUBufferArena(this.device,options);this.ownsArena=!options.arena;
        this.capacity=0;this.uniformBuffer=null;this.commandBuffer=null;this.visibleBuffer=null;this.counterBuffer=null;this.counterReadback=null;this.pipeline=null;this.bindGroup=null;this.bundle=null;this.bundleSignature="";this.disposed=false;
        this.uniformData=new ArrayBuffer(112);this.uniformFloats=new Float32Array(this.uniformData);this.uniformUints=new Uint32Array(this.uniformData);
        this.stats={frames:0,cullDispatches:0,bundleBuilds:0,bundleExecutions:0,visible:0,frustumCulled:0,dead:0,invalidGeometry:0,uploadedBytes:0};
    }
    registerGeometry(vertices,indices,options){this.assertAlive();const id=this.arena.addGeometry(vertices,indices,options);this.bindGroup=null;this.bundle=null;return id;}
    createInstance(geometry,values={}){this.assertAlive();if(!this.arena.records[geometry])throw new Error("GPUDrivenWorldPipeline unknown geometry "+geometry);return this.scene.create({...values,geometry});}
    assertAlive(){if(this.disposed)throw new Error("GPUDrivenWorldPipeline has been disposed");}
    destroy(name){if(this[name]&&this[name].destroy)this[name].destroy();this[name]=null;}
    ensureCapacity(capacity){this.assertAlive();capacity=Math.max(1,capacity);if(capacity<=this.capacity)return this;let next=Math.max(16,this.capacity||16);while(next<capacity)next*=2;for(const name of ["commandBuffer","visibleBuffer","counterBuffer","counterReadback"])this.destroy(name);const U=typeof GPUBufferUsage!=="undefined"?GPUBufferUsage:{};this.commandBuffer=this.device.createBuffer({size:next*20,usage:(U.INDIRECT||256)|(U.STORAGE||128)|(U.COPY_DST||8)});this.visibleBuffer=this.device.createBuffer({size:next*4,usage:(U.STORAGE||128)|(U.COPY_SRC||4)});this.counterBuffer=this.device.createBuffer({size:16,usage:(U.STORAGE||128)|(U.COPY_SRC||4)|(U.COPY_DST||8)});this.counterReadback=this.device.createBuffer({size:16,usage:(U.MAP_READ||1)|(U.COPY_DST||8)});if(!this.uniformBuffer)this.uniformBuffer=this.device.createBuffer({size:112,usage:(U.UNIFORM||64)|(U.COPY_DST||8)});this.capacity=next;this.bindGroup=null;this.bundle=null;return this;}
    ensurePipeline(){if(this.pipeline)return;this.pipeline=this.device.createComputePipeline({layout:"auto",compute:{module:this.device.createShaderModule({code:gpuDrivenWorldCullWGSL}),entryPoint:"main"}});}
    planes(camera){const e=(camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)).elements,p=[e[3]+e[0],e[7]+e[4],e[11]+e[8],e[15]+e[12],e[3]-e[0],e[7]-e[4],e[11]-e[8],e[15]-e[12],e[3]+e[1],e[7]+e[5],e[11]+e[9],e[15]+e[13],e[3]-e[1],e[7]-e[5],e[11]-e[9],e[15]-e[13],e[2],e[6],e[10],e[14],e[3]-e[2],e[7]-e[6],e[11]-e[10],e[15]-e[14]];for(let n=0;n<6;n++){const o=n*4,l=Math.hypot(p[o],p[o+1],p[o+2])||1;for(let c=0;c<4;c++)this.uniformFloats[o+c]=p[o+c]/l;}this.uniformUints[24]=this.scene.count;this.uniformUints[25]=this.arena.records.length;this.uniformUints[26]=this.capacity;this.uniformUints[27]=0;return this.uniformData;}
    ensureBindGroup(){this.ensurePipeline();this.ensureCapacity(this.scene.capacity);this.arena.upload();this.scene.upload();if(this.bindGroup)return;const alive=this.scene.gpubuffers.alive;if(alive&&alive.size%4!==0)throw new Error("PersistentGPUScene alive buffer must be 4-byte aligned");this.bindGroup=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.scene.gpubuffers.transforms}},{binding:2,resource:{buffer:this.scene.gpubuffers.bounds}},{binding:3,resource:{buffer:this.scene.gpubuffers.metadata}},{binding:4,resource:{buffer:this.scene.gpubuffers.alive}},{binding:5,resource:{buffer:this.arena.geometryBuffer}},{binding:6,resource:{buffer:this.commandBuffer}},{binding:7,resource:{buffer:this.visibleBuffer}},{binding:8,resource:{buffer:this.counterBuffer}}]});}
    encodeCull(encoder,camera){this.assertAlive();this.ensureBindGroup();this.device.queue.writeBuffer(this.uniformBuffer,0,this.planes(camera));encoder.clearBuffer(this.counterBuffer);const pass=encoder.beginComputePass({label:"GPU-driven world culling"});pass.setPipeline(this.pipeline);pass.setBindGroup(0,this.bindGroup);pass.dispatchWorkgroups(Math.ceil(this.scene.count/64));pass.end();this.stats.cullDispatches++;return this;}
    recordRenderBundle(descriptor,configure){this.assertAlive();this.ensureCapacity(this.scene.capacity);const signature=JSON.stringify(descriptor)+"|"+this.capacity+"|"+this.arena.records.length;if(this.bundle&&signature===this.bundleSignature)return this.bundle;const encoder=this.device.createRenderBundleEncoder(descriptor);encoder.setVertexBuffer(0,this.arena.vertexBuffer);encoder.setIndexBuffer(this.arena.indexBuffer,"uint32");if(configure)configure(encoder,this);for(let id=1;id<this.scene.count;id++)encoder.drawIndexedIndirect(this.commandBuffer,id*20);this.bundle=encoder.finish({label:"GPU-driven world render bundle"});this.bundleSignature=signature;this.stats.bundleBuilds++;return this.bundle;}
    executeBundle(pass,descriptor,configure){pass.executeBundles([this.recordRenderBundle(descriptor,configure)]);this.stats.bundleExecutions++;return this;}
    execute(camera,encodeRender){this.assertAlive();const encoder=this.device.createCommandEncoder({label:"GPU-driven world frame"});this.encodeCull(encoder,camera);if(encodeRender)encodeRender(encoder,this);this.device.queue.submit([encoder.finish()]);this.stats.frames++;return this;}
    async readStats(){this.assertAlive();const encoder=this.device.createCommandEncoder();encoder.copyBufferToBuffer(this.counterBuffer,0,this.counterReadback,0,16);this.device.queue.submit([encoder.finish()]);await this.device.queue.onSubmittedWorkDone();await this.counterReadback.mapAsync(GPUMapMode.READ);const data=new Uint32Array(this.counterReadback.getMappedRange()).slice();this.counterReadback.unmap();this.stats.visible=data[0];this.stats.frustumCulled=data[1];this.stats.dead=data[2];this.stats.invalidGeometry=data[3];return{...this.stats};}
    report(){return{capacity:this.capacity,scene:this.scene.report(),arena:this.arena.report(),stats:{...this.stats},limitations:{multiDrawIndirect:"WebGPU does not expose portable multi-draw indirect; a cached render bundle records one indirect command per object without a per-frame JavaScript mesh loop."}};}
    dispose(){if(this.disposed)return this;this.disposed=true;for(const name of ["uniformBuffer","commandBuffer","visibleBuffer","counterBuffer","counterReadback"])this.destroy(name);if(this.ownsScene)this.scene.dispose();if(this.ownsArena)this.arena.dispose();this.pipeline=this.bindGroup=this.bundle=null;return this;}
}

export { GPUBufferArena, GPUDrivenWorldPipeline, gpuDrivenWorldCullWGSL };
