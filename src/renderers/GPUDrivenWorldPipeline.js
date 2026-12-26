import { PersistentGPUScene } from "./PersistentGPUScene.js";
import { QuantizedVertexCodec, QUANTIZED_VERTEX_FORMAT, QUANTIZED_VERTEX_STRIDE, QUANTIZED_GEOMETRY_FLAG } from "./QuantizedVertexCodec.js";

const gpuDrivenWorldCullWGSL = `
struct Uniforms {
    planes: array<vec4<f32>, 6>,
    counts: vec4<u32>,
    viewProjection: mat4x4<f32>,
    occlusion: vec4<f32>,
    lod: vec4<f32>,
    motion: vec4<f32>,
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
    nextLod: u32,
    lodThreshold: f32,
    subpixelThreshold: f32,
    meshletGroup: u32,
    quantOffset: vec4<f32>,
    quantScale: vec4<f32>,
};
struct Counter {
    visible: atomic<u32>,
    frustumCulled: atomic<u32>,
    dead: atomic<u32>,
    invalidGeometry: atomic<u32>,
    occlusionCulled: atomic<u32>,
    subpixelCulled: atomic<u32>,
    lodTransitions: atomic<u32>,
    temporalDeferred: atomic<u32>,
};
struct VisibilityRecord {
    objectId: u32,
    geometryId: u32,
    lodFactor: f32,
    flags: u32,
};
struct VisibilityOutput {
    counter: Counter,
    padding: array<u32, 56>,
    records: array<VisibilityRecord>,
};
@group(0) @binding(0) var<uniform> uniforms: Uniforms;
@group(0) @binding(1) var<storage, read> transforms: array<mat4x4<f32>>;
@group(0) @binding(2) var<storage, read> bounds: array<vec4<f32>>;
struct Metadata { resources: vec4<u32>, state: vec4<u32> };
@group(0) @binding(3) var<storage, read> metadata: array<Metadata>;
@group(0) @binding(4) var<storage, read> alive: array<u32>;
@group(0) @binding(5) var<storage, read> geometry: array<GeometryRecord>;
@group(0) @binding(6) var<storage, read_write> commands: array<DrawIndexedIndirect>;
@group(0) @binding(7) var<storage, read_write> output: VisibilityOutput;
@group(0) @binding(8) var hizTexture: texture_2d<f32>;
@group(0) @binding(9) var<storage, read_write> occlusionHistory: array<atomic<u32>>;

fn visibleSphere(center: vec3<f32>, radius: f32) -> bool {
    for (var plane = 0u; plane < 6u; plane++) {
        if (dot(uniforms.planes[plane].xyz, center) + uniforms.planes[plane].w < -radius) { return false; }
    }
    return true;
}

fn projectedPixels(center: vec3<f32>, radius: f32) -> f32 {
    let clip = uniforms.viewProjection * vec4<f32>(center, 1.0);
    if (clip.w <= 0.00001) { return 1e9; }
    let projectedRadius = radius * max(abs(uniforms.viewProjection[0][0]), abs(uniforms.viewProjection[1][1])) / clip.w;
    return max(0.0, projectedRadius * max(uniforms.occlusion.x, uniforms.occlusion.y));
}

fn occludedSphere(center: vec3<f32>, radius: f32) -> bool {
    if ((uniforms.counts.w & 1u) == 0u) { return false; }
    let clip = uniforms.viewProjection * vec4<f32>(center, 1.0);
    if (clip.w <= 0.00001) { return false; }
    let ndc = clip.xyz / clip.w;
    let projectedRadius = radius * max(abs(uniforms.viewProjection[0][0]), abs(uniforms.viewProjection[1][1])) / clip.w;
    let uv = ndc.xy * vec2<f32>(0.5, -0.5) + vec2<f32>(0.5);
    let pixelDiameter = max(1.0, projectedRadius * max(uniforms.occlusion.x, uniforms.occlusion.y));
    let mip = u32(clamp(floor(log2(pixelDiameter)), 0.0, uniforms.occlusion.w));
    let dimensions = vec2<f32>(textureDimensions(hizTexture, i32(mip)));
    let extent = vec2<f32>(projectedRadius * 0.5);
    let minimum = clamp(uv - extent, vec2<f32>(0.0), vec2<f32>(1.0));
    let maximum = clamp(uv + extent, vec2<f32>(0.0), vec2<f32>(1.0));
    let last = vec2<i32>(dimensions) - vec2<i32>(1);
    let p0 = clamp(vec2<i32>(minimum * dimensions), vec2<i32>(0), last);
    let p1 = clamp(vec2<i32>(vec2<f32>(maximum.x, minimum.y) * dimensions), vec2<i32>(0), last);
    let p2 = clamp(vec2<i32>(vec2<f32>(minimum.x, maximum.y) * dimensions), vec2<i32>(0), last);
    let p3 = clamp(vec2<i32>(maximum * dimensions), vec2<i32>(0), last);
    let pc = clamp(vec2<i32>(uv * dimensions), vec2<i32>(0), last);
    let d0 = textureLoad(hizTexture, p0, i32(mip)).r;
    let d1 = textureLoad(hizTexture, p1, i32(mip)).r;
    let d2 = textureLoad(hizTexture, p2, i32(mip)).r;
    let d3 = textureLoad(hizTexture, p3, i32(mip)).r;
    let dc = textureLoad(hizTexture, pc, i32(mip)).r;
    let depthRadius = projectedRadius;
    if ((uniforms.counts.w & 2u) != 0u) {
        let nearestDepth = ndc.z + depthRadius;
        let sampledDepth = min(dc, min(min(d0, d1), min(d2, d3)));
        return nearestDepth < sampledDepth - uniforms.occlusion.z;
    }
    let nearestDepth = ndc.z - depthRadius;
    let sampledDepth = max(dc, max(max(d0, d1), max(d2, d3)));
    return nearestDepth > sampledDepth + uniforms.occlusion.z;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) invocation: vec3<u32>) {
    let id = invocation.x;
    if (id >= uniforms.counts.x) { return; }
    commands[id].instanceCount = 0u;
    if (uniforms.lod.w > 0.5) { atomicStore(&occlusionHistory[id], 0u); }
    if (alive[id] == 0u) { atomicStore(&occlusionHistory[id], 0u); atomicAdd(&output.counter.dead, 1u); return; }
    let geometryId = metadata[id].resources.x;
    if (geometryId >= uniforms.counts.y) { atomicAdd(&output.counter.invalidGeometry, 1u); return; }
    let local = bounds[id];
    let world = transforms[id];
    let center = (world * vec4<f32>(local.xyz, 1.0)).xyz;
    let sx = length(world[0].xyz); let sy = length(world[1].xyz); let sz = length(world[2].xyz);
    let radius = local.w * max(sx, max(sy, sz)) + uniforms.motion.x;
    if (!visibleSphere(center, radius)) { atomicStore(&occlusionHistory[id], 0u); atomicAdd(&output.counter.frustumCulled, 1u); return; }
    if (occludedSphere(center, radius)) {
        let latePass = (uniforms.counts.w & 4u) != 0u;
        var confidence: u32;
        if (latePass) { confidence = atomicLoad(&occlusionHistory[id]); }
        else { confidence = atomicAdd(&occlusionHistory[id], 1u) + 1u; }
        if (confidence >= u32(max(1.0, uniforms.lod.z))) { atomicAdd(&output.counter.occlusionCulled, 1u); return; }
        atomicAdd(&output.counter.temporalDeferred, 1u);
    } else { atomicStore(&occlusionHistory[id], 0u); }
    let pixels = projectedPixels(center, radius);
    var selected = geometryId;
    var draw = geometry[selected];
    var steps = 0u;
    loop {
        if (steps >= uniforms.counts.z || draw.nextLod >= uniforms.counts.y || draw.lodThreshold <= 0.0 || pixels >= draw.lodThreshold) { break; }
        selected = draw.nextLod;
        draw = geometry[selected];
        steps++;
    }
    let subpixelLimit = max(uniforms.lod.x, draw.subpixelThreshold);
    if (subpixelLimit > 0.0 && pixels < subpixelLimit) { atomicAdd(&output.counter.subpixelCulled, 1u); return; }
    if (selected != geometryId) { atomicAdd(&output.counter.lodTransitions, 1u); }
    let threshold = max(0.0001, draw.lodThreshold);
    let lodFactor = select(1.0, clamp((pixels - threshold * 0.75) / (threshold * 0.5), 0.0, 1.0), draw.lodThreshold > 0.0);
    commands[id].indexCount = draw.indexCount;
    commands[id].instanceCount = 1u;
    commands[id].firstIndex = draw.firstIndex;
    commands[id].baseVertex = draw.baseVertex;
    let slot = atomicAdd(&output.counter.visible, 1u);
    commands[id].firstInstance = slot;
    output.records[slot].objectId = id;
    output.records[slot].geometryId = selected;
    output.records[slot].lodFactor = lodFactor;
    output.records[slot].flags = draw.flags;
}`;

