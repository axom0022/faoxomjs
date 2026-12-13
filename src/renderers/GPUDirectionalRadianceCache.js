import { DirectionalRadianceCache } from "./DirectionalRadianceCache.js";

const gpuDirectionalRadiancePropagationWGSL=`
struct Parameters { resolution: u32, cascade: u32, probeCount: u32, totalProbes: u32, decay: f32, leakThreshold: f32, cellSize: f32, padding: f32 };
@group(0) @binding(0) var<uniform> parameters: Parameters;
@group(0) @binding(1) var<storage, read> coefficientsIn: array<f32>;
@group(0) @binding(2) var<storage, read> validityIn: array<f32>;
@group(0) @binding(3) var<storage, read> distanceIn: array<f32>;
@group(0) @binding(4) var<storage, read_write> coefficientsOut: array<f32>;
@group(0) @binding(5) var<storage, read_write> validityOut: array<f32>;
fn probeIndex(x: u32, y: u32, z: u32) -> u32 { return x + parameters.resolution * (y + parameters.resolution * z); }
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) invocation: vec3<u32>) {
  let local = invocation.x;
  if (local >= parameters.probeCount) { return; }
  let baseProbe = parameters.cascade * parameters.probeCount;
  let probe = baseProbe + local;
  let resolution2 = parameters.resolution * parameters.resolution;
  let z = local / resolution2;
  let remainder = local - z * resolution2;
  let y = remainder / parameters.resolution;
  let x = remainder - y * parameters.resolution;
  var sum: array<f32, 12>;
  var neighbors = 0.0;
  let currentDistance = distanceIn[probe];
  let directions = array<vec3<i32>, 6>(vec3<i32>(1,0,0),vec3<i32>(-1,0,0),vec3<i32>(0,1,0),vec3<i32>(0,-1,0),vec3<i32>(0,0,1),vec3<i32>(0,0,-1));
  for (var direction = 0u; direction < 6u; direction++) {
    let coordinate = vec3<i32>(i32(x), i32(y), i32(z)) + directions[direction];
    if (any(coordinate < vec3<i32>(0)) || any(coordinate >= vec3<i32>(i32(parameters.resolution)))) { continue; }
    let neighborLocal = probeIndex(u32(coordinate.x), u32(coordinate.y), u32(coordinate.z));
    let neighbor = baseProbe + neighborLocal;
    if (validityIn[neighbor] <= 0.0) { continue; }
    let neighborDistance = distanceIn[neighbor];
    if (parameters.leakThreshold > 0.0 && currentDistance > 0.0 && neighborDistance > 0.0 && abs(currentDistance - neighborDistance) > parameters.cellSize * parameters.leakThreshold) { continue; }
    for (var coefficient = 0u; coefficient < 12u; coefficient++) { sum[coefficient] += coefficientsIn[neighbor * 12u + coefficient]; }
    neighbors += 1.0;
  }
  let blend = parameters.decay / 6.0;
  for (var coefficient = 0u; coefficient < 12u; coefficient++) {
    let source = coefficientsIn[probe * 12u + coefficient];
    coefficientsOut[probe * 12u + coefficient] = select(source, source * (1.0 - blend) + sum[coefficient] / neighbors * blend, neighbors > 0.0);
  }
  validityOut[probe] = select(validityIn[probe], max(validityIn[probe], min(1.0, validityIn[probe] + 0.05)), neighbors > 0.0);
}`;

function normalize(value){const source=value&&value.x!==undefined?[value.x,value.y,value.z]:value||[0,1,0],length=Math.hypot(source[0],source[1],source[2])||1;return[source[0]/length,source[1]/length,source[2]/length];}
function random(seed){let state=(seed>>>0)||1;return()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return(state>>>0)/4294967296;};}
function hemisphere(normal,rng){const z=rng(),angle=rng()*Math.PI*2,radius=Math.sqrt(Math.max(0,1-z*z)),local=[Math.cos(angle)*radius,Math.sin(angle)*radius,z],up=Math.abs(normal[2])<.999?[0,0,1]:[1,0,0],tangent=normalize([up[1]*normal[2]-up[2]*normal[1],up[2]*normal[0]-up[0]*normal[2],up[0]*normal[1]-up[1]*normal[0]]),bitangent=[normal[1]*tangent[2]-normal[2]*tangent[1],normal[2]*tangent[0]-normal[0]*tangent[2],normal[0]*tangent[1]-normal[1]*tangent[0]];return normalize([tangent[0]*local[0]+bitangent[0]*local[1]+normal[0]*local[2],tangent[1]*local[0]+bitangent[1]*local[1]+normal[1]*local[2],tangent[2]*local[0]+bitangent[2]*local[1]+normal[2]*local[2]]);}

