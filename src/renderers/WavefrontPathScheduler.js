const wavefrontQueueWGSL = /* wgsl */`
struct WavefrontQueue { count: atomic<u32>, capacity: u32, overflow: atomic<u32>, padding: u32, indices: array<u32> };
struct WavefrontPath {
  origin: vec4<f32>, direction: vec4<f32>, throughput: vec4<f32>, radiance: vec4<f32>,
  pixel: u32, depth: u32, randomState: u32, flags: u32
};
fn wavefrontHash(value: u32) -> u32 { var x=value; x=((x>>16u)^x)*0x45d9f3bu; x=((x>>16u)^x)*0x45d9f3bu; return (x>>16u)^x; }
fn wavefrontRandom(state: ptr<function,u32>) -> f32 { (*state)=wavefrontHash((*state)+0x9e3779b9u); return f32(*state)/4294967296.0; }
fn wavefrontEnqueue(queue: ptr<storage,read_write,WavefrontQueue>, pathIndex: u32) -> bool {
  let destination=atomicAdd(&(*queue).count,1u);
  if(destination>=(*queue).capacity){atomicAdd(&(*queue).overflow,1u);return false;}
  (*queue).indices[destination]=pathIndex;return true;
}
`;

function hash32(value){let x=value>>>0;x=Math.imul((x>>>16)^x,0x45d9f3b)>>>0;x=Math.imul((x>>>16)^x,0x45d9f3b)>>>0;return((x>>>16)^x)>>>0;}
function random01(state){state.value=hash32((state.value+0x9e3779b9)>>>0);return state.value/4294967296;}
function vec3(value,fallback=[0,0,0]){if(value&&value.x!==undefined)return[Number(value.x)||0,Number(value.y)||0,Number(value.z)||0];if(value&&value.length>=3)return[Number(value[0])||0,Number(value[1])||0,Number(value[2])||0];return fallback.slice();}
function multiply(a,b){return[a[0]*b[0],a[1]*b[1],a[2]*b[2]];}
function maximum(value){return Math.max(value[0],value[1],value[2]);}

class WavefrontPathStore {
  constructor(capacity){this.capacity=Math.max(1,capacity|0);this.origin=new Float64Array(this.capacity*3);this.direction=new Float64Array(this.capacity*3);this.throughput=new Float64Array(this.capacity*3);this.radiance=new Float64Array(this.capacity*3);this.wavelength=new Float64Array(this.capacity);this.pixel=new Uint32Array(this.capacity);this.depth=new Uint16Array(this.capacity);this.randomState=new Uint32Array(this.capacity);this.flags=new Uint8Array(this.capacity);}
  set(index,state){if(index<0||index>=this.capacity)throw new RangeError("Wavefront path index outside capacity");this.origin.set(vec3(state.origin),index*3);this.direction.set(vec3(state.direction,[0,0,-1]),index*3);this.throughput.set(vec3(state.throughput,[1,1,1]),index*3);this.radiance.set(vec3(state.radiance),index*3);this.wavelength[index]=Number(state.wavelength)||0;this.pixel[index]=state.pixel>>>0;this.depth[index]=state.depth||0;this.randomState[index]=state.randomState>>>0;this.flags[index]=state.flags||1;return this;}
  get(index,target={}){const offset=index*3;target.origin=Array.from(this.origin.subarray(offset,offset+3));target.direction=Array.from(this.direction.subarray(offset,offset+3));target.throughput=Array.from(this.throughput.subarray(offset,offset+3));target.radiance=Array.from(this.radiance.subarray(offset,offset+3));target.wavelength=this.wavelength[index];target.pixel=this.pixel[index];target.depth=this.depth[index];target.randomState=this.randomState[index];target.flags=this.flags[index];return target;}
  update(index,state){return this.set(index,state);}
  pack(){const stride=80,buffer=new ArrayBuffer(this.capacity*stride),floats=new Float32Array(buffer),uints=new Uint32Array(buffer);for(let index=0;index<this.capacity;index++){const word=index*20,offset=index*3;floats.set([...this.origin.subarray(offset,offset+3),this.wavelength[index],...this.direction.subarray(offset,offset+3),0,...this.throughput.subarray(offset,offset+3),0,...this.radiance.subarray(offset,offset+3),0],word);uints[word+16]=this.pixel[index];uints[word+17]=this.depth[index];uints[word+18]=this.randomState[index];uints[word+19]=this.flags[index];}return buffer;}
}

