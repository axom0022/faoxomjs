const restirDirectLightingWGSL = /* wgsl */`
struct ReSTIRReservoir {
  sample: vec4<u32>,
  weightSum: f32,
  selectedTarget: f32,
  sampleCount: f32,
  age: u32,
};
fn restirHash(value: u32) -> u32 {
  var x = value;
  x = ((x >> 16u) ^ x) * 0x45d9f3bu;
  x = ((x >> 16u) ^ x) * 0x45d9f3bu;
  return (x >> 16u) ^ x;
}
fn restirRandom(state: ptr<function, u32>) -> f32 {
  (*state) = restirHash((*state) + 0x9e3779b9u);
  return f32(*state) / 4294967296.0;
}
fn restirUpdate(reservoir: ptr<function, ReSTIRReservoir>, sample: vec4<u32>, target: f32, weight: f32, count: f32, randomValue: f32) {
  if (!(weight > 0.0) || !(target > 0.0) || !(count > 0.0)) { return; }
  let weighted = weight * count;
  (*reservoir).weightSum += weighted;
  (*reservoir).sampleCount += count;
  if (randomValue * (*reservoir).weightSum < weighted) {
    (*reservoir).sample = sample;
    (*reservoir).selectedTarget = target;
  }
}
fn restirMerge(destination: ptr<function, ReSTIRReservoir>, source: ReSTIRReservoir, targetAtDestination: f32, jacobian: f32, randomValue: f32) {
  if (!(source.selectedTarget > 0.0)) { return; }
  let weight = targetAtDestination * source.weightSum / source.selectedTarget * clamp(jacobian, 0.0, 1.0e4);
  restirUpdate(destination, source.sample, targetAtDestination, weight / max(source.sampleCount, 1.0), source.sampleCount, randomValue);
}
fn restirNormalization(reservoir: ReSTIRReservoir) -> f32 {
  return reservoir.weightSum / max(reservoir.sampleCount * reservoir.selectedTarget, 1.0e-20);
}
`;

function hash32(value) {
  let x=value>>>0;
  x=Math.imul((x>>>16)^x,0x45d9f3b)>>>0;
  x=Math.imul((x>>>16)^x,0x45d9f3b)>>>0;
  return ((x>>>16)^x)>>>0;
}
function random01(state) {
  state.value=hash32((state.value+0x9e3779b9)>>>0);
  return state.value/4294967296;
}
function finitePositive(value) { return Number.isFinite(value)&&value>0?value:0; }

class ReSTIRReservoir {
  constructor() { this.clear(); }
  clear() {
    this.sample=null;
    this.weightSum=0;
    this.selectedTarget=0;
    this.sampleCount=0;
    this.age=0;
    this.source="none";
    return this;
  }
  update(sample,target,proposalPdf,random,multiplicity=1,source="initial") {
    target=finitePositive(target);
    proposalPdf=finitePositive(proposalPdf);
    if(!target||!proposalPdf)return false;
    return this.updateWeighted(sample,target,target/proposalPdf,random,multiplicity,source);
  }
  updateWeighted(sample,target,weight,random,multiplicity=1,source="reuse") {
    target=finitePositive(target);
    weight=finitePositive(weight);
    multiplicity=finitePositive(multiplicity);
    if(!target||!weight||!multiplicity)return false;
    const weighted=weight*multiplicity;
    this.weightSum+=weighted;
    this.sampleCount+=multiplicity;
    if(random*this.weightSum<weighted) {
      this.sample=sample;
      this.selectedTarget=target;
      this.source=source;
      return true;
    }
    return false;
  }
  merge(source,targetAtDestination,random,options={}) {
    if(!source||!source.sample||!source.selectedTarget||!source.sampleCount)return false;
    const jacobian=Math.max(0,Math.min(options.maxJacobian||1e4,options.jacobian===undefined?1:options.jacobian));
    const count=Math.min(source.sampleCount,options.maxSampleCount||source.sampleCount);
    const aggregate=finitePositive(targetAtDestination)*source.weightSum/source.selectedTarget*jacobian*(count/source.sampleCount);
    return this.updateWeighted(source.sample,targetAtDestination,aggregate/Math.max(count,1),random,count,options.source||"reuse");
  }
  normalization() {
    return this.sample&&this.selectedTarget>0&&this.sampleCount>0?this.weightSum/(this.sampleCount*this.selectedTarget):0;
  }
  estimate(contribution,visibility=1) {
    if(!this.sample)return 0;
    const value=typeof contribution==="function"?contribution(this.sample):contribution;
    if(Array.isArray(value)||ArrayBuffer.isView(value))return Array.from(value,channel=>channel*this.normalization()*visibility);
    return Number(value||0)*this.normalization()*visibility;
  }
  clone() {
    const result=new ReSTIRReservoir;
    result.sample=this.sample;
    result.weightSum=this.weightSum;
    result.selectedTarget=this.selectedTarget;
    result.sampleCount=this.sampleCount;
    result.age=this.age;
    result.source=this.source;
    return result;
  }
}