class DirectionalProbeRayGenerator {
  constructor(options={}){this.raysPerProbe=Math.max(1,options.raysPerProbe||16);this.maxDistance=options.maxDistance||100;this.seed=options.seed===undefined?1:options.seed>>>0;this.stats={calls:0,probes:0,rays:0,hits:0,misses:0};}
  async generate(cache,provider,options={}){if(!provider||typeof provider.traceRays!=="function"&&typeof provider.trace!=="function")throw new TypeError("Probe ray provider requires traceRays() or trace()");const samples=[],cascadeIndices=options.cascades||Array.from({length:cache.cascadeCount},(_,index)=>index),stride=Math.max(1,options.probeStride||1);for(const cascadeIndex of cascadeIndices){const cascade=cache.cascades[cascadeIndex];for(let z=0;z<cache.resolution;z+=stride)for(let y=0;y<cache.resolution;y+=stride)for(let x=0;x<cache.resolution;x+=stride){const index=cache.index(x,y,z);if(options.onlyValid&&cascade.validity[index]<=0)continue;const origin=cache.position(cascadeIndex,x,y,z),rng=random(this.seed^(cascadeIndex*73856093)^(index*19349663)^(cache.frame*83492791)),normal=normalize(options.normalProvider?options.normalProvider(origin,cascadeIndex,index):[0,1,0]),rays=[];for(let ray=0;ray<this.raysPerProbe;ray++)rays.push({origin,direction:hemisphere(normal,rng),maxDistance:options.maxDistance||this.maxDistance,cascade:cascadeIndex,probe:index});let results;if(provider.traceRays)results=await provider.traceRays(rays,{cache,cascade:cascadeIndex,probe:index});else results=await Promise.all(rays.map(value=>provider.trace(value,value)));let radiance=[0,0,0],distance=0,hits=0;for(let ray=0;ray<rays.length;ray++){const result=results[ray];if(result&&result.radiance){radiance[0]+=result.radiance[0]??result.radiance.r??0;radiance[1]+=result.radiance[1]??result.radiance.g??0;radiance[2]+=result.radiance[2]??result.radiance.b??0;distance+=result.distance===undefined?rays[ray].maxDistance:result.distance;hits++;this.stats.hits++;}else{const environment=options.environment?options.environment(rays[ray].direction):options.environmentColor||[0,0,0];radiance[0]+=environment[0]||0;radiance[1]+=environment[1]||0;radiance[2]+=environment[2]||0;distance+=rays[ray].maxDistance;this.stats.misses++;}}const inverse=1/rays.length;samples.push({position:origin,direction:normal,radiance:radiance.map(value=>value*inverse),distance:distance*inverse,weight:1,cascade:cascadeIndex});this.stats.probes++;this.stats.rays+=rays.length;}}for(const sample of samples)cache.inject(sample);cache.resolve();this.stats.calls++;return samples;}
  report(){return{raysPerProbe:this.raysPerProbe,maxDistance:this.maxDistance,stats:{...this.stats}};}
}

