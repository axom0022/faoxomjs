const participatingMediaWGSL = /* wgsl */`
fn hgPhase(cosTheta: f32, anisotropy: f32) -> f32 {
  let g=clamp(anisotropy,-0.999,0.999);let denominator=max(1.0e-6,1.0+g*g-2.0*g*cosTheta);
  return (1.0-g*g)/(12.566370614359172*pow(denominator,1.5));
}
fn sampleHG(outgoing: vec3<f32>, anisotropy: f32, randomA: f32, randomB: f32) -> vec3<f32> {
  let g=clamp(anisotropy,-0.999,0.999);var cosine=1.0-2.0*randomA;
  if(abs(g)>1.0e-3){let ratio=(1.0-g*g)/(1.0-g+2.0*g*randomA);cosine=(1.0+g*g-ratio*ratio)/(2.0*g);}
  let sine=sqrt(max(0.0,1.0-cosine*cosine));let phi=6.283185307179586*randomB;
  let helper=select(vec3<f32>(1,0,0),vec3<f32>(0,1,0),abs(outgoing.x)>.9);let tangent=normalize(cross(helper,outgoing));let bitangent=cross(outgoing,tangent);
  return normalize(tangent*(cos(phi)*sine)+bitangent*(sin(phi)*sine)+outgoing*cosine);
}
fn ratioTrackingUpdate(transmittance: f32, extinction: f32, majorant: f32) -> f32 { return transmittance*max(0.0,1.0-extinction/max(majorant,1.0e-8)); }
`;
function vector(value,fallback=[0,0,0]){if(value&&value.x!==undefined)return[Number(value.x)||0,Number(value.y)||0,Number(value.z)||0];if(value&&value.length>=3)return[Number(value[0])||0,Number(value[1])||0,Number(value[2])||0];return fallback.slice();}
function normalize(value){const scale=1/(Math.hypot(value[0],value[1],value[2])||1);return[value[0]*scale,value[1]*scale,value[2]*scale];}
function point(ray,distance){return[ray.origin[0]+ray.direction[0]*distance,ray.origin[1]+ray.direction[1]*distance,ray.origin[2]+ray.direction[2]*distance];}

class HenyeyGreensteinPhase {
  constructor(anisotropy=0){this.anisotropy=Math.max(-.999,Math.min(.999,Number(anisotropy)||0));}
  evaluate(cosine){const g=this.anisotropy,denominator=Math.max(1e-12,1+g*g-2*g*Math.max(-1,Math.min(1,cosine)));return(1-g*g)/(4*Math.PI*Math.pow(denominator,1.5));}
  sample(outgoing,randomA,randomB){outgoing=normalize(vector(outgoing,[0,0,1]));const g=this.anisotropy;let cosine=1-2*randomA;if(Math.abs(g)>1e-3){const ratio=(1-g*g)/(1-g+2*g*randomA);cosine=Math.max(-1,Math.min(1,(1+g*g-ratio*ratio)/(2*g)));}const sine=Math.sqrt(Math.max(0,1-cosine*cosine)),phi=2*Math.PI*randomB,helper=Math.abs(outgoing[0])>.9?[0,1,0]:[1,0,0],tangent=normalize([helper[1]*outgoing[2]-helper[2]*outgoing[1],helper[2]*outgoing[0]-helper[0]*outgoing[2],helper[0]*outgoing[1]-helper[1]*outgoing[0]]),bitangent=[outgoing[1]*tangent[2]-outgoing[2]*tangent[1],outgoing[2]*tangent[0]-outgoing[0]*tangent[2],outgoing[0]*tangent[1]-outgoing[1]*tangent[0]],direction=[0,1,2].map(axis=>tangent[axis]*Math.cos(phi)*sine+bitangent[axis]*Math.sin(phi)*sine+outgoing[axis]*cosine);return{direction,pdf:this.evaluate(cosine),cosine};}
}