class GPUBufferArena {
    constructor(device, options = {}) {
        this.device = device && device.device ? device.device : device || null;
        this.vertexFormat = options.vertexFormat || "float32-position";
        this.vertexStride = this.vertexFormat === QUANTIZED_VERTEX_FORMAT ? QUANTIZED_VERTEX_STRIDE : Math.max(4, options.vertexStride || 32);
        this.quantizedCodec = options.quantizedCodec || new QuantizedVertexCodec(options);
        this.vertexCapacity = Math.max(1024, options.vertexCapacity || 65536);
        this.indexCapacity = Math.max(1024, options.indexCapacity || 196608);
        this.vertices = new Uint8Array(this.vertexCapacity * this.vertexStride);
        this.indices = new Uint32Array(this.indexCapacity);
        this.vertexCount = 0; this.indexCount = 0; this.records = [];
        this.vertexBuffer = null; this.indexBuffer = null; this.geometryBuffer = null;
        this.vertexDirty = null; this.indexDirty = null; this.geometryDirty = false;
        this.stats = { geometries: 0, uploads: 0, uploadedBytes: 0, resizes: 0, quantizedGeometries: 0, quantizedSourceBytes: 0, quantizedBytes: 0 };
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
        const id=this.records.length; this.records.push({id,indexCount:indexData.length,firstIndex,baseVertex:firstVertex,flags:options.flags||0,nextLOD:options.nextLOD??0xffffffff,lodThreshold:Math.max(0,options.lodThreshold||0),subpixelThreshold:Math.max(0,options.subpixelThreshold||0),meshletGroup:options.meshletGroup||0,quantOffset:options.quantOffset||[0,0,0,0],quantScale:options.quantScale||[1,1,1,1]}); this.geometryDirty=true; this.stats.geometries=this.records.length; return id;
    }
    addQuantizedGeometry(attributes,indices,options={}){if(this.vertexFormat!==QUANTIZED_VERTEX_FORMAT)throw new Error("GPUBufferArena quantized geometry requires vertexFormat quantized-v1");const encoded=this.quantizedCodec.encode(attributes),id=this.addGeometry(encoded.bytes,indices,{...options,flags:(options.flags||0)|QUANTIZED_GEOMETRY_FLAG,quantOffset:encoded.offset,quantScale:encoded.scale});this.stats.quantizedGeometries++;this.stats.quantizedSourceBytes+=encoded.sourceBytes;this.stats.quantizedBytes+=encoded.encodedBytes;return id;}
    addQuantizedLODChain(levels){if(!Array.isArray(levels)||!levels.length)throw new Error("GPUBufferArena quantized LOD chain requires levels");let next=null;const handles=new Array(levels.length);for(let n=levels.length-1;n>=0;n--){const level=levels[n];handles[n]=this.addQuantizedGeometry(level.attributes||level,level.indices,{...level,nextLOD:next??0xffffffff});next=handles[n];}return{root:handles[0],levels:handles};}
    setLOD(id,nextLOD,threshold=0){const record=this.records[id];if(!record)throw new Error("GPUBufferArena unknown geometry "+id);if(nextLOD!==null&&nextLOD!==undefined&&!this.records[nextLOD])throw new Error("GPUBufferArena unknown LOD geometry "+nextLOD);record.nextLOD=nextLOD===null||nextLOD===undefined?0xffffffff:nextLOD;record.lodThreshold=Math.max(0,threshold);this.geometryDirty=true;return this;}
    addLODChain(levels){if(!Array.isArray(levels)||levels.length===0)throw new Error("GPUBufferArena LOD chain requires at least one level");let next=null;const handles=new Array(levels.length);for(let n=levels.length-1;n>=0;n--){const level=levels[n];handles[n]=this.addGeometry(level.vertices,level.indices,{...level,nextLOD:next??0xffffffff});next=handles[n];}return{root:handles[0],levels:handles};}
    addMeshletSet(meshlets){if(!Array.isArray(meshlets))throw new Error("GPUBufferArena meshlet set must be an array");return meshlets.map((meshlet,index)=>{const group=meshlet.meshletGroup??index+1;if(meshlet.levels){const chain=this.addLODChain(meshlet.levels.map(level=>({...level,meshletGroup:group})));return{...chain,meshletGroup:group};}const root=this.addGeometry(meshlet.vertices,meshlet.indices,{...meshlet,meshletGroup:group});return{root,levels:[root],meshletGroup:group};});}
    ensureBuffers() {
        if (!this.device) return;
        if (!this.vertexBuffer) this.vertexBuffer=this.device.createBuffer({size:Math.max(4,this.vertices.byteLength),usage:this.usage("vertex")});
        if (!this.indexBuffer) this.indexBuffer=this.device.createBuffer({size:Math.max(4,this.indices.byteLength),usage:this.usage("index")});
        if (!this.geometryBuffer) this.geometryBuffer=this.device.createBuffer({size:Math.max(64,this.records.length*64),usage:this.usage("geometry")});
    }
    upload() {
        if (!this.device || !this.device.queue) return 0; this.ensureBuffers(); let bytes=0;
        if(this.vertexDirty){const start=this.vertexDirty.start*this.vertexStride,end=this.vertexDirty.end*this.vertexStride,view=this.vertices.subarray(start,end);this.device.queue.writeBuffer(this.vertexBuffer,start,view);bytes+=view.byteLength;this.vertexDirty=null;}
        if(this.indexDirty){const start=this.indexDirty.start,end=this.indexDirty.end,view=this.indices.subarray(start,end);this.device.queue.writeBuffer(this.indexBuffer,start*4,view);bytes+=view.byteLength;this.indexDirty=null;}
        if(this.geometryDirty){if(this.geometryBuffer&&this.geometryBuffer.size<this.records.length*64){this.geometryBuffer.destroy();this.geometryBuffer=null;this.ensureBuffers();}const data=new ArrayBuffer(this.records.length*64),u=new Uint32Array(data),i=new Int32Array(data),f=new Float32Array(data);for(let n=0;n<this.records.length;n++){const r=this.records[n],o=n*16;u[o]=r.indexCount;u[o+1]=r.firstIndex;i[o+2]=r.baseVertex;u[o+3]=r.flags;u[o+4]=r.nextLOD;f[o+5]=r.lodThreshold;f[o+6]=r.subpixelThreshold;u[o+7]=r.meshletGroup;f.set(r.quantOffset,o+8);f.set(r.quantScale,o+12);}if(data.byteLength)this.device.queue.writeBuffer(this.geometryBuffer,0,data);bytes+=data.byteLength;this.geometryDirty=false;}
        this.stats.uploads++;this.stats.uploadedBytes+=bytes;return bytes;
    }
    destroyBuffers(){for(const name of ["vertexBuffer","indexBuffer","geometryBuffer"]){if(this[name]&&this[name].destroy)this[name].destroy();this[name]=null;}}
    report(){return{vertexFormat:this.vertexFormat,vertexStride:this.vertexStride,vertexCount:this.vertexCount,indexCount:this.indexCount,vertexCapacity:this.vertexCapacity,indexCapacity:this.indexCapacity,stats:{...this.stats}};}
    dispose(){this.destroyBuffers();return this;}
}

