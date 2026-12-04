const gpuDrivenVisibilityWGSL = `
struct Uniforms {
    planes: array<vec4<f32>, 6>,
    counts: vec4<u32>,
    viewProjection: mat4x4<f32>,
    occlusion: vec4<f32>,
    lod: vec4<f32>,
};
struct Metadata { resources: vec4<u32>, state: vec4<u32> };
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
struct VisibilityRecord { objectId: u32, geometryId: u32, lodFactor: f32, flags: u32 };
struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) @interpolate(flat) materialId: u32,
    @location(1) @interpolate(flat) meshletId: u32,
    @location(2) @interpolate(flat) objectId: u32,
    @location(3) @interpolate(flat) geometryId: u32,
};
@group(0) @binding(0) var<uniform> uniforms: Uniforms;
@group(0) @binding(1) var<storage, read> transforms: array<mat4x4<f32>>;
@group(0) @binding(2) var<storage, read> metadata: array<Metadata>;
@group(0) @binding(3) var<storage, read> visibility: array<VisibilityRecord>;
@group(0) @binding(4) var<storage, read> geometry: array<GeometryRecord>;

@vertex
fn vertexMain(@location(0) position: vec3<f32>, @builtin(instance_index) compactIndex: u32) -> VertexOutput {
    let record = visibility[compactIndex];
    let objectId = record.objectId;
    let geometryId = record.geometryId;
    var output: VertexOutput;
    output.position = uniforms.viewProjection * transforms[objectId] * vec4<f32>(position, 1.0);
    output.materialId = metadata[objectId].resources.y;
    output.meshletId = geometry[geometryId].meshletGroup;
    output.objectId = objectId;
    output.geometryId = geometryId;
    return output;
}

@fragment
fn fragmentMain(input: VertexOutput) -> @location(0) vec4<u32> {
    return vec4<u32>(input.materialId, input.meshletId, input.objectId, input.geometryId);
}`;

const gpuDrivenQuantizedVisibilityWGSL = gpuDrivenVisibilityWGSL
    .replace("fn vertexMain(@location(0) position: vec3<f32>", "fn vertexMain(@location(0) quantizedPosition: vec4<i32>")
    .replace("vec4<f32>(position, 1.0)", "vec4<f32>(geometry[geometryId].quantOffset.xyz + clamp(vec3<f32>(quantizedPosition.xyz) / 32767.0, vec3<f32>(-1.0), vec3<f32>(1.0)) * geometry[geometryId].quantScale.xyz, 1.0)");

const gpuDrivenVisibilityShadeWGSL = `
struct MaterialRecord { baseColor: vec4<f32>, emissiveRoughness: vec4<f32> };
@group(0) @binding(0) var ids: texture_2d<u32>;
@group(0) @binding(1) var<storage, read> materials: array<MaterialRecord>;
@group(0) @binding(2) var outputTexture: texture_storage_2d<rgba16float, write>;

fn diagnosticTint(meshletId: u32, objectId: u32) -> vec3<f32> {
    let hash = f32((meshletId * 1664525u + objectId * 1013904223u) & 255u) / 255.0;
    return vec3<f32>(0.92 + hash * 0.08, 0.94 + hash * 0.06, 1.0);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) invocation: vec3<u32>) {
    let dimensions = textureDimensions(outputTexture);
    if (invocation.x >= dimensions.x || invocation.y >= dimensions.y) { return; }
    let pixel = vec2<i32>(invocation.xy);
    let visibility = textureLoad(ids, pixel, 0);
    if (visibility.x == 0xffffffffu) {
        textureStore(outputTexture, pixel, vec4<f32>(0.0, 0.0, 0.0, 1.0));
        return;
    }
    let materialCount = arrayLength(&materials);
    if (visibility.x >= materialCount) {
        textureStore(outputTexture, pixel, vec4<f32>(1.0, 0.0, 1.0, 1.0));
        return;
    }
    let material = materials[visibility.x];
    let color = material.baseColor.rgb * diagnosticTint(visibility.y, visibility.z) + material.emissiveRoughness.rgb;
    textureStore(outputTexture, pixel, vec4<f32>(color, material.baseColor.a));
}`;

