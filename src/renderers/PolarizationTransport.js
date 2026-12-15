const polarizationTransportWGSL=/* wgsl */`
fn stokesRotate(stokes:vec4<f32>,angle:f32)->vec4<f32>{let c=cos(2.0*angle);let s=sin(2.0*angle);return vec4<f32>(stokes.x,c*stokes.y+s*stokes.z,-s*stokes.y+c*stokes.z,stokes.w);}
fn applyMueller(matrix:array<vec4<f32>,4>,stokes:vec4<f32>)->vec4<f32>{return vec4<f32>(dot(matrix[0],stokes),dot(matrix[1],stokes),dot(matrix[2],stokes),dot(matrix[3],stokes));}
fn dielectricReflectionMueller(cosine:f32,etaI:f32,etaT:f32)->array<vec4<f32>,4>{let sinT2=(etaI/etaT)*(etaI/etaT)*max(0.0,1.0-cosine*cosine);if(sinT2>=1.0){return array<vec4<f32>,4>(vec4<f32>(1,0,0,0),vec4<f32>(0,1,0,0),vec4<f32>(0,0,1,0),vec4<f32>(0,0,0,1));}let cosT=sqrt(1.0-sinT2);let rs=(etaI*cosine-etaT*cosT)/(etaI*cosine+etaT*cosT);let rp=(etaT*cosine-etaI*cosT)/(etaT*cosine+etaI*cosT);let Rs=rs*rs;let Rp=rp*rp;let a=.5*(Rs+Rp);let b=.5*(Rs-Rp);let c=rs*rp;return array<vec4<f32>,4>(vec4<f32>(a,b,0,0),vec4<f32>(b,a,0,0),vec4<f32>(0,0,c,0),vec4<f32>(0,0,0,c));}`;
class StokesVector {
 constructor(I=1,Q=0,U=0,V=0){this.values=Float64Array.from([I,Q,U,V]);this.clamp();}
 get I(){return this.values[0];}get Q(){return this.values[1];}get U(){return this.values[2];}get V(){return this.values[3];}
 clamp(){this.values[0]=Math.max(0,this.values[0]);const polarized=Math.hypot(this.values[1],this.values[2],this.values[3]);if(polarized>this.values[0]&&polarized>0){const scale=this.values[0]/polarized;for(let i=1;i<4;i++)this.values[i]*=scale;}return this;}
 degree(){return this.I?Math.hypot(this.Q,this.U,this.V)/this.I:0;}linearDegree(){return this.I?Math.hypot(this.Q,this.U)/this.I:0;}angle(){return.5*Math.atan2(this.U,this.Q);}clone(){return new StokesVector(...this.values);}
}
class MuellerMatrix {
 constructor(values){this.values=Float64Array.from(values||[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);if(this.values.length!==16)throw new RangeError("Mueller matrix requires 16 values");}
 apply(stokes){const source=stokes instanceof StokesVector?stokes.values:stokes,result=new Array(4).fill(0);for(let row=0;row<4;row++)for(let column=0;column<4;column++)result[row]+=this.values[row*4+column]*source[column];return new StokesVector(...result);}
 multiply(other){const result=new Array(16).fill(0);for(let row=0;row<4;row++)for(let column=0;column<4;column++)for(let k=0;k<4;k++)result[row*4+column]+=this.values[row*4+k]*other.values[k*4+column];return new MuellerMatrix(result);}
 static rotation(angle){const c=Math.cos(2*angle),s=Math.sin(2*angle);return new MuellerMatrix([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1]);}
 static linearPolarizer(angle=0,transmission=1){const base=new MuellerMatrix([.5,.5,0,0,.5,.5,0,0,0,0,0,0,0,0,0,0]),rotation=MuellerMatrix.rotation(angle);return MuellerMatrix.rotation(-angle).multiply(base).multiply(rotation).scale(transmission);}
 scale(value){return new MuellerMatrix(Array.from(this.values,entry=>entry*value));}
 static dielectricReflection(cosine,etaIncident=1,etaTransmit=1.5){cosine=Math.max(0,Math.min(1,cosine));const ratio=etaIncident/etaTransmit,sinT2=ratio*ratio*(1-cosine*cosine);if(sinT2>=1)return new MuellerMatrix;const cosT=Math.sqrt(1-sinT2),rs=(etaIncident*cosine-etaTransmit*cosT)/(etaIncident*cosine+etaTransmit*cosT),rp=(etaTransmit*cosine-etaIncident*cosT)/(etaTransmit*cosine+etaIncident*cosT),Rs=rs*rs,Rp=rp*rp,a=.5*(Rs+Rp),b=.5*(Rs-Rp),c=rs*rp;return new MuellerMatrix([a,b,0,0,b,a,0,0,0,0,c,0,0,0,0,c]);}
}
class PolarizationSpectrum {
 constructor(wavelengths=[550]){this.wavelengths=Float32Array.from(wavelengths);this.stokes=Array.from(wavelengths,()=>new StokesVector);}
 apply(matrixOrFunction,referenceAngle=0){const rotateIn=MuellerMatrix.rotation(referenceAngle),rotateOut=MuellerMatrix.rotation(-referenceAngle);for(let index=0;index<this.stokes.length;index++){const matrix=typeof matrixOrFunction==="function"?matrixOrFunction(this.wavelengths[index],index):matrixOrFunction;this.stokes[index]=rotateOut.apply(matrix.apply(rotateIn.apply(this.stokes[index])));}return this;}
 intensity(){return Float32Array.from(this.stokes,value=>value.I);}degree(){return Float32Array.from(this.stokes,value=>value.degree());}
 report(){return{wavelengths:Array.from(this.wavelengths),intensity:Array.from(this.intensity()),degreeOfPolarization:Array.from(this.degree())};}
}
export { StokesVector, MuellerMatrix, PolarizationSpectrum, polarizationTransportWGSL };
