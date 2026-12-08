const gpuCloudVolumeWGSL = `
struct CloudParams { dimensionsTime: vec4<f32>, windCoverage: vec4<f32>, shape: vec4<f32>, layer: vec4<f32> };
@group(0) @binding(0) var<uniform> params: CloudParams;
@group(0) @binding(1) var cloudDensity: texture_storage_3d<r32float, write>;
fn hash3(p: vec3<i32>) -> f32 { var n = (u32(p.x) * 73856093u) ^ (u32(p.y) * 19349663u) ^ (u32(p.z) * 83492791u) ^ u32(params.layer.w); n = (n ^ (n >> 13u)) * 1274126177u; return f32(n ^ (n >> 16u)) / 4294967295.0; }
fn valueNoise(p: vec3<f32>) -> f32 { let i = vec3<i32>(floor(p)); let f = fract(p); let u = f * f * (3.0 - 2.0 * f); var result = 0.0; for(var z=0;z<2;z++){for(var y=0;y<2;y++){for(var x=0;x<2;x++){let corner=vec3<i32>(x,y,z);let weight=mix(vec3<f32>(1.0)-u,u,vec3<f32>(corner));result += hash3(i+corner)*weight.x*weight.y*weight.z;}}} return result; }
fn fbm(p0: vec3<f32>) -> f32 { var p=p0; var amplitude=0.5; var total=0.0; for(var octave=0;octave<4;octave++){total += valueNoise(p)*amplitude;p=p*2.03+vec3<f32>(17.1,9.2,13.7);amplitude*=0.5;} return total; }
@compute @workgroup_size(4,4,4) fn cloudMain(@builtin(global_invocation_id) id: vec3<u32>) { let dims=vec3<u32>(params.dimensionsTime.xyz); if(any(id>=dims)){return;} let uvw=(vec3<f32>(id)+0.5)/vec3<f32>(dims); let wind=vec3<f32>(params.windCoverage.x,0.0,params.windCoverage.y)*params.dimensionsTime.w*0.001; let base=fbm(uvw*params.shape.x+wind); let detail=fbm(uvw*params.shape.y-wind*1.7); let heightProfile=smoothstep(0.0,params.layer.x,uvw.y)*(1.0-smoothstep(params.layer.y,1.0,uvw.y)); let threshold=1.0-params.windCoverage.z; let humidity=mix(0.65,1.1,params.windCoverage.w); let shaped=(base*humidity-threshold)*params.shape.z-detail*params.shape.w; let stormBoost=mix(1.0,1.7,params.layer.z); let density=clamp(shaped*heightProfile*stormBoost,0.0,1.0); textureStore(cloudDensity,vec3<i32>(id),vec4<f32>(density,0.0,0.0,1.0)); }
`;

