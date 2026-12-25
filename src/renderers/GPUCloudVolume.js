const gpuCloudVolumeWGSL = `
struct CloudParams { dimensionsTime: vec4<f32>, windCoverage: vec4<f32>, shape: vec4<f32>, layer: vec4<f32> };
@group(0) @binding(0) var<uniform> params: CloudParams;
@group(0) @binding(1) var cloudDensity: texture_storage_3d<r32float, write>;
fn hash3(p: vec3<i32>) -> f32 { var n = (u32(p.x) * 73856093u) ^ (u32(p.y) * 19349663u) ^ (u32(p.z) * 83492791u) ^ u32(params.layer.w); n = (n ^ (n >> 13u)) * 1274126177u; return f32(n ^ (n >> 16u)) / 4294967295.0; }
fn valueNoise(p: vec3<f32>) -> f32 { let i = vec3<i32>(floor(p)); let f = fract(p); let u = f * f * (3.0 - 2.0 * f); var result = 0.0; for(var z=0;z<2;z++){for(var y=0;y<2;y++){for(var x=0;x<2;x++){let corner=vec3<i32>(x,y,z);let weight=mix(vec3<f32>(1.0)-u,u,vec3<f32>(corner));result += hash3(i+corner)*weight.x*weight.y*weight.z;}}} return result; }
fn fbm(p0: vec3<f32>) -> f32 { var p=p0; var amplitude=0.5; var total=0.0; for(var octave=0;octave<4;octave++){total += valueNoise(p)*amplitude;p=p*2.03+vec3<f32>(17.1,9.2,13.7);amplitude*=0.5;} return total; }
@compute @workgroup_size(4,4,4) fn cloudMain(@builtin(global_invocation_id) id: vec3<u32>) { let dims=vec3<u32>(params.dimensionsTime.xyz); if(any(id>=dims)){return;} let uvw=(vec3<f32>(id)+0.5)/vec3<f32>(dims); let wind=vec3<f32>(params.windCoverage.x,0.0,params.windCoverage.y)*params.dimensionsTime.w*0.001; let base=fbm(uvw*params.shape.x+wind); let detail=fbm(uvw*params.shape.y-wind*1.7); let heightProfile=smoothstep(0.0,params.layer.x,uvw.y)*(1.0-smoothstep(params.layer.y,1.0,uvw.y)); let threshold=1.0-params.windCoverage.z; let humidity=mix(0.65,1.1,params.windCoverage.w); let shaped=(base*humidity-threshold)*params.shape.z-detail*params.shape.w; let stormBoost=mix(1.0,1.7,params.layer.z); let density=clamp(shaped*heightProfile*stormBoost,0.0,1.0); textureStore(cloudDensity,vec3<i32>(id),vec4<f32>(density,0.0,0.0,1.0)); }
`;

