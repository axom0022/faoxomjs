import { Matrix4 } from "../math/index.js";

const radianceCascadeInjectWGSL = `
struct Uniforms {
    centerExtent: vec4<f32>,
    settings: vec4<f32>,
    counts: vec4<u32>,
};
struct EmissiveTriangle {
    v0Area: vec4<f32>,
    v1: vec4<f32>,
    v2: vec4<f32>,
    radiance: vec4<f32>,
};
@group(0) @binding(0) var<uniform> uniforms: Uniforms;
@group(0) @binding(1) var<storage, read> triangles: array<EmissiveTriangle>;
@group(0) @binding(2) var outputVolume: texture_storage_3d<rgba16float, write>;
@group(0) @binding(3) var outputDirectionX: texture_storage_3d<rgba16float, write>;
@group(0) @binding(4) var outputDirectionY: texture_storage_3d<rgba16float, write>;
@group(0) @binding(5) var outputDirectionZ: texture_storage_3d<rgba16float, write>;

@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) invocation: vec3<u32>) {
    let resolution = uniforms.counts.x;
    if (any(invocation >= vec3<u32>(resolution))) { return; }
    let local = (vec3<f32>(invocation) + 0.5) / f32(resolution) * 2.0 - 1.0;
    let world = uniforms.centerExtent.xyz + local * uniforms.centerExtent.w;
    var result = vec3<f32>(0.0);
    var directionalX = vec3<f32>(0.0);
    var directionalY = vec3<f32>(0.0);
    var directionalZ = vec3<f32>(0.0);
    for (var index = 0u; index < uniforms.counts.y; index++) {
        let triangle = triangles[index];
        let centroid = (triangle.v0Area.xyz + triangle.v1.xyz + triangle.v2.xyz) / 3.0;
        let edgeA = triangle.v1.xyz - triangle.v0Area.xyz;
        let edgeB = triangle.v2.xyz - triangle.v0Area.xyz;
        let normal = normalize(cross(edgeA, edgeB));
        let delta = world - centroid;
        let distanceSquared = max(dot(delta, delta), uniforms.settings.x);
        let direction = delta * inverseSqrt(distanceSquared);
        let facing = select(max(dot(normal, direction), 0.0), abs(dot(normal, direction)), triangle.radiance.w < 0.0);
        let intensity = abs(triangle.radiance.w);
        let rangeWeight = max(0.0, 1.0 - sqrt(distanceSquared) / max(uniforms.settings.y, 0.0001));
        let energy = triangle.radiance.rgb * intensity * triangle.v0Area.w * facing * rangeWeight / distanceSquared;
        result += energy;
        directionalX += energy * direction.x;
        directionalY += energy * direction.y;
        directionalZ += energy * direction.z;
    }
    result = min(result * uniforms.settings.z, vec3<f32>(uniforms.settings.w));
    let maximum = vec3<f32>(uniforms.settings.w);
    textureStore(outputVolume, vec3<i32>(invocation), vec4<f32>(result, 1.0));
    textureStore(outputDirectionX, vec3<i32>(invocation), vec4<f32>(clamp(directionalX * uniforms.settings.z, -maximum, maximum), 0.0));
    textureStore(outputDirectionY, vec3<i32>(invocation), vec4<f32>(clamp(directionalY * uniforms.settings.z, -maximum, maximum), 0.0));
    textureStore(outputDirectionZ, vec3<i32>(invocation), vec4<f32>(clamp(directionalZ * uniforms.settings.z, -maximum, maximum), 0.0));
}`;

