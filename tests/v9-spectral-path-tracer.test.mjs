import assert from "node:assert/strict";
import { SpectralPathTracingProvider } from "../src/renderers/BrowserPathTracingProvider.js";
import { BrowserPathTracedPhotoMode } from "../src/renderers/AutonomousRendering.js";

const camera={position:[0,0,4],target:[0,0,0],up:[0,1,0],fov:20},emissiveScene={materials:[{color:[1,.1,.05],emission:[3,.2,.05],emissionStrength:2,thinFilmThickness:450,thinFilmIor:1.4}],spheres:[{center:[0,0,0],radius:1,material:0}],environment:[0,0,0]};
const provider=new SpectralPathTracingProvider({width:1,height:1,maxBounces:5,samplesPerCall:31,wavelengthSamples:31,seed:18}),first=await provider.renderSample(emissiveScene,camera,{sample:0}),again=await provider.renderSample(emissiveScene,camera,{sample:0});assert.deepEqual(first,again);assert.equal(first.length,4);assert.ok(first[0]>0||first[1]>0||first[2]>0);assert.equal(first[3],1);let report=provider.report();assert.equal(report.spectral.wavelengthSamples,31);assert.equal(report.spectral.materials,1);assert.ok(report.stats.spectralPaths>=62);assert.ok(report.stats.thinFilmEvaluations>0);

const glassScene={materials:[{color:[.95,.98,1],transmission:1,ior:1.5,dispersion:.12}],spheres:[{center:[0,0,0],radius:1,material:0}],environment:[.5,.5,.5]},glass=new SpectralPathTracingProvider({width:1,height:1,maxBounces:8,samplesPerCall:31,wavelengthSamples:31,seed:3}),glassImage=await glass.renderSample(glassScene,camera,{sample:1});assert.ok(glassImage[0]>=0&&glassImage[1]>=0&&glassImage[2]>=0);assert.ok(glass.report().stats.dispersivePaths>0);

const mode=new BrowserPathTracedPhotoMode(provider,{maxSamples:2,timeBudgetMs:1000});mode.start(emissiveScene,camera);await mode.step();assert.equal(mode.state,"complete");assert.equal(mode.result().length,4);
assert.throws(()=>new SpectralPathTracingProvider({wavelengthSamples:7}).setScene({materials:[{reflectanceSpectrum:[1,2]}]}),/sample count/);
console.log("v9 spectral path tracer: ok");
