import { LightAliasTable } from "./GPULightTree.js";

function vector(value,fallback=[0,0,0]){if(value&&value.x!==undefined)return[Number(value.x)||0,Number(value.y)||0,Number(value.z)||0];if(value&&value.length>=3)return[Number(value[0])||0,Number(value[1])||0,Number(value[2])||0];return fallback.slice();}
function normalize(value){const scale=1/(Math.hypot(value[0],value[1],value[2])||1);return[value[0]*scale,value[1]*scale,value[2]*scale];}
function luminance(value){if(typeof value==="number")return Math.max(0,value);value=vector(value);return Math.max(0,value[0]*.2126+value[1]*.7152+value[2]*.0722);}

class DirectionalGuidingDistribution {
  constructor(options={}){this.zBins=Math.max(2,options.zBins||8);this.phiBins=Math.max(4,options.phiBins||16);this.binCount=this.zBins*this.phiBins;this.solidAngle=4*Math.PI/this.binCount;this.prior=Math.max(0,options.prior===undefined?1e-3:options.prior);this.training=new Float64Array(this.binCount);this.weights=new Float64Array(this.binCount);this.samples=0;this.weight=0;this.alias=new LightAliasTable(Array(this.binCount).fill(1));this.commits=0;}
  index(direction){direction=normalize(vector(direction,[0,1,0]));const z=Math.max(0,Math.min(this.zBins-1,Math.floor((direction[2]*.5+.5)*this.zBins))),phi=(Math.atan2(direction[1],direction[0])/(2*Math.PI)+1)%1,p=Math.min(this.phiBins-1,Math.floor(phi*this.phiBins));return z*this.phiBins+p;}
  record(direction,contribution,samplingPdf=1){const value=luminance(contribution)/Math.max(1e-12,Number(samplingPdf)||0);if(!Number.isFinite(value)||value<=0)return false;this.training[this.index(direction)]+=value;this.samples++;this.weight+=value;return true;}
  commit(options={}){const decay=Math.max(0,Math.min(1,options.decay===undefined?.5:options.decay));for(let index=0;index<this.binCount;index++)this.weights[index]=this.weights[index]*decay+this.training[index]+this.prior;this.training.fill(0);this.alias.build(Array.from(this.weights));this.commits++;return this;}
  sample(randomBin,randomAlias,randomA,randomB){const selected=this.alias.sample(randomBin,randomAlias);if(!selected)return null;const zIndex=Math.floor(selected.index/this.phiBins),phiIndex=selected.index%this.phiBins,zMinimum=zIndex/this.zBins*2-1,zMaximum=(zIndex+1)/this.zBins*2-1,z=zMinimum+(zMaximum-zMinimum)*randomA,phi=(phiIndex+randomB)/this.phiBins*2*Math.PI,radius=Math.sqrt(Math.max(0,1-z*z));return{direction:[Math.cos(phi)*radius,Math.sin(phi)*radius,z],pdf:selected.pdf/this.solidAngle,bin:selected.index};}
  pdf(direction){return this.alias.pdf[this.index(direction)]/this.solidAngle;}
  report(){return{zBins:this.zBins,phiBins:this.phiBins,samples:this.samples,weight:this.weight,commits:this.commits,entropy:this.entropy()};}
  entropy(){let result=0;for(const probability of this.alias.pdf)if(probability>0)result-=probability*Math.log(probability);return result;}
}

class PathGuidingField {
  constructor(options={}){this.cellSize=Math.max(1e-6,options.cellSize||2);this.zBins=Math.max(2,options.zBins||8);this.phiBins=Math.max(4,options.phiBins||16);this.prior=options.prior===undefined?1e-3:options.prior;this.minimumSamples=Math.max(0,options.minimumSamples===undefined?16:options.minimumSamples);this.guidedFraction=Math.max(0,Math.min(1,options.guidedFraction===undefined?.5:options.guidedFraction));this.maximumCells=Math.max(1,options.maximumCells||65536);this.cells=new Map;this.clock=0;this.stats={records:0,rejected:0,cellsCreated:0,cellsEvicted:0,commits:0,guidedSamples:0,bsdfSamples:0,fallbackSamples:0};}
  key(position){position=vector(position);return`${Math.floor(position[0]/this.cellSize)},${Math.floor(position[1]/this.cellSize)},${Math.floor(position[2]/this.cellSize)}`;}
  cell(position,create=false){const key=this.key(position);let cell=this.cells.get(key);if(!cell&&create){if(this.cells.size>=this.maximumCells)this.evict();cell={key,distribution:new DirectionalGuidingDistribution({zBins:this.zBins,phiBins:this.phiBins,prior:this.prior}),lastUsed:++this.clock};this.cells.set(key,cell);this.stats.cellsCreated++;}if(cell)cell.lastUsed=++this.clock;return cell;}
  evict(){let oldest=null;for(const cell of this.cells.values())if(!oldest||cell.lastUsed<oldest.lastUsed)oldest=cell;if(oldest){this.cells.delete(oldest.key);this.stats.cellsEvicted++;}}
  record(position,direction,contribution,samplingPdf=1){const accepted=this.cell(position,true).distribution.record(direction,contribution,samplingPdf);if(accepted)this.stats.records++;else this.stats.rejected++;return accepted;}
  commit(options={}){for(const cell of this.cells.values())cell.distribution.commit(options);this.stats.commits++;return this;}
  pdf(position,direction,bsdfPdf=0){const cell=this.cell(position,false),guided=cell&&cell.distribution.samples>=this.minimumSamples?cell.distribution.pdf(direction):0,fraction=guided?this.guidedFraction:0;return fraction*guided+(1-fraction)*Math.max(0,bsdfPdf);}
  sample(position,randoms,bsdfSample,bsdfPdf){const values=typeof randoms==="function"?Array.from({length:5},()=>randoms()):randoms||[.5,.5,.5,.5,.5],cell=this.cell(position,false),available=cell&&cell.distribution.samples>=this.minimumSamples,fraction=available?this.guidedFraction:0,useGuided=available&&values[0]<fraction;
    if(useGuided){const guided=cell.distribution.sample(values[1],values[2],values[3],values[4]),otherPdf=typeof bsdfPdf==="function"?bsdfPdf(guided.direction):Number(bsdfPdf)||0;this.stats.guidedSamples++;return{...guided,pdf:fraction*guided.pdf+(1-fraction)*otherPdf,technique:"guided",guidedPdf:guided.pdf,bsdfPdf:otherPdf};}
    if(typeof bsdfSample!=="function")throw new TypeError("Path guiding fallback requires a BSDF sampler");const sampled=bsdfSample(values[1],values[2],values[3],values[4]),direction=sampled.direction||sampled,otherPdf=Number(sampled.pdf===undefined?(typeof bsdfPdf==="function"?bsdfPdf(direction):bsdfPdf):sampled.pdf)||0,guidedPdf=available?cell.distribution.pdf(direction):0;this.stats.bsdfSamples++;if(!available)this.stats.fallbackSamples++;return{...sampled,direction,pdf:fraction*guidedPdf+(1-fraction)*otherPdf,technique:"bsdf",guidedPdf,bsdfPdf:otherPdf};
  }
  report(){return{cellSize:this.cellSize,cells:this.cells.size,maximumCells:this.maximumCells,minimumSamples:this.minimumSamples,guidedFraction:this.guidedFraction,distributions:[...this.cells.values()].map(cell=>({key:cell.key,...cell.distribution.report()})),stats:{...this.stats}};}
}

export { DirectionalGuidingDistribution, PathGuidingField };