class RadianceCascadeGI {
    constructor(deviceOrRenderer, options = {}) {
        this.device = deviceOrRenderer && deviceOrRenderer.device ? deviceOrRenderer.device : deviceOrRenderer;
        if (!this.device) throw new Error("RadianceCascadeGI requires a WebGPU device or renderer");
        this.cascadeCount = Math.max(1, Math.min(4, options.cascadeCount || 3));
        this.resolution = Math.max(4, Math.min(64, options.resolution || 16));
        this.baseExtent = Math.max(0.01, options.baseExtent || 8);
        this.extentScale = Math.max(1.25, options.extentScale || 4);
        this.maxTriangles = Math.max(1, options.maxTriangles || 256);
        this.intensity = options.intensity === undefined ? 1 : options.intensity;
        this.maxRadiance = options.maxRadiance || 65504;
        this.minimumDistanceSquared = options.minimumDistanceSquared || 0.01;
        this.updateInterval = Math.max(1, options.updateInterval || 1);
        this.center = [0, 0, 0]; this.inversematrix=new Matrix4; this.triangleCount = 0; this.triangleData = null; this.pipeline = null; this.disposed = false;
        const B = typeof GPUBufferUsage !== "undefined" ? GPUBufferUsage : {};
        this.triangleBuffer = this.device.createBuffer({ size: this.maxTriangles * 64, usage: (B.STORAGE || 128) | (B.COPY_DST || 8) });
        this.uniformBuffers = Array.from({ length: this.cascadeCount }, () => this.device.createBuffer({ size: 48, usage: (B.UNIFORM || 64) | (B.COPY_DST || 8) }));
        this.uniformData = Array.from({ length: this.cascadeCount }, () => { const zaubuffer=new ArrayBuffer(48);return{buffer:zaubuffer,f:new Float32Array(zaubuffer),u:new Uint32Array(zaubuffer)}; });
        this.textures = []; this.views = []; this.directionalTextures = []; this.directionalViews = []; this.bindGroups = [];
        this.stats = { calls: 0, frames: 0, skipped: 0, cascades: this.cascadeCount, resolution: this.resolution, triangles: 0, voxelsUpdated: 0, uploads: 0, uploadedBytes: 0 };
        this.createTextures();
    }
    assertAlive() { if (this.disposed) throw new Error("RadianceCascadeGI has been disposed"); }
    createTextures() {
        const T = typeof GPUTextureUsage !== "undefined" ? GPUTextureUsage : {};
        for (const texture of [...this.textures, ...this.directionalTextures]) if (texture && texture.destroy) texture.destroy();
        this.textures = []; this.views = []; this.directionalTextures = []; this.directionalViews = [];
        for (let cascade = 0; cascade < this.cascadeCount; cascade++) { const zaudescriptor={ size: [this.resolution, this.resolution, this.resolution], dimension: "3d", format: "rgba16float", usage: (T.STORAGE_BINDING || 8) | (T.TEXTURE_BINDING || 4) | (T.COPY_SRC || 1) },texture = this.device.createTexture(zaudescriptor), zauviews=[];this.textures.push(texture);this.views.push(texture.createView({ dimension: "3d" }));for(let zauaxis=0;zauaxis<3;zauaxis++){const zaudirectional=this.device.createTexture(zaudescriptor);this.directionalTextures.push(zaudirectional);zauviews.push(zaudirectional.createView({dimension:"3d"}));}this.directionalViews.push(zauviews); }
        this.bindGroups = [];
    }
    configure(center) {
        this.assertAlive(); const source = center && center.x !== undefined ? [center.x, center.y, center.z] : center || [0, 0, 0], cell = this.baseExtent * 2 / this.resolution;
        this.center = source.map(value => Math.round(Number(value || 0) / cell) * cell); return this;
    }
    uploadEmissiveMeshes(meshes) {
        this.assertAlive(); const records = [];
        for (const mesh of meshes || []) {
            const positions = mesh.positions || mesh.position || (mesh.geometry && mesh.geometry.positions), indices = mesh.indices || (mesh.geometry && mesh.geometry.indices), colorValue = mesh.emissive || mesh.color || [1, 1, 1], color = colorValue.r !== undefined ? [colorValue.r, colorValue.g, colorValue.b] : colorValue, intensity = (mesh.intensity === undefined ? 1 : mesh.intensity) * (mesh.twoSided === false ? 1 : -1);
            if (!positions || !indices) continue;
            for (let triangle = 0; triangle + 2 < indices.length && records.length < this.maxTriangles; triangle += 3) {
                const vertices = [indices[triangle], indices[triangle + 1], indices[triangle + 2]].map(index => [positions[index*3], positions[index*3+1], positions[index*3+2]]);
                const ax=vertices[1][0]-vertices[0][0],ay=vertices[1][1]-vertices[0][1],az=vertices[1][2]-vertices[0][2],bx=vertices[2][0]-vertices[0][0],by=vertices[2][1]-vertices[0][1],bz=vertices[2][2]-vertices[0][2],cx=ay*bz-az*by,cy=az*bx-ax*bz,cz=ax*by-ay*bx,area=Math.hypot(cx,cy,cz)*0.5;
                if (area > 0) records.push({ vertices, area, color, intensity });
            }
        }
        const data = new Float32Array(Math.max(16, records.length * 16));
        for (let index=0;index<records.length;index++){const record=records[index],offset=index*16;data.set(record.vertices[0],offset);data[offset+3]=record.area;data.set(record.vertices[1],offset+4);data.set(record.vertices[2],offset+8);data.set(record.color,offset+12);data[offset+15]=record.intensity;}
        this.triangleCount=records.length;this.triangleData=data;if(records.length)this.device.queue.writeBuffer(this.triangleBuffer,0,data.subarray(0,records.length*16));this.stats.triangles=records.length;this.stats.uploads++;this.stats.uploadedBytes+=records.length*64;return this;
    }
    ensurePipeline() { if (!this.pipeline) this.pipeline=this.device.createComputePipeline({layout:"auto",compute:{module:this.device.createShaderModule({code:radianceCascadeInjectWGSL}),entryPoint:"main"}}); }
    extent(cascade) { return this.baseExtent * Math.pow(this.extentScale, cascade); }
    encode(encoder) {
        this.assertAlive(); this.stats.calls++; if ((this.stats.calls - 1) % Math.max(1, this.updateInterval | 0) !== 0) { this.stats.skipped++; return this; } this.ensurePipeline();
        for(let cascade=0;cascade<this.cascadeCount;cascade++){const extent=this.extent(cascade),zauuniform=this.uniformData[cascade],data=zauuniform.buffer,f=zauuniform.f,u=zauuniform.u;f[0]=this.center[0];f[1]=this.center[1];f[2]=this.center[2];f[3]=extent;f[4]=this.minimumDistanceSquared;f[5]=extent*2;f[6]=this.intensity;f[7]=this.maxRadiance;u[8]=this.resolution;u[9]=this.triangleCount;u[10]=cascade;this.device.queue.writeBuffer(this.uniformBuffers[cascade],0,data);if(!this.bindGroups[cascade])this.bindGroups[cascade]=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.uniformBuffers[cascade]}},{binding:1,resource:{buffer:this.triangleBuffer}},{binding:2,resource:this.views[cascade]},{binding:3,resource:this.directionalViews[cascade][0]},{binding:4,resource:this.directionalViews[cascade][1]},{binding:5,resource:this.directionalViews[cascade][2]}]});const pass=encoder.beginComputePass({label:`Radiance cascade ${cascade}`});pass.setPipeline(this.pipeline);pass.setBindGroup(0,this.bindGroups[cascade]);pass.dispatchWorkgroups(Math.ceil(this.resolution/4),Math.ceil(this.resolution/4),Math.ceil(this.resolution/4));pass.end();}
        this.stats.frames++;this.stats.voxelsUpdated+=this.cascadeCount*this.resolution*this.resolution*this.resolution;return this;
    }
    execute(){const encoder=this.device.createCommandEncoder({label:"Radiance cascades"});this.encode(encoder);this.device.queue.submit([encoder.finish()]);return this;}
    sampleWGSL(group=0,firstBinding=0,name="sampleRadianceCascade") {
        const declarations=this.views.map((_,index)=>`@group(${group}) @binding(${firstBinding+index}) var radianceCascade${index}: texture_3d<f32>;`).join(" ");
        const branches=this.views.map((_,index)=>`if (distanceToCenter <= ${this.extent(index).toFixed(8)}) { let uvw = (world - vec3<f32>(${this.center.join(",")})) / ${(this.extent(index)*2).toFixed(8)} + 0.5; return textureSampleLevel(radianceCascade${index}, radianceCascadeSampler, clamp(uvw, vec3<f32>(0.0), vec3<f32>(1.0)), 0.0).rgb; }`).join(" ");
        return `${declarations} @group(${group}) @binding(${firstBinding+this.cascadeCount}) var radianceCascadeSampler: sampler; fn ${name}(world: vec3<f32>) -> vec3<f32> { let distanceToCenter = length(world - vec3<f32>(${this.center.join(",")})); ${branches} return vec3<f32>(0.0); }`;
    }
    directionalSampleWGSL(group=0,firstBinding=0,name="sampleDirectionalRadianceCascade") { const zaudeclarations=this.views.map((_,zauindex)=>`@group(${group}) @binding(${firstBinding+zauindex*4}) var directionalCascadeBase${zauindex}: texture_3d<f32>; @group(${group}) @binding(${firstBinding+zauindex*4+1}) var directionalCascadeX${zauindex}: texture_3d<f32>; @group(${group}) @binding(${firstBinding+zauindex*4+2}) var directionalCascadeY${zauindex}: texture_3d<f32>; @group(${group}) @binding(${firstBinding+zauindex*4+3}) var directionalCascadeZ${zauindex}: texture_3d<f32>;`).join(" "),zaubranches=this.views.map((_,zauindex)=>`if(distanceToCenter<=${this.extent(zauindex).toFixed(8)}){let uvw=(world-vec3<f32>(${this.center.join(",")}))/${(this.extent(zauindex)*2).toFixed(8)}+0.5;let coordinates=clamp(uvw,vec3<f32>(0.0),vec3<f32>(1.0));let base=textureSampleLevel(directionalCascadeBase${zauindex},directionalCascadeSampler,coordinates,0.0).rgb;let moment=textureSampleLevel(directionalCascadeX${zauindex},directionalCascadeSampler,coordinates,0.0).rgb*normal.x+textureSampleLevel(directionalCascadeY${zauindex},directionalCascadeSampler,coordinates,0.0).rgb*normal.y+textureSampleLevel(directionalCascadeZ${zauindex},directionalCascadeSampler,coordinates,0.0).rgb*normal.z;return max(vec3<f32>(0.0),base-moment*3.0);}`).join(" ");return `${zaudeclarations} @group(${group}) @binding(${firstBinding+this.cascadeCount*4}) var directionalCascadeSampler: sampler; fn ${name}(world: vec3<f32>, normal: vec3<f32>) -> vec3<f32> { let distanceToCenter=length(world-vec3<f32>(${this.center.join(",")}));${zaubranches}return vec3<f32>(0.0);}`; }
    screenWGSL() { const declarations=this.views.map((_,index)=>`@group(0) @binding(${2+index}) var cascade${index}: texture_3d<f32>;`).join(" "), branches=this.views.map((_,index)=>`if(distanceToCenter<=uniforms.extents[${index}]){let uvw=(world-uniforms.center.xyz)/(uniforms.extents[${index}]*2.0)+0.5;radiance=textureSampleLevel(cascade${index},linearSampler,clamp(uvw,vec3<f32>(0.0),vec3<f32>(1.0)),0.0).rgb;break;}`).join(" "); return `struct ScreenUniforms { inverseViewProjection: mat4x4<f32>, center: vec4<f32>, extents: vec4<f32>, dimensions: vec4<u32> }; @group(0) @binding(0) var<uniform> uniforms: ScreenUniforms; @group(0) @binding(1) var depthTexture: texture_depth_2d; ${declarations} @group(0) @binding(${2+this.cascadeCount}) var linearSampler: sampler; @group(0) @binding(${3+this.cascadeCount}) var outputTexture: texture_storage_2d<rgba16float,write>; @compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) id: vec3<u32>){if(id.x>=uniforms.dimensions.x||id.y>=uniforms.dimensions.y){return;}let depth=textureLoad(depthTexture,vec2<i32>(id.xy),0);if(depth>=0.999999){textureStore(outputTexture,vec2<i32>(id.xy),vec4<f32>(0.0));return;}let uv=(vec2<f32>(id.xy)+0.5)/vec2<f32>(uniforms.dimensions.xy);let clip=vec4<f32>(uv.x*2.0-1.0,1.0-uv.y*2.0,depth,1.0);let projected=uniforms.inverseViewProjection*clip;let world=projected.xyz/projected.w;let distanceToCenter=length(world-uniforms.center.xyz);var radiance=vec3<f32>(0.0);loop{${branches}break;}textureStore(outputTexture,vec2<i32>(id.xy),vec4<f32>(radiance,1.0));}`; }
    resizeScreen(width,height){width=Math.max(1,width|0);height=Math.max(1,height|0);if(this.screenTexture&&this.screenWidth===width&&this.screenHeight===height)return this;if(this.screenTexture)this.screenTexture.destroy();const T=typeof GPUTextureUsage!=="undefined"?GPUTextureUsage:{};this.screenTexture=this.device.createTexture({size:[width,height],format:"rgba16float",usage:(T.STORAGE_BINDING||8)|(T.TEXTURE_BINDING||4)|(T.COPY_SRC||1)});this.screenView=this.screenTexture.createView();this.screenWidth=width;this.screenHeight=height;this.screenbind=null;return this;}
    encodeScreen(encoder,inputs,camera,options={}){this.assertAlive();if(!inputs.depthView)throw new Error("RadianceCascadeGI screen resolve requires depthView");this.resizeScreen(options.width||inputs.width,options.height||inputs.height);if(!this.screenPipeline){this.screenPipeline=this.device.createComputePipeline({layout:"auto",compute:{module:this.device.createShaderModule({code:this.screenWGSL()}),entryPoint:"main"}});this.screenUniform=this.device.createBuffer({size:112,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});this.screenuniformdata=new ArrayBuffer(112);this.screenuniformfloats=new Float32Array(this.screenuniformdata);this.screenuniformuints=new Uint32Array(this.screenuniformdata);this.screenSampler=this.device.createSampler({magFilter:"linear",minFilter:"linear"});}const inverse=this.inversematrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).invert(),data=this.screenuniformdata,f=this.screenuniformfloats,u=this.screenuniformuints;f.set(inverse.elements,0);f.set([...this.center,0],16);for(let index=0;index<this.cascadeCount;index++)f[20+index]=this.extent(index);u[24]=this.screenWidth;u[25]=this.screenHeight;this.device.queue.writeBuffer(this.screenUniform,0,data);if(!this.screenbind||this.screendepth!==inputs.depthView){const zauentries=[{binding:0,resource:{buffer:this.screenUniform}},{binding:1,resource:inputs.depthView},...this.views.map((view,index)=>({binding:2+index,resource:view})),{binding:2+this.cascadeCount,resource:this.screenSampler},{binding:3+this.cascadeCount,resource:this.screenView}];this.screenbind=this.device.createBindGroup({layout:this.screenPipeline.getBindGroupLayout(0),entries:zauentries});this.screendepth=inputs.depthView;}const bind=this.screenbind,pass=encoder.beginComputePass({label:"radiance cascade screen fallback"});pass.setPipeline(this.screenPipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(this.screenWidth/8),Math.ceil(this.screenHeight/8));pass.end();this.stats.screenResolves=(this.stats.screenResolves||0)+1;return this;}
    bindings(){return{cascades:this.views,textures:this.textures,directionalCascades:this.directionalViews,directionalTextures:this.directionalTextures,center:[...this.center],extents:Array.from({length:this.cascadeCount},(_,index)=>this.extent(index)),diffuseFallbackView:this.screenView,diffuseFallbackTexture:this.screenTexture};}
    report(){return{center:[...this.center],cascadeCount:this.cascadeCount,resolution:this.resolution,screenWidth:this.screenWidth||0,screenHeight:this.screenHeight||0,extents:Array.from({length:this.cascadeCount},(_,index)=>this.extent(index)),directionalBasis:"L1 RGB radiance moments",stats:{...this.stats}};}
    dispose(){if(this.disposed)return this;this.disposed=true;for(const buffer of [this.triangleBuffer,...this.uniformBuffers])if(buffer&&buffer.destroy)buffer.destroy();for(const texture of [...this.textures,...this.directionalTextures,this.screenTexture])if(texture&&texture.destroy)texture.destroy();if(this.screenUniform&&this.screenUniform.destroy)this.screenUniform.destroy();this.pipeline=this.screenPipeline=this.screenView=null;this.bindGroups=[];return this;}
}

export { RadianceCascadeGI, radianceCascadeInjectWGSL };