const gpuCloudLightingWGSL = `
struct LightingParams { dimensions: vec4<u32>, sunDirection: vec4<f32>, sunColor: vec4<f32>, settings: vec4<f32> };
@group(0) @binding(0) var<uniform> lighting: LightingParams;
@group(0) @binding(1) var densityVolume: texture_3d<f32>;
@group(0) @binding(2) var previousLighting: texture_3d<f32>;
@group(0) @binding(3) var outputLighting: texture_storage_3d<rgba16float,write>;
@group(0) @binding(4) var outputShadow: texture_storage_2d<rgba16float,write>;
@group(0) @binding(5) var outputPrecipitation: texture_storage_2d<rgba16float,write>;
fn densityAt(position: vec3<f32>) -> f32 { let dimensions=vec3<f32>(lighting.dimensions.xyz);let coordinate=vec3<i32>(clamp(position,vec3<f32>(0.0),dimensions-1.0));return textureLoad(densityVolume,coordinate,0).r; }
@compute @workgroup_size(4,4,4)
fn main(@builtin(global_invocation_id) id: vec3<u32>) { let dimensions=lighting.dimensions.xyz;if(any(id>=dimensions)){return;}let density=textureLoad(densityVolume,vec3<i32>(id),0).r;let direction=normalize(lighting.sunDirection.xyz);var opticalDepth=0.0;var position=vec3<f32>(id)+0.5;for(var step=0u;step<16u;step++){position+=direction*lighting.settings.x;if(any(position<vec3<f32>(0.0))||any(position>=vec3<f32>(dimensions))){break;}opticalDepth+=densityAt(position)*lighting.settings.x;}let sunTransmission=exp(-opticalDepth*lighting.settings.y);let powder=1.0-exp(-density*lighting.settings.z);let current=vec4<f32>(lighting.sunColor.rgb*lighting.sunColor.w*sunTransmission*powder+density*0.08,density);let previous=textureLoad(previousLighting,vec3<i32>(id),0);let resolved=select(current,mix(current,previous,lighting.settings.w),lighting.dimensions.w!=0u);textureStore(outputLighting,vec3<i32>(id),resolved);if(id.y==0u){var column=0.0;for(var y=0u;y<dimensions.y;y++){column+=textureLoad(densityVolume,vec3<i32>(vec3<u32>(id.x,y,id.z)),0).r;}let normalized=column/f32(dimensions.y);textureStore(outputShadow,vec2<i32>(id.xz),vec4<f32>(exp(-column*lighting.settings.y),0.0,0.0,1.0));textureStore(outputPrecipitation,vec2<i32>(id.xz),vec4<f32>(clamp((normalized-0.35)*lighting.sunDirection.w*3.0,0.0,1.0),0.0,0.0,1.0));}}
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
        this.parameterdata=new Float32Array(16);
        this.lightingbuffer=this.device.createBuffer({size:64,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
        this.lightingdata=new ArrayBuffer(64);this.lightinguints=new Uint32Array(this.lightingdata);this.lightingfloats=new Float32Array(this.lightingdata);
        this.temporalWeight=Math.max(0,Math.min(.98,options.temporalWeight===undefined?.9:options.temporalWeight));
        this.historyvalid=false;this.lightingindex=0;
        this.texture = this.device.createTexture({ size: [ this.width, this.height, this.depth ], dimension: "3d", format: "r32float", usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC });
        this.view = this.texture.createView({ dimension: "3d" });
        const zaulightingusage=GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC;
        this.lightingtextures=[0,1].map(()=>this.device.createTexture({size:[this.width,this.height,this.depth],dimension:"3d",format:"rgba16float",usage:zaulightingusage}));
        this.lightingviews=this.lightingtextures.map(zautexture=>zautexture.createView({dimension:"3d"}));
        this.shadowtexture=this.device.createTexture({size:[this.width,this.depth],format:"rgba16float",usage:zaulightingusage});this.shadowview=this.shadowtexture.createView();
        this.precipitationtexture=this.device.createTexture({size:[this.width,this.depth],format:"rgba16float",usage:zaulightingusage});this.precipitationview=this.precipitationtexture.createView();
        this.module = this.device.createShaderModule({ code: gpuCloudVolumeWGSL });
        this.pipeline = this.device.createComputePipeline({ layout: "auto", compute: { module: this.module, entryPoint: "cloudMain" } });
        this.bindGroup = this.device.createBindGroup({ layout: this.pipeline.getBindGroupLayout(0), entries: [ { binding: 0, resource: { buffer: this.parameterBuffer } }, { binding: 1, resource: this.view } ] });
        this.lightingmodule=this.device.createShaderModule({code:gpuCloudLightingWGSL});this.lightingpipeline=this.device.createComputePipeline({layout:"auto",compute:{module:this.lightingmodule,entryPoint:"main"}});
        this.lightingbindgroups=[0,1].map(zauindex=>this.device.createBindGroup({layout:this.lightingpipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.lightingbuffer}},{binding:1,resource:this.view},{binding:2,resource:this.lightingviews[zauindex]},{binding:3,resource:this.lightingviews[1-zauindex]},{binding:4,resource:this.shadowview},{binding:5,resource:this.precipitationview}]}));
        this.stats = { updates: 0, voxelsGenerated: 0, dispatches: 0, lightingDispatches: 0, shadowPixels: 0, precipitationPixels: 0, uploadedBytes: 0 };
        this.lastState = { time:0, windX:0, windZ:0, coverage:0, humidity:0, storm:0 };
    }
    assertAlive() { if (this.disposed) throw new Error("GPUCloudVolume has been disposed"); }
    update(weather, options = {}) {
        this.assertAlive();
        const state = weather && typeof weather.sample === "function" ? weather.sample(options.position) : weather || {};
        const time = options.time === undefined ? weather && weather.time || 0 : Number(options.time) || 0;
        const windX = Number(state.windX) || 0, windZ = Number(state.windZ) || 0;
        const data=this.parameterdata;data[0]=this.width;data[1]=this.height;data[2]=this.depth;data[3]=time;data[4]=windX;data[5]=windZ;data[6]=Math.max(0,Math.min(1,Number(state.coverage)||0));data[7]=Math.max(0,Math.min(1,Number(state.humidity)||0));data[8]=this.baseScale;data[9]=this.detailScale;data[10]=this.density;data[11]=this.erosion;data[12]=.18;data[13]=.72;data[14]=Math.max(0,Math.min(1,Number(state.storm)||0));data[15]=this.seed;
        this.device.queue.writeBuffer(this.parameterBuffer, 0, data);
        const encoder = options.encoder || this.device.createCommandEncoder(), pass = encoder.beginComputePass();
        pass.setPipeline(this.pipeline); pass.setBindGroup(0, this.bindGroup); pass.dispatchWorkgroups(Math.ceil(this.width / 4), Math.ceil(this.height / 4), Math.ceil(this.depth / 4)); pass.end();
        const zausun=options.sunDirection||state.sunDirection,zausunc=options.sunColor||state.sunColor,zauu=this.lightinguints,zauf=this.lightingfloats;zauu[0]=this.width;zauu[1]=this.height;zauu[2]=this.depth;zauu[3]=this.historyvalid?1:0;zauf[4]=zausun&&zausun.x!==undefined?zausun.x:zausun&&zausun[0]!==undefined?zausun[0]:.4;zauf[5]=zausun&&zausun.y!==undefined?zausun.y:zausun&&zausun[1]!==undefined?zausun[1]:.8;zauf[6]=zausun&&zausun.z!==undefined?zausun.z:zausun&&zausun[2]!==undefined?zausun[2]:.2;zauf[7]=data[14];zauf[8]=zausunc&&zausunc.r!==undefined?zausunc.r:zausunc&&zausunc[0]!==undefined?zausunc[0]:1;zauf[9]=zausunc&&zausunc.g!==undefined?zausunc.g:zausunc&&zausunc[1]!==undefined?zausunc[1]:.95;zauf[10]=zausunc&&zausunc.b!==undefined?zausunc.b:zausunc&&zausunc[2]!==undefined?zausunc[2]:.85;zauf[11]=Math.max(0,Number(options.sunIntensity===undefined?state.sunIntensity===undefined?4:state.sunIntensity:options.sunIntensity));zauf[12]=Math.max(.25,Number(options.lightStep)||1.5);zauf[13]=Math.max(.001,Number(options.extinction)||.18);zauf[14]=Math.max(.001,Number(options.powder)||2);zauf[15]=this.temporalWeight;this.device.queue.writeBuffer(this.lightingbuffer,0,this.lightingdata);const zaulightingpass=encoder.beginComputePass({label:"cloud lighting, shadows, and precipitation"});zaulightingpass.setPipeline(this.lightingpipeline);zaulightingpass.setBindGroup(0,this.lightingbindgroups[this.lightingindex]);zaulightingpass.dispatchWorkgroups(Math.ceil(this.width/4),Math.ceil(this.height/4),Math.ceil(this.depth/4));zaulightingpass.end();this.lightingindex=1-this.lightingindex;this.historyvalid=true;
        if (!options.encoder) this.device.queue.submit([ encoder.finish() ]);
        this.lastState.time=time;this.lastState.windX=windX;this.lastState.windZ=windZ;this.lastState.coverage=data[6];this.lastState.humidity=data[7];this.lastState.storm=data[14];
        this.stats.updates++; this.stats.dispatches+=2; this.stats.lightingDispatches++; this.stats.voxelsGenerated += this.width * this.height * this.depth; this.stats.shadowPixels+=this.width*this.depth;this.stats.precipitationPixels+=this.width*this.depth;this.stats.uploadedBytes += data.byteLength+this.lightingdata.byteLength;
        return this;
    }
    samplingWGSL(group = 0, binding = 0, name = "sampleCloudDensity") {
        return `@group(${group}) @binding(${binding}) var cloudVolumeTexture:texture_3d<f32>;fn ${name}(uvw:vec3<f32>)->f32{let dims=textureDimensions(cloudVolumeTexture);let p=vec3<i32>(clamp(uvw,vec3<f32>(0.0),vec3<f32>(0.999999))*vec3<f32>(dims));return textureLoad(cloudVolumeTexture,p,0).r;}fn marchCloudVolume(rayOrigin:vec3<f32>,rayDirection:vec3<f32>,stepLength:f32,steps:u32)->vec2<f32>{var transmittance=1.0;var light=0.0;for(var i=0u;i<steps;i++){let p=rayOrigin+rayDirection*(f32(i)+0.5)*stepLength;let density=${name}(p);let extinction=density*stepLength;light+=transmittance*density*stepLength;transmittance*=exp(-extinction);if(transmittance<0.01){break;}}return vec2<f32>(light,transmittance);}`;
    }
    weatherSamplingWGSL(group=0,firstBinding=0,name="sampleCloudWeather") { return `struct CloudWeatherSample { scattering: vec3<f32>, density: f32, shadow: f32, precipitation: f32 }; @group(${group}) @binding(${firstBinding}) var litCloudVolume:texture_3d<f32>; @group(${group}) @binding(${firstBinding+1}) var cloudShadowTexture:texture_2d<f32>; @group(${group}) @binding(${firstBinding+2}) var cloudPrecipitationTexture:texture_2d<f32>; @group(${group}) @binding(${firstBinding+3}) var cloudLinearSampler:sampler; fn ${name}(uvw:vec3<f32>)->CloudWeatherSample{let coordinate=clamp(uvw,vec3<f32>(0.0),vec3<f32>(1.0));let cloud=textureSampleLevel(litCloudVolume,cloudLinearSampler,coordinate,0.0);let ground=textureSampleLevel(cloudShadowTexture,cloudLinearSampler,coordinate.xz,0.0).r;let rain=textureSampleLevel(cloudPrecipitationTexture,cloudLinearSampler,coordinate.xz,0.0).r;return CloudWeatherSample(cloud.rgb,cloud.a,ground,rain);}`; }
    bindings() { this.assertAlive(); return { texture: this.view, lighting: this.lightingviews[this.lightingindex], shadow: this.shadowview, precipitation: this.precipitationview, dimensions: [ this.width, this.height, this.depth ], format: "r32float", lightingFormat: "rgba16float", weatherFormat: "rgba16float" }; }
    async readDensity(x, y, z) {
        this.assertAlive();
        const buffer = this.device.createBuffer({ size: 256, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), encoder = this.device.createCommandEncoder();
        encoder.copyTextureToBuffer({ texture: this.texture, origin: [ x, y, z ] }, { buffer, bytesPerRow: 256, rowsPerImage: 1 }, [ 1, 1, 1 ]); this.device.queue.submit([ encoder.finish() ]);
        await buffer.mapAsync(GPUMapMode.READ); const value = new Float32Array(buffer.getMappedRange(), 0, 1)[0]; buffer.unmap(); buffer.destroy(); return value;
    }
    report() { return { dimensions: [ this.width, this.height, this.depth ], lastState: this.lastState && Object.assign({}, this.lastState), lighting: "sun-marched multiple scattering approximation", temporalReconstruction: this.temporalWeight, cloudShadows: true, precipitation: true, stats: Object.assign({}, this.stats) }; }
    dispose() { if (this.disposed) return this; this.disposed = true; for(const zautexture of [this.texture,...this.lightingtextures,this.shadowtexture,this.precipitationtexture])zautexture.destroy(); this.parameterBuffer.destroy();this.lightingbuffer.destroy(); this.texture = this.view = this.parameterBuffer = this.bindGroup = this.pipeline = this.module = this.lightingpipeline = this.lightingmodule = null; return this; }
}

export { GPUCloudVolume, gpuCloudLightingWGSL, gpuCloudVolumeWGSL };
