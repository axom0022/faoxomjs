const virtualShadowAlphaCasterWGSL=`
struct PageUniform { pageProjection: mat4x4<f32> };
struct CasterUniform { model: mat4x4<f32>, alpha: vec4<f32> };
@group(0) @binding(0) var<uniform> page: PageUniform;
@group(1) @binding(0) var<uniform> caster: CasterUniform;
@group(1) @binding(1) var alphaTexture: texture_2d<f32>;
@group(1) @binding(2) var alphaSampler: sampler;
struct VertexOutput { @builtin(position) position: vec4<f32>, @location(0) uv: vec2<f32> };
@vertex fn vertexMain(@location(0) position: vec3<f32>, @location(1) uv: vec2<f32>) -> VertexOutput {
  var output: VertexOutput;
  output.position = page.pageProjection * caster.model * vec4<f32>(position, 1.0);
  output.position.z = output.position.z * 0.5 + output.position.w * 0.5;
  output.uv = uv;
  return output;
}
fn noise(pixel: vec2<f32>, seed: f32) -> f32 {
  return fract(sin(dot(pixel + vec2<f32>(seed, seed * 1.618), vec2<f32>(12.9898, 78.233))) * 43758.5453);
}
@fragment fn fragmentMain(input: VertexOutput) {
  let sampled = textureSample(alphaTexture, alphaSampler, input.uv).a * caster.alpha.y;
  if (caster.alpha.z > 0.5) {
    if (sampled <= noise(input.position.xy, caster.alpha.w)) { discard; }
  } else if (sampled < caster.alpha.x) { discard; }
}`;

function alphaCoverage(alpha,opacity=1,threshold=.5,stochastic=false,x=0,y=0,seed=0){const value=Math.max(0,Math.min(1,alpha*opacity));if(!stochastic)return value>=threshold;const noise=Math.sin((x+seed)*12.9898+(y+seed*1.618)*78.233)*43758.5453,fraction=noise-Math.floor(noise);return value>fraction;}