class GPUDrivenVisibilityBuffer {
    constructor(world, options = {}) {
        if (!world || !world.device || !world.arena || !world.scene) throw new Error("GPUDrivenVisibilityBuffer requires a GPUDrivenWorldPipeline");
        this.world = world;
        this.device = world.device;
        this.width = 0;
        this.height = 0;
        this.colorFormat = options.colorFormat || "rgba32uint";
        this.outputFormat = options.outputFormat || "rgba16float";
        this.depthFormat = options.depthFormat || "depth24plus";
        this.reverseDepth = options.reverseDepth === undefined ? world.reverseDepth : !!options.reverseDepth;
        this.visibilityTexture = null;
        this.visibilityView = null;
        this.depthTexture = null;
        this.depthView = null;
        this.outputTexture = null;
        this.outputView = null;
        this.materialBuffer = null;
        this.materialCapacity = 0;
        this.materialCount = 0;
        this.visibilityPipeline = null;
        this.shadePipeline = null;
        this.visibilityBindGroup = null;
        this.visibilityResources = null;
        this.shadeBindGroup = null;
        this.disposed = false;
        this.stats = { frames: 0, visibilityPasses: 0, shadePasses: 0, materialUploads: 0, uploadedBytes: 0 };
        this.setMaterials(options.materials || [{ baseColor: [1, 1, 1, 1], emissive: [0, 0, 0], roughness: 1 }]);
        if (options.width || options.height) this.resize(options.width || 1, options.height || 1);
    }
    assertAlive() { if (this.disposed) throw new Error("GPUDrivenVisibilityBuffer has been disposed"); }
    textureUsage() { const T = typeof GPUTextureUsage !== "undefined" ? GPUTextureUsage : {}; return T; }
    bufferUsage() { const B = typeof GPUBufferUsage !== "undefined" ? GPUBufferUsage : {}; return B; }
    destroyTexture(name) { if (this[name] && this[name].destroy) this[name].destroy(); this[name] = null; }
    resize(width, height) {
        this.assertAlive();
        width = Math.max(1, Math.floor(width || 1)); height = Math.max(1, Math.floor(height || 1));
        if (width === this.width && height === this.height && this.visibilityTexture) return this;
        this.width = width; this.height = height;
        for (const name of ["visibilityTexture", "depthTexture", "outputTexture"]) this.destroyTexture(name);
        const T = this.textureUsage();
        this.visibilityTexture = this.device.createTexture({ size: [width, height, 1], format: this.colorFormat, usage: (T.RENDER_ATTACHMENT || 16) | (T.TEXTURE_BINDING || 4) | (T.COPY_SRC || 1) });
        this.visibilityView = this.visibilityTexture.createView();
        this.depthTexture = this.device.createTexture({ size: [width, height, 1], format: this.depthFormat, usage: (T.RENDER_ATTACHMENT || 16) | (T.TEXTURE_BINDING || 4) });
        this.depthView = this.depthTexture.createView();
        this.outputTexture = this.device.createTexture({ size: [width, height, 1], format: this.outputFormat, usage: (T.STORAGE_BINDING || 8) | (T.TEXTURE_BINDING || 4) | (T.COPY_SRC || 1) });
        this.outputView = this.outputTexture.createView();
        this.shadeBindGroup = null;
        return this;
    }
    setMaterials(materials) {
        this.assertAlive();
        materials = Array.isArray(materials) && materials.length ? materials : [{ baseColor: [1, 1, 1, 1] }];
        let capacity = Math.max(1, this.materialCapacity || 1); while (capacity < materials.length) capacity *= 2;
        const B = this.bufferUsage();
        if (!this.materialBuffer || capacity !== this.materialCapacity) {
            if (this.materialBuffer && this.materialBuffer.destroy) this.materialBuffer.destroy();
            this.materialBuffer = this.device.createBuffer({ size: capacity * 32, usage: (B.STORAGE || 128) | (B.COPY_DST || 8) });
            this.materialCapacity = capacity;
            this.shadeBindGroup = null;
        }
        const data = new Float32Array(materials.length * 8);
        for (let index = 0; index < materials.length; index++) {
            const material = materials[index] || {}, base = material.baseColor || material.color || [1, 1, 1, 1], emissive = material.emissive || [0, 0, 0], offset = index * 8;
            data[offset] = base[0] ?? 1; data[offset + 1] = base[1] ?? 1; data[offset + 2] = base[2] ?? 1; data[offset + 3] = base[3] ?? material.opacity ?? 1;
            data[offset + 4] = emissive[0] || 0; data[offset + 5] = emissive[1] || 0; data[offset + 6] = emissive[2] || 0; data[offset + 7] = material.roughness ?? 1;
        }
        this.device.queue.writeBuffer(this.materialBuffer, 0, data);
        this.materialCount = materials.length; this.shadeBindGroup = null; this.stats.materialUploads++; this.stats.uploadedBytes += data.byteLength;
        return this;
    }
    ensurePipelines() {
        this.assertAlive();
        if (!this.visibilityPipeline) { const quantized = this.world.arena.vertexFormat === "quantized-v1", shader = quantized ? gpuDrivenQuantizedVisibilityWGSL : gpuDrivenVisibilityWGSL; this.visibilityPipeline = this.device.createRenderPipeline({
            layout: "auto",
            vertex: { module: this.device.createShaderModule({ code: shader }), entryPoint: "vertexMain", buffers: [{ arrayStride: this.world.arena.vertexStride, attributes: [{ shaderLocation: 0, offset: 0, format: quantized ? "sint16x4" : "float32x3" }] }] },
            fragment: { module: this.device.createShaderModule({ code: shader }), entryPoint: "fragmentMain", targets: [{ format: this.colorFormat }] },
            primitive: { topology: "triangle-list", cullMode: "back" },
            depthStencil: { format: this.depthFormat, depthWriteEnabled: true, depthCompare: this.reverseDepth ? "greater" : "less" }
        }); }
        if (!this.shadePipeline) this.shadePipeline = this.device.createComputePipeline({ layout: "auto", compute: { module: this.device.createShaderModule({ code: gpuDrivenVisibilityShadeWGSL }), entryPoint: "main" } });
    }
    ensureBindGroups() {
        this.assertAlive(); this.world.ensureBindGroup(); this.ensurePipelines();
        const resources = [this.world.uniformBuffer, this.world.scene.gpubuffers.transforms, this.world.scene.gpubuffers.metadata, this.world.visibleBuffer, this.world.arena.geometryBuffer];
        if (!this.visibilityResources || resources.some((resource, index) => resource !== this.visibilityResources[index])) { this.visibilityResources = resources; this.visibilityBindGroup = null; }
        if (!this.visibilityBindGroup) this.visibilityBindGroup = this.device.createBindGroup({ layout: this.visibilityPipeline.getBindGroupLayout(0), entries: [
            { binding: 0, resource: { buffer: this.world.uniformBuffer } }, { binding: 1, resource: { buffer: this.world.scene.gpubuffers.transforms } },
            { binding: 2, resource: { buffer: this.world.scene.gpubuffers.metadata } }, { binding: 3, resource: { buffer: this.world.visibleBuffer, offset: 256, size: this.world.capacity * 16 } },
            { binding: 4, resource: { buffer: this.world.arena.geometryBuffer } }
        ] });
        if (!this.shadeBindGroup) this.shadeBindGroup = this.device.createBindGroup({ layout: this.shadePipeline.getBindGroupLayout(0), entries: [
            { binding: 0, resource: this.visibilityView }, { binding: 1, resource: { buffer: this.materialBuffer, size: this.materialCount * 32 } }, { binding: 2, resource: this.outputView }
        ] });
    }
    encodeVisibility(encoder, options = {}) {
        this.assertAlive(); if (!this.visibilityView || !this.depthView) throw new Error("GPUDrivenVisibilityBuffer.resize must be called before encoding");
        this.ensureBindGroups();
        const pass = encoder.beginRenderPass({ label: "GPU-driven visibility buffer", colorAttachments: [{ view: options.visibilityView || this.visibilityView, clearValue: { r: 4294967295, g: 4294967295, b: 4294967295, a: 4294967295 }, loadOp: options.loadOp || "clear", storeOp: "store" }], depthStencilAttachment: { view: options.depthView || this.depthView, depthClearValue: this.reverseDepth ? 0 : 1, depthLoadOp: options.depthLoadOp || "clear", depthStoreOp: "store" } });
        this.world.executeBundle(pass, { label: "GPU-driven visibility bundle", colorFormats: [this.colorFormat], depthStencilFormat: this.depthFormat }, render => { render.setPipeline(this.visibilityPipeline); render.setBindGroup(0, this.visibilityBindGroup); }, "visibility");
        pass.end(); this.stats.visibilityPasses++; return this;
    }
    encodeShade(encoder) {
        this.assertAlive(); this.ensureBindGroups();
        const pass = encoder.beginComputePass({ label: "GPU-driven visibility shading" }); pass.setPipeline(this.shadePipeline); pass.setBindGroup(0, this.shadeBindGroup); pass.dispatchWorkgroups(Math.ceil(this.width / 8), Math.ceil(this.height / 8)); pass.end();
        this.stats.shadePasses++; return this;
    }
    execute(camera, options = {}) {
        this.assertAlive(); const encoder = this.device.createCommandEncoder({ label: "GPU-driven visibility frame" }); this.world.encodeCull(encoder, camera); this.encodeVisibility(encoder, options); this.encodeShade(encoder); this.device.queue.submit([encoder.finish()]); this.world.stats.frames++; this.stats.frames++; return this;
    }
    bindings() { return { visibility: this.visibilityView, depth: this.depthView, shaded: this.outputView, materials: this.materialBuffer, compactVisibility: this.world.visibleBuffer }; }
    report() { return { width: this.width, height: this.height, colorFormat: this.colorFormat, outputFormat: this.outputFormat, depthFormat: this.depthFormat, materials: this.materialCount, stats: { ...this.stats }, ids: { material: "r", meshlet: "g", instance: "b", geometry: "a", clear: 4294967295 } }; }
    dispose() {
        if (this.disposed) return this; this.disposed = true;
        for (const name of ["visibilityTexture", "depthTexture", "outputTexture"]) this.destroyTexture(name);
        if (this.materialBuffer && this.materialBuffer.destroy) this.materialBuffer.destroy(); this.materialBuffer = null;
        this.visibilityView = this.depthView = this.outputView = null; this.visibilityPipeline = this.shadePipeline = this.visibilityBindGroup = this.visibilityResources = this.shadeBindGroup = null;
        return this;
    }
}

export { GPUDrivenVisibilityBuffer, gpuDrivenVisibilityWGSL, gpuDrivenQuantizedVisibilityWGSL, gpuDrivenVisibilityShadeWGSL };
