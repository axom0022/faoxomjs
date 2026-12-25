const gpuAnimationSkinningWGSL = `
struct Uniforms { counts: vec4<u32> };
struct SkinVertex {
    position: vec4<f32>,
    normal: vec4<f32>,
    joints: vec4<u32>,
    weights: vec4<f32>,
    morph: vec4<f32>,
};
struct AnimationInstance {
    palettes: vec4<u32>,
    params: vec4<f32>,
};
@group(0) @binding(0) var<uniform> uniforms: Uniforms;
@group(0) @binding(1) var<storage, read> vertices: array<SkinVertex>;
@group(0) @binding(2) var<storage, read> bones: array<mat4x4<f32>>;
@group(0) @binding(3) var<storage, read> instances: array<AnimationInstance>;
@group(0) @binding(4) var<storage, read_write> currentPositions: array<vec4<f32>>;
@group(0) @binding(5) var<storage, read_write> previousPositions: array<vec4<f32>>;
@group(0) @binding(6) var<storage, read_write> currentNormals: array<vec4<f32>>;

fn blendedBone(paletteA: u32, paletteB: u32, joint: u32, blend: f32) -> mat4x4<f32> {
    let indexA = min(paletteA, uniforms.counts.w - 1u) * uniforms.counts.z + min(joint, uniforms.counts.z - 1u);
    let indexB = min(paletteB, uniforms.counts.w - 1u) * uniforms.counts.z + min(joint, uniforms.counts.z - 1u);
    let a = bones[indexA]; let b = bones[indexB];
    return mat4x4<f32>(mix(a[0], b[0], blend), mix(a[1], b[1], blend), mix(a[2], b[2], blend), mix(a[3], b[3], blend));
}

fn skinPosition(vertex: SkinVertex, paletteA: u32, paletteB: u32, blend: f32, morphWeight: f32) -> vec4<f32> {
    let position = vec4<f32>(vertex.position.xyz + vertex.morph.xyz * morphWeight, 1.0);
    var result = vec4<f32>(0.0); var total = 0.0;
    for (var influence = 0u; influence < 4u; influence++) {
        let weight = vertex.weights[influence];
        if (weight > 0.0) { result += (blendedBone(paletteA, paletteB, vertex.joints[influence], blend) * position) * weight; total += weight; }
    }
    return select(position, result / max(total, 0.000001), total > 0.0);
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) invocation: vec3<u32>) {
    let total = uniforms.counts.x * uniforms.counts.y;
    if (invocation.x >= total || uniforms.counts.z == 0u || uniforms.counts.w == 0u) { return; }
    let instanceId = invocation.x / uniforms.counts.x;
    let vertexId = invocation.x - instanceId * uniforms.counts.x;
    let vertex = vertices[vertexId]; let instance = instances[instanceId];
    currentPositions[invocation.x] = skinPosition(vertex, instance.palettes.x, instance.palettes.y, clamp(instance.params.x, 0.0, 1.0), instance.params.z);
    previousPositions[invocation.x] = skinPosition(vertex, instance.palettes.z, instance.palettes.w, clamp(instance.params.y, 0.0, 1.0), instance.params.w);
    var normal = vec3<f32>(0.0); var totalWeight = 0.0;
    for (var influence = 0u; influence < 4u; influence++) {
        let weight = vertex.weights[influence];
        if (weight > 0.0) { normal += (blendedBone(instance.palettes.x, instance.palettes.y, vertex.joints[influence], clamp(instance.params.x, 0.0, 1.0)) * vec4<f32>(vertex.normal.xyz, 0.0)).xyz * weight; totalWeight += weight; }
    }
    currentNormals[invocation.x] = vec4<f32>(normalize(select(vertex.normal.xyz, normal / max(totalWeight, 0.000001), totalWeight > 0.0)), 0.0);
}`;