class VirtualShadowAlphaCasterPipeline {
  constructor(deviceOrRenderer,options={}){this.device=deviceOrRenderer&&deviceOrRenderer.device?deviceOrRenderer.device:deviceOrRenderer;if(!this.device)throw new Error("VirtualShadowAlphaCasterPipeline requires a WebGPU device or renderer");this.casters=[];this.pipeline=null;this.fallbackTexture=null;this.fallbackView=null;this.fallbackSampler=null;this.stats={casters:0,uploads:0,draws:0,cutoutDraws:0,stochasticDraws:0,skipped:0};this.defaultThreshold=options.alphaTest===undefined?.5:options.alphaTest;this.defaultStochastic=options.stochastic===true;}
  add(object,options={}){if(!object)throw new TypeError("Alpha shadow caster requires an object");if(this.casters.some(entry=>entry.object===object))return this;this.casters.push({object,options:{...options},record:null,uniform:null,bind:null,texture:null,sampler:null});this.stats.casters=this.casters.length;return this;}
  remove(object){const index=this.casters.findIndex(entry=>entry.object===object);if(index<0)return false;this.disposeEntry(this.casters[index]);this.casters.splice(index,1);this.stats.casters=this.casters.length;return true;}
  ensureFallback(){if(this.fallbackTexture)return;const T=typeof GPUTextureUsage!=="undefined"?GPUTextureUsage:{TEXTURE_BINDING:4,COPY_DST:2};this.fallbackTexture=this.device.createTexture({size:[1,1],format:"rgba8unorm",usage:T.TEXTURE_BINDING|T.COPY_DST});this.fallbackView=this.fallbackTexture.createView();this.fallbackSampler=this.device.createSampler({magFilter:"linear",minFilter:"linear",addressModeU:"repeat",addressModeV:"repeat"});this.device.queue.writeTexture({texture:this.fallbackTexture},new Uint8Array([255,255,255,255]),{bytesPerRow:4},[1,1]);}
  ensurePipeline(){if(this.pipeline)return;const module=this.device.createShaderModule({code:virtualShadowAlphaCasterWGSL});this.pipeline=this.device.createRenderPipeline({layout:"auto",vertex:{module,entryPoint:"vertexMain",buffers:[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:8,attributes:[{shaderLocation:1,offset:0,format:"float32x2"}]}]},fragment:{module,entryPoint:"fragmentMain",targets:[]},primitive:{topology:"triangle-list",cullMode:"back"},depthStencil:{format:"depth32float",depthWriteEnabled:true,depthCompare:"less"}});this.ensureFallback();}
  geometry(entry){const object=entry.object,geometry=object.geometry||object;if(!geometry||!geometry.attributes||!geometry.attributes.position||!geometry.attributes.uv)return null;const version=geometry.version||0;if(entry.record&&entry.record.version===version)return entry.record;if(entry.record)this.disposeRecord(entry.record);const positions=geometry.attributes.position.array||geometry.attributes.position,uvs=geometry.attributes.uv.array||geometry.attributes.uv,sourceIndices=geometry.index&&(geometry.index.array||geometry.index),B=typeof GPUBufferUsage!=="undefined"?GPUBufferUsage:{VERTEX:32,INDEX:16,COPY_DST:8},position=this.device.createBuffer({size:Math.max(16,positions.byteLength),usage:B.VERTEX|B.COPY_DST}),uv=this.device.createBuffer({size:Math.max(16,uvs.byteLength),usage:B.VERTEX|B.COPY_DST});this.device.queue.writeBuffer(position,0,positions);this.device.queue.writeBuffer(uv,0,uvs);let index=null,indices=sourceIndices;if(indices){indices=indices instanceof Uint32Array?indices:new Uint32Array(indices);index=this.device.createBuffer({size:Math.max(16,indices.byteLength),usage:B.INDEX|B.COPY_DST});this.device.queue.writeBuffer(index,0,indices);}entry.record={version,position,uv,index,indexed:!!index,count:indices?indices.length:positions.length/3};entry.bind=null;this.stats.uploads++;return entry.record;}
  resources(entry){const options=entry.options,material=entry.object.material||{},texture=options.alphaView||material.alphaMap&&material.alphaMap.gpuView||material.map&&material.map.gpuView||this.fallbackView,sampler=options.sampler||material.alphaMap&&material.alphaMap.gpuSampler||material.map&&material.map.gpuSampler||this.fallbackSampler;if(!entry.uniform){const B=typeof GPUBufferUsage!=="undefined"?GPUBufferUsage:{UNIFORM:64,COPY_DST:8};entry.uniform=this.device.createBuffer({size:80,usage:B.UNIFORM|B.COPY_DST});}if(!entry.bind||entry.texture!==texture||entry.sampler!==sampler){entry.texture=texture;entry.sampler=sampler;entry.bind=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(1),entries:[{binding:0,resource:{buffer:entry.uniform}},{binding:1,resource:texture},{binding:2,resource:sampler}]});}return entry.bind;}
  encode(pass,context={}){this.ensurePipeline();const pageBind=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:context.pageUniform}}]});for(const entry of this.casters){const record=this.geometry(entry);if(!record){this.stats.skipped++;continue;}const object=entry.object,material=object.material||{},options=entry.options,matrix=object.matrixWorld||object.matrix,values=new Float32Array(20);values.set(matrix&&matrix.elements||matrix||[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],0);const threshold=options.alphaTest===undefined?(material.alphaTest===undefined?this.defaultThreshold:material.alphaTest):options.alphaTest,opacity=options.opacity===undefined?(material.opacity===undefined?1:material.opacity):options.opacity,stochastic=options.stochastic===undefined?this.defaultStochastic:options.stochastic;values[16]=threshold;values[17]=opacity;values[18]=stochastic?1:0;values[19]=(options.seed||0)+(context.frame||0);this.device.queue.writeBuffer(entry.uniform||this.resources(entry)&&entry.uniform,0,values);const bind=this.resources(entry);pass.setPipeline(this.pipeline);pass.setBindGroup(0,pageBind);pass.setBindGroup(1,bind);pass.setVertexBuffer(0,record.position);pass.setVertexBuffer(1,record.uv);if(record.index){pass.setIndexBuffer(record.index,"uint32");pass.drawIndexed(record.count);}else pass.draw(record.count);this.stats.draws++;if(stochastic)this.stats.stochasticDraws++;else this.stats.cutoutDraws++;}return this;}
  disposeRecord(record){for(const resource of [record.position,record.uv,record.index])if(resource&&resource.destroy)resource.destroy();}
  disposeEntry(entry){if(entry.record)this.disposeRecord(entry.record);if(entry.uniform&&entry.uniform.destroy)entry.uniform.destroy();entry.record=entry.uniform=entry.bind=null;}
  report(){return{casters:this.casters.length,defaultThreshold:this.defaultThreshold,defaultStochastic:this.defaultStochastic,stats:{...this.stats},limitations:{translucency:"Stochastic alpha coverage controls depth occupancy; use VirtualShadowTransmittanceAtlas alongside it for depth-aware colored transmission."}};}
  dispose(){for(const entry of this.casters)this.disposeEntry(entry);this.casters.length=0;if(this.fallbackTexture&&this.fallbackTexture.destroy)this.fallbackTexture.destroy();this.fallbackTexture=this.fallbackView=this.fallbackSampler=this.pipeline=null;return this;}
}

export { VirtualShadowAlphaCasterPipeline, alphaCoverage, virtualShadowAlphaCasterWGSL };