class GPUDrivenWorldPipeline {
    constructor(deviceOrRenderer, options = {}) {
        this.renderer=deviceOrRenderer&&deviceOrRenderer.device?deviceOrRenderer:null;this.device=this.renderer?this.renderer.device:deviceOrRenderer;
        if(!this.device)throw new Error("GPUDrivenWorldPipeline requires a WebGPU device or renderer");
        this.scene=options.scene||new PersistentGPUScene(this.device,{capacity:options.objectCapacity||1024});this.ownsScene=!options.scene;
        this.arena=options.arena||new GPUBufferArena(this.device,options);this.ownsArena=!options.arena;
        this.capacity=0;this.uniformBuffer=null;this.commandBuffer=null;this.visibleBuffer=null;this.occlusionHistoryBuffer=null;this.counterReadback=null;this.pipeline=null;this.bindGroup=null;this.bundle=null;this.hiz=null;this.hizView=null;this.fallbackHiZ=null;this.bundleSignature="";this.disposed=false;
        this.uniformData=new ArrayBuffer(224);this.uniformFloats=new Float32Array(this.uniformData);this.uniformUints=new Uint32Array(this.uniformData);this.occlusionBias=options.occlusionBias??0.001;this.reverseDepth=!!options.reverseDepth;this.subpixelThreshold=Math.max(0,options.subpixelThreshold||0);this.maxLODSteps=Math.max(1,Math.min(32,options.maxLODSteps||8));this.occlusionConfidenceFrames=Math.max(1,Math.min(255,options.occlusionConfidenceFrames||2));this.cameraCutThreshold=Math.max(0,options.cameraCutThreshold??0.35);this.velocityPaddingScale=Math.max(0,options.velocityPaddingScale??1);this.cameraAngularPaddingScale=Math.max(0,options.cameraAngularPaddingScale??1);this.motionPadding=0;this.historyResetPending=true;this.previousViewProjection=null;this.latePass=false;
        this.stats={frames:0,cullDispatches:0,bundleBuilds:0,bundleExecutions:0,visible:0,frustumCulled:0,dead:0,invalidGeometry:0,occlusionCulled:0,subpixelCulled:0,lodTransitions:0,temporalDeferred:0,lateCullDispatches:0,historyResets:0,uploadedBytes:0};
    }
    registerGeometry(vertices,indices,options){this.assertAlive();const id=this.arena.addGeometry(vertices,indices,options);this.bindGroup=null;this.bundle=null;return id;}
    registerQuantizedGeometry(attributes,indices,options){this.assertAlive();const id=this.arena.addQuantizedGeometry(attributes,indices,options);this.bindGroup=null;this.bundle=null;return id;}
    registerQuantizedLODChain(levels){this.assertAlive();const chain=this.arena.addQuantizedLODChain(levels);this.bindGroup=null;this.bundle=null;return chain;}
    registerLODChain(levels){this.assertAlive();const chain=this.arena.addLODChain(levels);this.bindGroup=null;this.bundle=null;return chain;}
    registerMeshletSet(meshlets){this.assertAlive();const set=this.arena.addMeshletSet(meshlets);this.bindGroup=null;this.bundle=null;return set;}
    createMeshletInstances(meshletSet,values={}){this.assertAlive();return meshletSet.map((meshlet,index)=>this.createInstance(meshlet.root,typeof values==="function"?values(meshlet,index):values));}
    createInstance(geometry,values={}){this.assertAlive();if(!this.arena.records[geometry])throw new Error("GPUDrivenWorldPipeline unknown geometry "+geometry);return this.scene.create({...values,geometry});}
    setHiZ(hiz,options={}){this.assertAlive();this.hiz=hiz||null;this.hizView=hiz?(hiz.fullview||hiz.view||(hiz.texture&&hiz.texture.createView?hiz.texture.createView():null)):null;if(hiz&&!this.hizView)throw new Error("GPUDrivenWorldPipeline Hi-Z source requires a texture view");if(options.bias!==undefined)this.occlusionBias=Math.max(0,options.bias);if(options.reverseDepth!==undefined)this.reverseDepth=!!options.reverseDepth;this.bindGroup=null;return this;}
    resetOcclusionHistory(){this.assertAlive();this.historyResetPending=true;return this;}
    setMotionPadding(options={}){this.assertAlive();const delta=Math.max(0,Number(options.deltaTime||0)),velocity=Math.max(0,Number(options.objectVelocity||options.maximumObjectVelocity||0)),angular=Math.max(0,Number(options.cameraAngularVelocity||0)),radius=Math.max(0,Number(options.sceneRadius||options.maximumDistance||0));this.motionPadding=velocity*delta*this.velocityPaddingScale+angular*delta*radius*this.cameraAngularPaddingScale;return this;}
    assertAlive(){if(this.disposed)throw new Error("GPUDrivenWorldPipeline has been disposed");}
    destroy(name){if(this[name]&&this[name].destroy)this[name].destroy();this[name]=null;}
    ensureCapacity(capacity){this.assertAlive();capacity=Math.max(1,capacity);if(capacity<=this.capacity)return this;let next=Math.max(16,this.capacity||16);while(next<capacity)next*=2;for(const name of ["commandBuffer","visibleBuffer","occlusionHistoryBuffer","counterReadback"])this.destroy(name);const U=typeof GPUBufferUsage!=="undefined"?GPUBufferUsage:{};this.commandBuffer=this.device.createBuffer({size:next*20,usage:(U.INDIRECT||256)|(U.STORAGE||128)|(U.COPY_DST||8)});this.visibleBuffer=this.device.createBuffer({size:256+next*16,usage:(U.STORAGE||128)|(U.COPY_SRC||4)|(U.COPY_DST||8)});this.occlusionHistoryBuffer=this.device.createBuffer({size:next*4,usage:(U.STORAGE||128)|(U.COPY_DST||8)});this.device.queue.writeBuffer(this.occlusionHistoryBuffer,0,new Uint32Array(next));this.counterReadback=this.device.createBuffer({size:32,usage:(U.MAP_READ||1)|(U.COPY_DST||8)});if(!this.uniformBuffer)this.uniformBuffer=this.device.createBuffer({size:224,usage:(U.UNIFORM||64)|(U.COPY_DST||8)});this.capacity=next;this.bindGroup=null;this.bundle=null;return this;}
    ensurePipeline(){if(this.pipeline)return;this.pipeline=this.device.createComputePipeline({layout:"auto",compute:{module:this.device.createShaderModule({code:gpuDrivenWorldCullWGSL}),entryPoint:"main"}});}
    planes(camera){const matrix=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse),e=matrix.elements,p=[e[3]+e[0],e[7]+e[4],e[11]+e[8],e[15]+e[12],e[3]-e[0],e[7]-e[4],e[11]-e[8],e[15]-e[12],e[3]+e[1],e[7]+e[5],e[11]+e[9],e[15]+e[13],e[3]-e[1],e[7]-e[5],e[11]-e[9],e[15]-e[13],e[2],e[6],e[10],e[14],e[3]-e[2],e[7]-e[6],e[11]-e[10],e[15]-e[14]];for(let n=0;n<6;n++){const o=n*4,l=Math.hypot(p[o],p[o+1],p[o+2])||1;for(let c=0;c<4;c++)this.uniformFloats[o+c]=p[o+c]/l;}let cameraCut=!this.previousViewProjection;if(this.previousViewProjection){let delta=0;for(let n=0;n<16;n++)delta=Math.max(delta,Math.abs(e[n]-this.previousViewProjection[n]));cameraCut=delta>this.cameraCutThreshold;}const reset=this.historyResetPending||cameraCut;this.historyResetPending=false;this.previousViewProjection=Array.from(e);if(reset)this.stats.historyResets++;this.uniformUints[24]=this.scene.count;this.uniformUints[25]=this.arena.records.length;this.uniformUints[26]=this.maxLODSteps;this.uniformUints[27]=(this.hizView?1:0)|(this.reverseDepth?2:0)|(this.latePass?4:0);this.uniformFloats.set(e,28);const width=this.hiz&&this.hiz.width||1,height=this.hiz&&this.hiz.height||1,levels=this.hiz&&this.hiz.levels||1;this.uniformFloats[44]=width;this.uniformFloats[45]=height;this.uniformFloats[46]=this.occlusionBias;this.uniformFloats[47]=Math.max(0,levels-1);this.uniformFloats[48]=this.subpixelThreshold;this.uniformFloats[49]=this.maxLODSteps;this.uniformFloats[50]=this.occlusionConfidenceFrames;this.uniformFloats[51]=reset?1:0;this.uniformFloats[52]=this.motionPadding;this.uniformFloats[53]=this.velocityPaddingScale;this.uniformFloats[54]=this.cameraAngularPaddingScale;this.uniformFloats[55]=0;return this.uniformData;}
    ensureBindGroup(){this.ensurePipeline();this.ensureCapacity(this.scene.capacity);this.arena.upload();this.scene.upload();if(this.bindGroup)return;if(!this.fallbackHiZ){const T=typeof GPUTextureUsage!=="undefined"?GPUTextureUsage:{};this.fallbackHiZ=this.device.createTexture({size:[1,1,1],format:"r32float",usage:(T.TEXTURE_BINDING||4)|(T.COPY_DST||2)});this.device.queue.writeTexture({texture:this.fallbackHiZ},new Float32Array([1]),{},[1,1,1]);}const alive=this.scene.gpubuffers.alive;if(alive&&alive.size%4!==0)throw new Error("PersistentGPUScene alive buffer must be 4-byte aligned");this.bindGroup=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.scene.gpubuffers.transforms}},{binding:2,resource:{buffer:this.scene.gpubuffers.bounds}},{binding:3,resource:{buffer:this.scene.gpubuffers.metadata}},{binding:4,resource:{buffer:this.scene.gpubuffers.alive}},{binding:5,resource:{buffer:this.arena.geometryBuffer}},{binding:6,resource:{buffer:this.commandBuffer}},{binding:7,resource:{buffer:this.visibleBuffer}},{binding:8,resource:this.hizView||this.fallbackHiZ.createView()},{binding:9,resource:{buffer:this.occlusionHistoryBuffer}}]});}
    encodeCull(encoder,camera){this.assertAlive();this.ensureBindGroup();this.device.queue.writeBuffer(this.uniformBuffer,0,this.planes(camera));encoder.clearBuffer(this.visibleBuffer,0,32);const pass=encoder.beginComputePass({label:"GPU-driven world culling"});pass.setPipeline(this.pipeline);pass.setBindGroup(0,this.bindGroup);pass.dispatchWorkgroups(Math.ceil(this.scene.count/64));pass.end();this.stats.cullDispatches++;return this;}
    encodeLateCull(encoder,camera,hiz,options={}){this.assertAlive();if(hiz)this.setHiZ(hiz,options);this.latePass=true;try{this.encodeCull(encoder,camera);this.stats.lateCullDispatches++;}finally{this.latePass=false;}return this;}
    visibilityOutput(){return{buffer:this.visibleBuffer,headerBytes:256,recordStride:16,fields:{objectId:0,geometryId:4,lodFactor:8,flags:12}};}
    recordRenderBundle(descriptor,configure,cacheKey="default"){this.assertAlive();this.ensureCapacity(this.scene.capacity);const signature=cacheKey+"|"+JSON.stringify(descriptor)+"|"+this.capacity+"|"+this.arena.records.length+"|"+this.scene.count;if(this.bundle&&signature===this.bundleSignature)return this.bundle;const encoder=this.device.createRenderBundleEncoder(descriptor);encoder.setVertexBuffer(0,this.arena.vertexBuffer);encoder.setIndexBuffer(this.arena.indexBuffer,"uint32");if(configure)configure(encoder,this);for(let id=1;id<this.scene.count;id++)encoder.drawIndexedIndirect(this.commandBuffer,id*20);this.bundle=encoder.finish({label:"GPU-driven world render bundle"});this.bundleSignature=signature;this.stats.bundleBuilds++;return this.bundle;}
    executeBundle(pass,descriptor,configure,cacheKey="default"){pass.executeBundles([this.recordRenderBundle(descriptor,configure,cacheKey)]);this.stats.bundleExecutions++;return this;}
    execute(camera,encodeRender){this.assertAlive();const encoder=this.device.createCommandEncoder({label:"GPU-driven world frame"});this.encodeCull(encoder,camera);if(encodeRender)encodeRender(encoder,this);this.device.queue.submit([encoder.finish()]);this.stats.frames++;return this;}
    async readStats(){this.assertAlive();const encoder=this.device.createCommandEncoder();encoder.copyBufferToBuffer(this.visibleBuffer,0,this.counterReadback,0,32);this.device.queue.submit([encoder.finish()]);await this.device.queue.onSubmittedWorkDone();await this.counterReadback.mapAsync(GPUMapMode.READ);const data=new Uint32Array(this.counterReadback.getMappedRange()).slice();this.counterReadback.unmap();this.stats.visible=data[0];this.stats.frustumCulled=data[1];this.stats.dead=data[2];this.stats.invalidGeometry=data[3];this.stats.occlusionCulled=data[4];this.stats.subpixelCulled=data[5];this.stats.lodTransitions=data[6];this.stats.temporalDeferred=data[7];return{...this.stats};}
    report(){return{capacity:this.capacity,scene:this.scene.report(),arena:this.arena.report(),stats:{...this.stats},limitations:{multiDrawIndirect:"WebGPU does not expose portable multi-draw indirect; a cached render bundle records one indirect command per object without a per-frame JavaScript mesh loop.",occlusion:"Hi-Z culling uses temporal confidence, camera-cut resets, and an optional late recull. Standard depth requires max reduction; reverse depth requires min reduction.",lod:"LOD chains select indexed geometry on the GPU. Compact visibleBuffer records expose objectId, geometryId, lodFactor, and flags; materials must consume lodFactor to blend vertex detail."}};}
    dispose(){if(this.disposed)return this;this.disposed=true;for(const name of ["uniformBuffer","commandBuffer","visibleBuffer","occlusionHistoryBuffer","counterReadback"])this.destroy(name);if(this.ownsScene)this.scene.dispose();if(this.ownsArena)this.arena.dispose();if(this.fallbackHiZ&&this.fallbackHiZ.destroy)this.fallbackHiZ.destroy();this.fallbackHiZ=null;this.pipeline=this.bindGroup=this.bundle=null;return this;}
}

export { GPUBufferArena, GPUDrivenWorldPipeline, gpuDrivenWorldCullWGSL };