class GPUCloudVolume {
    constructor(deviceOrRenderer, options = {}) {
        this.device = deviceOrRenderer && deviceOrRenderer.device ? deviceOrRenderer.device : deviceOrRenderer;
        if (!this.device) throw new Error("GPUCloudVolume requires a WebGPU device or renderer");
        this.width = Math.max(4, Math.min(256, options.width | 0 || 64));
        this.height = Math.max(4, Math.min(256, options.height | 0 || 32));
        this.depth = Math.max(4, Math.min(256, options.depth | 0 || 64));
        this.baseScale = Number(options.baseScale) || 4;
        this.detailScale = Number(options.detailScale) || 15;
        this.density = options.density === undefined ? 1.8 : Number(options.density);
        this.erosion = options.erosion === undefined ? .35 : Number(options.erosion);
        this.seed = options.seed === undefined ? 1717 : options.seed | 0;
        this.disposed = false;
        this.parameterBuffer = this.device.createBuffer({ size: 64, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        this.texture = this.device.createTexture({ size: [ this.width, this.height, this.depth ], dimension: "3d", format: "r32float", usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC });
        this.view = this.texture.createView({ dimension: "3d" });
        this.module = this.device.createShaderModule({ code: gpuCloudVolumeWGSL });
        this.pipeline = this.device.createComputePipeline({ layout: "auto", compute: { module: this.module, entryPoint: "cloudMain" } });
        this.bindGroup = this.device.createBindGroup({ layout: this.pipeline.getBindGroupLayout(0), entries: [ { binding: 0, resource: { buffer: this.parameterBuffer } }, { binding: 1, resource: this.view } ] });
        this.stats = { updates: 0, voxelsGenerated: 0, dispatches: 0, uploadedBytes: 0 };
        this.lastState = null;
    }
    assertAlive() { if (this.disposed) throw new Error("GPUCloudVolume has been disposed"); }
    update(weather, options = {}) {
        this.assertAlive();
        const state = weather && typeof weather.sample === "function" ? weather.sample(options.position) : weather || {};
        const time = options.time === undefined ? weather && weather.time || 0 : Number(options.time) || 0;
        const windX = Number(state.windX) || 0, windZ = Number(state.windZ) || 0;
        const data = new Float32Array([ this.width, this.height, this.depth, time, windX, windZ, Math.max(0, Math.min(1, Number(state.coverage) || 0)), Math.max(0, Math.min(1, Number(state.humidity) || 0)), this.baseScale, this.detailScale, this.density, this.erosion, .18, .72, Math.max(0, Math.min(1, Number(state.storm) || 0)), this.seed ]);
        this.device.queue.writeBuffer(this.parameterBuffer, 0, data);
        const encoder = options.encoder || this.device.createCommandEncoder(), pass = encoder.beginComputePass();
        pass.setPipeline(this.pipeline); pass.setBindGroup(0, this.bindGroup); pass.dispatchWorkgroups(Math.ceil(this.width / 4), Math.ceil(this.height / 4), Math.ceil(this.depth / 4)); pass.end();
        if (!options.encoder) this.device.queue.submit([ encoder.finish() ]);
        this.lastState = { time, windX, windZ, coverage: data[6], humidity: data[7], storm: data[14] };
        this.stats.updates++; this.stats.dispatches++; this.stats.voxelsGenerated += this.width * this.height * this.depth; this.stats.uploadedBytes += data.byteLength;
        return this;
    }
    samplingWGSL(group = 0, binding = 0, name = "sampleCloudDensity") {
        return `@group(${group}) @binding(${binding}) var cloudVolumeTexture:texture_3d<f32>;fn ${name}(uvw:vec3<f32>)->f32{let dims=textureDimensions(cloudVolumeTexture);let p=vec3<i32>(clamp(uvw,vec3<f32>(0.0),vec3<f32>(0.999999))*vec3<f32>(dims));return textureLoad(cloudVolumeTexture,p,0).r;}fn marchCloudVolume(rayOrigin:vec3<f32>,rayDirection:vec3<f32>,stepLength:f32,steps:u32)->vec2<f32>{var transmittance=1.0;var light=0.0;for(var i=0u;i<steps;i++){let p=rayOrigin+rayDirection*(f32(i)+0.5)*stepLength;let density=${name}(p);let extinction=density*stepLength;light+=transmittance*density*stepLength;transmittance*=exp(-extinction);if(transmittance<0.01){break;}}return vec2<f32>(light,transmittance);}`;
    }
    bindings() { this.assertAlive(); return { texture: this.view, dimensions: [ this.width, this.height, this.depth ], format: "r32float" }; }
    async readDensity(x, y, z) {
        this.assertAlive();
        const buffer = this.device.createBuffer({ size: 256, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), encoder = this.device.createCommandEncoder();
        encoder.copyTextureToBuffer({ texture: this.texture, origin: [ x, y, z ] }, { buffer, bytesPerRow: 256, rowsPerImage: 1 }, [ 1, 1, 1 ]); this.device.queue.submit([ encoder.finish() ]);
        await buffer.mapAsync(GPUMapMode.READ); const value = new Float32Array(buffer.getMappedRange(), 0, 1)[0]; buffer.unmap(); buffer.destroy(); return value;
    }
    report() { return { dimensions: [ this.width, this.height, this.depth ], lastState: this.lastState && Object.assign({}, this.lastState), stats: Object.assign({}, this.stats), limitations: { clouds: "Procedural density volume only. Lighting integration, temporal reconstruction, cloud shadows, and precipitation rendering are separate passes." } }; }
    dispose() { if (this.disposed) return this; this.disposed = true; this.texture.destroy(); this.parameterBuffer.destroy(); this.texture = this.view = this.parameterBuffer = this.bindGroup = this.pipeline = this.module = null; return this; }
}

export { GPUCloudVolume, gpuCloudVolumeWGSL };