class GPUAnimationPipeline {
    constructor(deviceOrRenderer, options = {}) {
        this.device = deviceOrRenderer && deviceOrRenderer.device ? deviceOrRenderer.device : deviceOrRenderer;
        if (!this.device) throw new Error("GPUAnimationPipeline requires a WebGPU device or renderer");
        this.maxInstances = Math.max(1, options.maxInstances || 1024);
        this.vertexCount = 0; this.jointCount = 0; this.paletteCount = 0; this.instanceCount = 0;
        this.vertexBuffer = null; this.boneBuffer = null; this.instanceBuffer = null; this.currentPositionBuffer = null; this.previousPositionBuffer = null; this.normalBuffer = null; this.uniformBuffer = null; this.readbackBuffer = null;
        this.pipeline = null; this.bindGroup = null; this.instanceData = new ArrayBuffer(this.maxInstances * 32); this.instanceUints = new Uint32Array(this.instanceData); this.instanceFloats = new Float32Array(this.instanceData); this.instances = []; this.disposed = false;
        this.stats = { frames: 0, dispatches: 0, vertices: 0, instances: 0, palettes: 0, poseShares: 0, uploads: 0, uploadedBytes: 0 };
    }
    assertAlive() { if (this.disposed) throw new Error("GPUAnimationPipeline has been disposed"); }
    usage(...names) { const B = typeof GPUBufferUsage !== "undefined" ? GPUBufferUsage : {}; return names.reduce((value, name) => value | (B[name] || ({ STORAGE:128, COPY_DST:8, COPY_SRC:4, UNIFORM:64, MAP_READ:1 }[name] || 0)), 0); }
    replaceBuffer(name, options) { if (this[name] && this[name].destroy) this[name].destroy(); this[name] = this.device.createBuffer(options); this.bindGroup = null; return this[name]; }
    setMesh(attributes) {
        this.assertAlive(); const positions = attributes.positions || attributes.position; if (!positions || positions.length % 3) throw new Error("GPUAnimationPipeline requires xyz positions");
        const count = positions.length / 3, normals = attributes.normals || attributes.normal, joints = attributes.joints, weights = attributes.weights, morph = attributes.morph || attributes.morphPositions;
        if (!joints || joints.length < count * 4 || !weights || weights.length < count * 4) throw new Error("GPUAnimationPipeline requires four joints and weights per vertex");
        const data = new ArrayBuffer(count * 80), floats = new Float32Array(data), uints = new Uint32Array(data);
        for (let vertex = 0; vertex < count; vertex++) { const base = vertex * 20; floats[base] = positions[vertex*3]; floats[base+1] = positions[vertex*3+1]; floats[base+2] = positions[vertex*3+2]; floats[base+3] = 1; floats[base+4] = normals ? normals[vertex*3] : 0; floats[base+5] = normals ? normals[vertex*3+1] : 0; floats[base+6] = normals ? normals[vertex*3+2] : 1; for(let i=0;i<4;i++)uints[base+8+i]=joints[vertex*4+i]>>>0; let total=0;for(let i=0;i<4;i++)total+=Math.max(0,weights[vertex*4+i]);total=total||1;for(let i=0;i<4;i++)floats[base+12+i]=Math.max(0,weights[vertex*4+i])/total;floats[base+16]=morph?morph[vertex*3]:0;floats[base+17]=morph?morph[vertex*3+1]:0;floats[base+18]=morph?morph[vertex*3+2]:0; }
        this.vertexCount=count;this.replaceBuffer("vertexBuffer",{size:Math.max(80,data.byteLength),usage:this.usage("STORAGE","COPY_DST")});this.device.queue.writeBuffer(this.vertexBuffer,0,data);this.stats.vertices=count;this.stats.uploads++;this.stats.uploadedBytes+=data.byteLength;this.ensureOutputBuffers();return this;
    }
    setPalettes(palettes) {
        this.assertAlive(); if (!Array.isArray(palettes)||!palettes.length) throw new Error("GPUAnimationPipeline requires at least one palette");
        const first=palettes[0].matrices||palettes[0],jointCount=Math.floor(first.length/16);if(!jointCount)throw new Error("GPUAnimationPipeline palettes require 4x4 matrices");const data=new Float32Array(palettes.length*jointCount*16);
        for(let palette=0;palette<palettes.length;palette++){const source=palettes[palette].matrices||palettes[palette];if(source.length!==jointCount*16)throw new Error("GPUAnimationPipeline palette joint counts must match");data.set(source,palette*jointCount*16);}
        this.jointCount=jointCount;this.paletteCount=palettes.length;this.replaceBuffer("boneBuffer",{size:data.byteLength,usage:this.usage("STORAGE","COPY_DST")});this.device.queue.writeBuffer(this.boneBuffer,0,data);this.stats.palettes=this.paletteCount;this.stats.uploads++;this.stats.uploadedBytes+=data.byteLength;return this;
    }
    addInstance(values={}) { this.assertAlive(); if(this.instanceCount>=this.maxInstances)throw new Error("GPUAnimationPipeline instance capacity exceeded");const id=this.instanceCount++;this.instances.push({});this.updateInstance(id,values,true,false);this.stats.instances=this.instanceCount;return id; }
    addInstances(values) { this.assertAlive();const count=typeof values==="number"?Math.max(0,values|0):values.length;if(this.instanceCount+count>this.maxInstances)throw new Error("GPUAnimationPipeline instance capacity exceeded");const first=this.instanceCount;for(let index=0;index<count;index++){const id=this.instanceCount++;this.instances.push({});this.updateInstance(id,typeof values==="number"?null:values[index]||null,true,true);}this.stats.instances=this.instanceCount;this.uploadInstances();return{first,count}; }
    updateInstance(id, values={}, initialize=false, deferUpload=false) {
        values=values||{};this.assertAlive();if(id<0||id>=this.instanceCount)throw new Error("GPUAnimationPipeline invalid instance "+id);const old=this.instances[id]||{},currentA=values.paletteA??old.paletteA??0,currentB=values.paletteB??old.paletteB??currentA,blend=values.blend??old.blend??0,morphWeight=values.morphWeight??old.morphWeight??0;
        const next={paletteA:currentA,paletteB:currentB,blend,morphWeight,previousPaletteA:values.previousPaletteA??(initialize?currentA:old.paletteA??currentA),previousPaletteB:values.previousPaletteB??(initialize?currentB:old.paletteB??currentB),previousBlend:values.previousBlend??(initialize?blend:old.blend??blend),previousMorphWeight:values.previousMorphWeight??(initialize?morphWeight:old.morphWeight??morphWeight)};this.instances[id]=next;const o=id*8;this.instanceUints[o]=next.paletteA;this.instanceUints[o+1]=next.paletteB;this.instanceUints[o+2]=next.previousPaletteA;this.instanceUints[o+3]=next.previousPaletteB;this.instanceFloats[o+4]=next.blend;this.instanceFloats[o+5]=next.previousBlend;this.instanceFloats[o+6]=next.morphWeight;this.instanceFloats[o+7]=next.previousMorphWeight;if(!deferUpload)this.uploadInstances();return this;
    }
    uploadInstances(){if(!this.instanceBuffer)this.replaceBuffer("instanceBuffer",{size:this.maxInstances*32,usage:this.usage("STORAGE","COPY_DST")});const view=new Uint8Array(this.instanceData,0,this.instanceCount*32);if(view.byteLength)this.device.queue.writeBuffer(this.instanceBuffer,0,view);this.stats.uploads++;this.stats.uploadedBytes+=view.byteLength;const unique=new Set;for(let index=0;index<this.instanceCount;index++){const value=this.instances[index];unique.add(value.paletteA);unique.add(value.paletteB);}this.stats.poseShares=Math.max(0,this.instanceCount*2-unique.size);return this;}
    ensureOutputBuffers(){if(!this.vertexCount)return;const size=Math.max(16,this.vertexCount*this.maxInstances*16);for(const name of ["currentPositionBuffer","previousPositionBuffer","normalBuffer"])if(!this[name]||this[name].size<size)this.replaceBuffer(name,{size,usage:this.usage("STORAGE","COPY_SRC")});if(!this.uniformBuffer)this.replaceBuffer("uniformBuffer",{size:16,usage:this.usage("UNIFORM","COPY_DST")});}
    ensurePipeline(){this.assertAlive();if(!this.vertexBuffer||!this.boneBuffer||!this.instanceBuffer||!this.instanceCount)throw new Error("GPUAnimationPipeline requires mesh, palettes, and instances");this.ensureOutputBuffers();if(!this.pipeline)this.pipeline=this.device.createComputePipeline({layout:"auto",compute:{module:this.device.createShaderModule({code:gpuAnimationSkinningWGSL}),entryPoint:"main"}});if(!this.bindGroup)this.bindGroup=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.vertexBuffer}},{binding:2,resource:{buffer:this.boneBuffer}},{binding:3,resource:{buffer:this.instanceBuffer}},{binding:4,resource:{buffer:this.currentPositionBuffer}},{binding:5,resource:{buffer:this.previousPositionBuffer}},{binding:6,resource:{buffer:this.normalBuffer}}]});}
    encode(encoder){this.ensurePipeline();this.device.queue.writeBuffer(this.uniformBuffer,0,new Uint32Array([this.vertexCount,this.instanceCount,this.jointCount,this.paletteCount]));const pass=encoder.beginComputePass({label:"GPU animation skinning"});pass.setPipeline(this.pipeline);pass.setBindGroup(0,this.bindGroup);pass.dispatchWorkgroups(Math.ceil(this.vertexCount*this.instanceCount/64));pass.end();this.stats.dispatches++;return this;}
    execute(){this.assertAlive();const encoder=this.device.createCommandEncoder({label:"GPU animation frame"});this.encode(encoder);this.device.queue.submit([encoder.finish()]);this.stats.frames++;return this;}
    async readPositions(instance=0,previous=false){this.assertAlive();if(instance<0||instance>=this.instanceCount)throw new Error("GPUAnimationPipeline invalid instance "+instance);const size=this.vertexCount*16;if(!this.readbackBuffer||this.readbackBuffer.size<size)this.replaceBuffer("readbackBuffer",{size,usage:this.usage("MAP_READ","COPY_DST")});const encoder=this.device.createCommandEncoder();encoder.copyBufferToBuffer(previous?this.previousPositionBuffer:this.currentPositionBuffer,instance*size,this.readbackBuffer,0,size);this.device.queue.submit([encoder.finish()]);await this.device.queue.onSubmittedWorkDone();await this.readbackBuffer.mapAsync(GPUMapMode.READ);const result=new Float32Array(this.readbackBuffer.getMappedRange()).slice();this.readbackBuffer.unmap();return result;}
    bindings(){return{currentPositions:this.currentPositionBuffer,previousPositions:this.previousPositionBuffer,normals:this.normalBuffer,vertexCount:this.vertexCount,instanceCount:this.instanceCount};}
    report(){return{vertexCount:this.vertexCount,jointCount:this.jointCount,paletteCount:this.paletteCount,instanceCount:this.instanceCount,stats:{...this.stats},limitations:{palettes:"Input palettes contain final skin matrices. Skeleton hierarchy and animation-graph evaluation remain separate systems."}};}
    dispose(){if(this.disposed)return this;this.disposed=true;for(const name of ["vertexBuffer","boneBuffer","instanceBuffer","currentPositionBuffer","previousPositionBuffer","normalBuffer","uniformBuffer","readbackBuffer"])if(this[name]&&this[name].destroy)this[name].destroy();this.pipeline=this.bindGroup=null;return this;}
}

export { GPUAnimationPipeline, gpuAnimationSkinningWGSL };