class GPUDirectionalRadianceCache {
  constructor(deviceOrRenderer,options={}){this.device=deviceOrRenderer&&deviceOrRenderer.device?deviceOrRenderer.device:deviceOrRenderer;if(!this.device)throw new Error("GPUDirectionalRadianceCache requires a WebGPU device or renderer");this.cache=options.cache||new DirectionalRadianceCache(options);this.ownsCache=!options.cache;this.probeCount=this.cache.resolution**3;this.totalProbes=this.probeCount*this.cache.cascadeCount;const B=typeof GPUBufferUsage!=="undefined"?GPUBufferUsage:{STORAGE:128,COPY_DST:8,COPY_SRC:4,UNIFORM:64};this.coefficientBuffers=[0,1].map(()=>this.device.createBuffer({size:this.totalProbes*12*4,usage:B.STORAGE|B.COPY_DST|B.COPY_SRC}));this.validityBuffers=[0,1].map(()=>this.device.createBuffer({size:this.totalProbes*4,usage:B.STORAGE|B.COPY_DST|B.COPY_SRC}));this.distanceBuffer=this.device.createBuffer({size:this.totalProbes*4,usage:B.STORAGE|B.COPY_DST|B.COPY_SRC});this.uniformBuffers=Array.from({length:this.cache.cascadeCount},()=>this.device.createBuffer({size:32,usage:B.UNIFORM|B.COPY_DST}));this.activeIndex=0;this.pipeline=null;this.bindGroups=new Map();this.rayGenerator=options.rayGenerator||new DirectionalProbeRayGenerator(options.rayOptions);this.stats={uploads:0,uploadedBytes:0,propagationCalls:0,propagationIterations:0,dispatches:0,rayUpdates:0};this.syncFromCPU();}
  ensurePipeline(){if(!this.pipeline)this.pipeline=this.device.createComputePipeline({layout:"auto",compute:{module:this.device.createShaderModule({code:gpuDirectionalRadiancePropagationWGSL}),entryPoint:"main"}});}
  syncFromCPU(){const coefficients=new Float32Array(this.totalProbes*12),validity=new Float32Array(this.totalProbes),distance=new Float32Array(this.totalProbes);for(let cascade=0;cascade<this.cache.cascadeCount;cascade++){coefficients.set(this.cache.cascades[cascade].coefficients,cascade*this.probeCount*12);validity.set(this.cache.cascades[cascade].validity,cascade*this.probeCount);distance.set(this.cache.cascades[cascade].distance,cascade*this.probeCount);}for(const buffer of this.coefficientBuffers)this.device.queue.writeBuffer(buffer,0,coefficients);for(const buffer of this.validityBuffers)this.device.queue.writeBuffer(buffer,0,validity);this.device.queue.writeBuffer(this.distanceBuffer,0,distance);this.stats.uploads++;this.stats.uploadedBytes+=coefficients.byteLength*2+validity.byteLength*2+distance.byteLength;return this;}
  bind(input,output,cascade){const key=`${input}:${output}:${cascade}`;if(this.bindGroups.has(key))return this.bindGroups.get(key);const bind=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.uniformBuffers[cascade]}},{binding:1,resource:{buffer:this.coefficientBuffers[input]}},{binding:2,resource:{buffer:this.validityBuffers[input]}},{binding:3,resource:{buffer:this.distanceBuffer}},{binding:4,resource:{buffer:this.coefficientBuffers[output]}},{binding:5,resource:{buffer:this.validityBuffers[output]}}]});this.bindGroups.set(key,bind);return bind;}
  encodePropagation(encoder,iterations=1){this.ensurePipeline();iterations=Math.max(0,iterations|0);for(let iteration=0;iteration<iterations;iteration++){const input=this.activeIndex,output=1-input;for(let cascade=0;cascade<this.cache.cascadeCount;cascade++){const data=new ArrayBuffer(32),u=new Uint32Array(data),f=new Float32Array(data);u[0]=this.cache.resolution;u[1]=cascade;u[2]=this.probeCount;u[3]=this.totalProbes;f[4]=this.cache.propagationDecay;f[5]=this.cache.leakThreshold;f[6]=this.cache.cellSize(cascade);this.device.queue.writeBuffer(this.uniformBuffers[cascade],0,data);const pass=encoder.beginComputePass({label:`directional radiance propagation ${cascade}`});pass.setPipeline(this.pipeline);pass.setBindGroup(0,this.bind(input,output,cascade));pass.dispatchWorkgroups(Math.ceil(this.probeCount/64));pass.end();this.stats.dispatches++;}this.activeIndex=output;this.stats.propagationIterations++;}this.stats.propagationCalls++;return this;}
  propagate(iterations=1){const encoder=this.device.createCommandEncoder({label:"directional radiance propagation"});this.encodePropagation(encoder,iterations);this.device.queue.submit([encoder.finish()]);return this;}
  async updateFromRays(provider,options={}){const samples=await this.rayGenerator.generate(this.cache,provider,options);this.syncFromCPU();this.stats.rayUpdates++;return samples;}
  configure(center){this.cache.configure(center);return this;}invalidate(bounds){const count=this.cache.invalidate(bounds);this.syncFromCPU();return count;}sample(position,normal){return this.cache.sample(position,normal);}bindings(){return{coefficients:this.coefficientBuffers[this.activeIndex],validity:this.validityBuffers[this.activeIndex],distance:this.distanceBuffer,resolution:this.cache.resolution,cascadeCount:this.cache.cascadeCount,center:this.cache.center.slice(),extents:this.cache.cascades.map(value=>value.extent)};}
  report(){return{activeBuffer:this.activeIndex,probeCount:this.probeCount,totalProbes:this.totalProbes,cpu:this.cache.report(),rayGenerator:this.rayGenerator.report(),stats:{...this.stats},limitations:{rayBackend:"Ray generation accepts batched CPU or GPU-provider results. Browser WebGPU has no standard hardware ray-query API.",readback:"GPU propagation is consumed through storage bindings; CPU sampling reflects the latest CPU injection state."}};}
  dispose(){for(const buffer of [...this.coefficientBuffers,...this.validityBuffers,this.distanceBuffer,...this.uniformBuffers])if(buffer&&buffer.destroy)buffer.destroy();this.coefficientBuffers=[];this.validityBuffers=[];this.uniformBuffers=[];this.distanceBuffer=null;if(this.ownsCache)this.cache.dispose();return this;}
}

export { DirectionalProbeRayGenerator, GPUDirectionalRadianceCache, gpuDirectionalRadiancePropagationWGSL };