class WavefrontQueue {
  constructor(capacity){this.capacity=Math.max(1,capacity|0);this.indices=new Uint32Array(this.capacity);this.count=0;this.overflow=0;}
  push(index){if(this.count>=this.capacity){this.overflow++;return false;}this.indices[this.count++]=index;return true;}
  clear(){this.count=0;this.overflow=0;return this;}
  values(){return this.indices.subarray(0,this.count);}
  pack(){const buffer=new ArrayBuffer(16+this.capacity*4),header=new Uint32Array(buffer);header[0]=this.count;header[1]=this.capacity;header[2]=this.overflow;header.set(this.values(),4);return buffer;}
}

class WavefrontPathScheduler {
  constructor(options={}){
    this.width=Math.max(1,options.width||1);this.height=Math.max(1,options.height||1);this.samplesPerPixel=Math.max(1,options.samplesPerPixel||1);this.maxDepth=Math.max(1,options.maxDepth||8);this.rouletteDepth=Math.max(0,options.rouletteDepth===undefined?3:options.rouletteDepth);this.seed=options.seed===undefined?1:options.seed>>>0;this.channels=3;this.capacity=this.width*this.height*this.samplesPerPixel;this.store=new WavefrontPathStore(this.capacity);this.queues={active:new WavefrontQueue(this.capacity),next:new WavefrontQueue(this.capacity),shadow:new WavefrontQueue(this.capacity)};this.shadowWork=new Array(this.capacity);this.accumulation=new Float64Array(this.width*this.height*this.channels);this.stats={runs:0,generated:0,intersections:0,misses:0,shades:0,shadowRays:0,visibleShadowRays:0,terminated:0,rouletteTerminated:0,maxObservedDepth:0,queueOverflow:0};
  }
  resize(width,height,samplesPerPixel=this.samplesPerPixel){width=Math.max(1,width|0);height=Math.max(1,height|0);samplesPerPixel=Math.max(1,samplesPerPixel|0);if(width===this.width&&height===this.height&&samplesPerPixel===this.samplesPerPixel)return this;this.width=width;this.height=height;this.samplesPerPixel=samplesPerPixel;this.capacity=width*height*samplesPerPixel;this.store=new WavefrontPathStore(this.capacity);this.queues={active:new WavefrontQueue(this.capacity),next:new WavefrontQueue(this.capacity),shadow:new WavefrontQueue(this.capacity)};this.shadowWork=new Array(this.capacity);this.accumulation=new Float64Array(width*height*this.channels);return this;}
  add(pixel,value){const offset=pixel*3;this.accumulation[offset]+=Number(value[0])||0;this.accumulation[offset+1]+=Number(value[1])||0;this.accumulation[offset+2]+=Number(value[2])||0;}
  run(callbacks={},options={}){
    if(typeof callbacks.generate!=="function"||typeof callbacks.intersect!=="function"||typeof callbacks.shade!=="function")throw new TypeError("Wavefront scheduler requires generate(), intersect(), and shade()");
    if(options.reset!==false)this.accumulation.fill(0);this.queues.active.clear();this.queues.next.clear();const shadow=this.queues.shadow.clear();let pathIndex=0;
    for(let pixel=0;pixel<this.width*this.height;pixel++)for(let sample=0;sample<this.samplesPerPixel;sample++){
      const randomState=hash32(this.seed^Math.imul(pixel+1,0x85ebca6b)^Math.imul(sample+1,0xc2b2ae35)^Math.imul(this.stats.runs+1,0x27d4eb2d)),rng={value:randomState},generated=callbacks.generate(pixel,sample,rng,this.width,this.height)||{};
      this.store.set(pathIndex,{...generated,pixel,depth:0,randomState:rng.value,throughput:generated.throughput||[1,1,1],radiance:[0,0,0],flags:1});this.queues.active.push(pathIndex);pathIndex++;this.stats.generated++;
    }
    for(let depth=0;depth<this.maxDepth&&this.queues.active.count;depth++){
      const active=this.queues.active,next=this.queues.next;next.clear();shadow.clear();this.stats.maxObservedDepth=Math.max(this.stats.maxObservedDepth,depth);
      for(const index of active.values()){
        const state=this.store.get(index),rng={value:state.randomState},hit=callbacks.intersect(state,index,depth);this.stats.intersections++;
        if(!hit){const environment=callbacks.miss?vec3(callbacks.miss(state,index,depth),[0,0,0]):[0,0,0];this.add(state.pixel,multiply(state.throughput,environment));this.stats.misses++;this.stats.terminated++;continue;}
        const result=callbacks.shade(state,hit,rng,index,depth)||{};this.stats.shades++;
        if(result.emission)this.add(state.pixel,multiply(state.throughput,vec3(result.emission)));
        const shadowRays=result.shadowRays||result.shadow?[...(result.shadowRays||[]),...(result.shadow?[result.shadow]:[])]:[];
        for(const work of shadowRays){if(shadow.push(index)){this.shadowWork[shadow.count-1]={state,index,work,throughput:state.throughput.slice()};this.stats.shadowRays++;}}
        const scatter=result.scatter;
        if(!scatter||result.terminate){this.stats.terminated++;state.randomState=rng.value;this.store.update(index,state);continue;}
        state.origin=vec3(scatter.origin||hit.position||state.origin);state.direction=vec3(scatter.direction);state.throughput=multiply(state.throughput,vec3(scatter.throughput||scatter.weight,[1,1,1]));state.depth=depth+1;state.randomState=rng.value;
        if(depth+1>=this.rouletteDepth){const survival=Math.max(.05,Math.min(.95,scatter.survival===undefined?maximum(state.throughput):scatter.survival));if(random01(rng)>=survival){this.stats.rouletteTerminated++;this.stats.terminated++;continue;}state.throughput=state.throughput.map(value=>value/survival);state.randomState=rng.value;}
        if(state.throughput.every(Number.isFinite)&&maximum(state.throughput)>0){this.store.update(index,state);next.push(index);}else this.stats.terminated++;
      }
      if(shadow.count)for(let queueIndex=0;queueIndex<shadow.count;queueIndex++){const item=this.shadowWork[queueIndex],visible=callbacks.visibility?callbacks.visibility(item.state,item.work,item.index,depth):true;if(visible){const contribution=vec3(item.work.contribution||item.work.radiance);this.add(item.state.pixel,multiply(item.throughput,contribution));this.stats.visibleShadowRays++;}}
      const swap=this.queues.active;this.queues.active=this.queues.next;this.queues.next=swap;
    }
    this.stats.queueOverflow+=this.queues.active.overflow+this.queues.next.overflow+this.queues.shadow.overflow;this.stats.runs++;
    const scale=1/this.samplesPerPixel,output=new Float32Array(this.accumulation.length);for(let index=0;index<output.length;index++)output[index]=this.accumulation[index]*scale;return{pixels:output,width:this.width,height:this.height,stats:{...this.stats}};
  }
  gpuBuffers(){return{paths:this.store.pack(),active:this.queues.active.pack(),next:this.queues.next.pack(),shadow:this.queues.shadow.pack(),capacity:this.capacity,pathStride:80,queueHeaderBytes:16};}
  report(){return{width:this.width,height:this.height,samplesPerPixel:this.samplesPerPixel,maxDepth:this.maxDepth,rouletteDepth:this.rouletteDepth,capacity:this.capacity,stats:{...this.stats},backend:"portable-wavefront-reference",wgslAvailable:true};}
}

export { WavefrontPathStore, WavefrontQueue, WavefrontPathScheduler, wavefrontQueueWGSL };