class ReSTIRReservoirSampler {
  constructor(options={}) {
    this.width=Math.max(1,options.width||1);
    this.height=Math.max(1,options.height||1);
    this.candidates=Math.max(1,options.candidates||8);
    this.spatialRounds=Math.max(0,options.spatialRounds===undefined?2:options.spatialRounds);
    this.spatialNeighbors=Math.max(0,options.spatialNeighbors===undefined?5:options.spatialNeighbors);
    this.maxTemporalAge=Math.max(0,options.maxTemporalAge===undefined?20:options.maxTemporalAge);
    this.maxHistorySamples=Math.max(1,options.maxHistorySamples||20*this.candidates);
    this.maxSpatialSamples=Math.max(1,options.maxSpatialSamples||this.candidates);
    this.seed=options.seed===undefined?1:options.seed>>>0;
    this.previous=null;
    this.current=[];
    this.frameIndex=0;
    this.stats={frames:0,initialCandidates:0,acceptedInitial:0,temporalTests:0,temporalAccepted:0,spatialTests:0,spatialAccepted:0,visibilityTests:0,invalidCandidates:0,disocclusions:0};
    this.resize(this.width,this.height);
  }
  resize(width,height) {
    width=Math.max(1,width|0);height=Math.max(1,height|0);
    if(width!==this.width||height!==this.height)this.previous=null;
    this.width=width;this.height=height;
    this.current=Array.from({length:width*height},()=>new ReSTIRReservoir);
    return this;
  }
  rng(pixel,stage=0) {
    return {value:hash32(this.seed^Math.imul(this.frameIndex+1,0x85ebca6b)^Math.imul(pixel+1,0xc2b2ae35)^stage)};
  }
  defaultNeighbors(pixel,round) {
    const x=pixel%this.width,y=(pixel/this.width)|0,neighbors=[];
    for(let index=0;index<this.spatialNeighbors;index++) {
      const h=hash32(this.seed^Math.imul(pixel+1,0x9e3779b1)^Math.imul(index+1,0x85ebca6b)^round);
      const radius=1+(h&3),dx=((h>>>2)% (radius*2+1))-radius,dy=((h>>>8)% (radius*2+1))-radius;
      const nx=Math.max(0,Math.min(this.width-1,x+dx)),ny=Math.max(0,Math.min(this.height-1,y+dy)),candidate=ny*this.width+nx;
      if(candidate!==pixel&&!neighbors.includes(candidate))neighbors.push(candidate);
    }
    return neighbors;
  }
  run(surfaces,callbacks={}) {
    const count=this.width*this.height;
    if(!surfaces||surfaces.length!==count)throw new RangeError(`ReSTIR surface count must be ${count}`);
    if(typeof callbacks.sample!=="function"||typeof callbacks.target!=="function")throw new TypeError("ReSTIR requires sample() and target() callbacks");
    const initial=Array.from({length:count},()=>new ReSTIRReservoir);
    for(let pixel=0;pixel<count;pixel++) {
      const rng=this.rng(pixel,0x10000),surface=surfaces[pixel],reservoir=initial[pixel];
      if(!surface||surface.valid===false)continue;
      for(let candidate=0;candidate<this.candidates;candidate++) {
        const sampled=callbacks.sample(surface,random01(rng),random01(rng),pixel,candidate);
        this.stats.initialCandidates++;
        if(!sampled){this.stats.invalidCandidates++;continue;}
        const target=callbacks.target(sampled.sample,surface,pixel);
        if(reservoir.update(sampled.sample,target,sampled.proposalPdf,random01(rng),sampled.multiplicity||1,"initial"))this.stats.acceptedInitial++;
      }
    }
    const temporal=initial.map(value=>value.clone());
    if(this.previous)for(let pixel=0;pixel<count;pixel++) {
      const surface=surfaces[pixel];if(!surface||surface.valid===false)continue;
      const previousPixel=callbacks.reproject?callbacks.reproject(pixel,surface,this.width,this.height):pixel;
      this.stats.temporalTests++;
      if(previousPixel===null||previousPixel<0||previousPixel>=count){this.stats.disocclusions++;continue;}
      const history=this.previous.reservoirs[previousPixel],historySurface=this.previous.surfaces[previousPixel];
      const valid=history&&history.sample&&history.age<this.maxTemporalAge&&(!callbacks.temporalValid||callbacks.temporalValid(surface,historySurface,pixel,previousPixel));
      if(!valid){this.stats.disocclusions++;continue;}
      const target=callbacks.target(history.sample,surface,pixel),rng=this.rng(pixel,0x20000);
      if(temporal[pixel].merge(history,target,random01(rng),{maxSampleCount:this.maxHistorySamples,source:"temporal",jacobian:callbacks.temporalJacobian?callbacks.temporalJacobian(surface,historySurface,history.sample):1}))this.stats.temporalAccepted++;
      temporal[pixel].age=Math.min(this.maxTemporalAge,history.age+1);
    }
    let spatial=temporal;
    for(let round=0;round<this.spatialRounds;round++) {
      const source=spatial,output=source.map(value=>value.clone());
      for(let pixel=0;pixel<count;pixel++) {
        const surface=surfaces[pixel];if(!surface||surface.valid===false)continue;
        const neighbors=callbacks.neighbors?callbacks.neighbors(pixel,round,this.width,this.height):this.defaultNeighbors(pixel,round),rng=this.rng(pixel,0x30000+round);
        for(const neighbor of neighbors.slice(0,this.spatialNeighbors)) {
          if(neighbor<0||neighbor>=count||neighbor===pixel)continue;
          this.stats.spatialTests++;
          const candidate=source[neighbor],neighborSurface=surfaces[neighbor];
          if(!candidate.sample||callbacks.spatialValid&& !callbacks.spatialValid(surface,neighborSurface,pixel,neighbor))continue;
          const target=callbacks.target(candidate.sample,surface,pixel),jacobian=callbacks.spatialJacobian?callbacks.spatialJacobian(surface,neighborSurface,candidate.sample):1;
          if(output[pixel].merge(candidate,target,random01(rng),{maxSampleCount:this.maxSpatialSamples,source:"spatial",jacobian}))this.stats.spatialAccepted++;
        }
      }
      spatial=output;
    }
    const estimates=new Array(count);
    for(let pixel=0;pixel<count;pixel++) {
      const reservoir=spatial[pixel],surface=surfaces[pixel];let visibility=1;
      if(reservoir.sample&&callbacks.visibility){visibility=callbacks.visibility(reservoir.sample,surface,pixel)?1:0;this.stats.visibilityTests++;}
      estimates[pixel]=reservoir.estimate(sample=>callbacks.contribution?callbacks.contribution(sample,surface,pixel):callbacks.target(sample,surface,pixel),visibility);
    }
    this.current=spatial;
    this.previous={reservoirs:spatial.map(value=>value.clone()),surfaces:surfaces.slice()};
    this.frameIndex++;this.stats.frames++;
    return{reservoirs:spatial,estimates,frameIndex:this.frameIndex-1};
  }
  reset() { this.previous=null;this.frameIndex=0;this.current=Array.from({length:this.width*this.height},()=>new ReSTIRReservoir);return this; }
  report() { return{width:this.width,height:this.height,candidates:this.candidates,spatialRounds:this.spatialRounds,spatialNeighbors:this.spatialNeighbors,maxTemporalAge:this.maxTemporalAge,frameIndex:this.frameIndex,stats:{...this.stats},backend:"portable-restir-di-reference",wgslAvailable:true}; }
}

export { ReSTIRReservoir, ReSTIRReservoirSampler, restirDirectLightingWGSL };