class DensityGridVolume {
  constructor(options={}){this.minimum=vector(options.minimum,[-1,-1,-1]);this.maximum=vector(options.maximum,[1,1,1]);this.dimensions=(options.dimensions||[1,1,1]).map(value=>Math.max(1,value|0));const count=this.dimensions[0]*this.dimensions[1]*this.dimensions[2];if(options.density&&options.density.length!==count)throw new RangeError(`Density grid requires ${count} values`);this.density=options.density?Float32Array.from(options.density):new Float32Array(count).fill(options.uniformDensity===undefined?1:options.uniformDensity);this.sigmaA=Math.max(0,Number(options.sigmaA)||0);this.sigmaS=Math.max(0,Number(options.sigmaS)||0);this.sigmaT=this.sigmaA+this.sigmaS;this.emission=vector(options.emission);this.phase=options.phase||new HenyeyGreensteinPhase(options.anisotropy||0);this.maximumDensity=this.density.reduce((maximum,value)=>Math.max(maximum,value),0);this.majorant=Math.max(0,options.majorant===undefined?this.maximumDensity*this.sigmaT:options.majorant);if(this.majorant+1e-8<this.maximumDensity*this.sigmaT)throw new RangeError("Volume majorant is lower than grid extinction");}
  index(x,y,z){return(z*this.dimensions[1]+y)*this.dimensions[0]+x;}
  sampleDensity(position){const uv=[0,1,2].map(axis=>(position[axis]-this.minimum[axis])/(this.maximum[axis]-this.minimum[axis]||1));if(uv.some(value=>value<0||value>1))return 0;const base=[],fraction=[];for(let axis=0;axis<3;axis++){const coordinate=uv[axis]*(this.dimensions[axis]-1),low=Math.floor(coordinate);base[axis]=Math.min(this.dimensions[axis]-1,low);fraction[axis]=coordinate-low;}let density=0;for(let z=0;z<2;z++)for(let y=0;y<2;y++)for(let x=0;x<2;x++){const ix=Math.min(this.dimensions[0]-1,base[0]+x),iy=Math.min(this.dimensions[1]-1,base[1]+y),iz=Math.min(this.dimensions[2]-1,base[2]+z),weight=(x?fraction[0]:1-fraction[0])*(y?fraction[1]:1-fraction[1])*(z?fraction[2]:1-fraction[2]);density+=this.density[this.index(ix,iy,iz)]*weight;}return density;}
  extinction(position){return this.sampleDensity(position)*this.sigmaT;}
  scattering(position){return this.sampleDensity(position)*this.sigmaS;}
  absorption(position){return this.sampleDensity(position)*this.sigmaA;}
  albedo(position){const extinction=this.extinction(position);return extinction?this.scattering(position)/extinction:0;}
}

class ParticipatingMediaIntegrator {
  constructor(options={}){this.maximumSteps=Math.max(1,options.maximumSteps||4096);this.stats={transmittanceQueries:0,freeFlightQueries:0,nullCollisions:0,realCollisions:0,scatteringEvents:0,absorptionEvents:0,stepLimit:0};}
  transmittance(volume,ray,distance,random=Math.random){this.stats.transmittanceQueries++;if(!(volume.majorant>0)||distance<=0)return 1;if(volume.maximumDensity===volume.density[0]&&volume.density.every(value=>value===volume.density[0]))return Math.exp(-volume.density[0]*volume.sigmaT*distance);let traveled=0,result=1;for(let step=0;step<this.maximumSteps;step++){traveled+=-Math.log(Math.max(1e-12,1-random()))/volume.majorant;if(traveled>=distance)return result;result*=Math.max(0,1-volume.extinction(point(ray,traveled))/volume.majorant);this.stats.nullCollisions++;if(result<=0)return 0;}this.stats.stepLimit++;return result;}
  sample(volume,ray,maximumDistance,random=Math.random){this.stats.freeFlightQueries++;if(!(volume.majorant>0))return{type:"escape",distance:maximumDistance,transmittance:1};let traveled=0;for(let step=0;step<this.maximumSteps;step++){traveled+=-Math.log(Math.max(1e-12,1-random()))/volume.majorant;if(traveled>=maximumDistance)return{type:"escape",distance:maximumDistance,transmittance:this.transmittance(volume,ray,maximumDistance,random)};const position=point(ray,traveled),extinction=volume.extinction(position);if(random()<extinction/volume.majorant){this.stats.realCollisions++;const albedo=extinction?volume.scattering(position)/extinction:0;if(random()<albedo){this.stats.scatteringEvents++;return{type:"scatter",distance:traveled,position,albedo,phase:volume.phase,emission:volume.emission.slice()};}this.stats.absorptionEvents++;return{type:"absorb",distance:traveled,position,albedo,emission:volume.emission.slice()};}this.stats.nullCollisions++;}this.stats.stepLimit++;return{type:"step-limit",distance:traveled,transmittance:0};}
  report(){return{maximumSteps:this.maximumSteps,stats:{...this.stats},method:"delta tracking and ratio tracking"};}
}
export { HenyeyGreensteinPhase, DensityGridVolume, ParticipatingMediaIntegrator, participatingMediaWGSL };
