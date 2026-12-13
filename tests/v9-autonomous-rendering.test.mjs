import assert from "node:assert/strict";
import { AutomaticMaterialDistiller, AutomaticRenderPathCompiler, BrowserPathTracedPhotoMode, DifferentiableRenderer, ShaderHotSwapManager, SmartQualityGovernor, SpectralRenderingMode } from "../src/renderers/AutonomousRendering.js";

const compiler=new AutomaticRenderPathCompiler({memoryBudgetMB:512});
const plan=compiler.compile({objects:50000,lights:100,materials:500,virtualGeometry:true,rayQueries:true},{backend:"webgpu",features:["storageBuffers","indirectDraw","integerTargets","multipleRenderTargets","compute"],memoryBudgetMB:512});
assert.equal(plan.path,"hybrid");assert.equal(plan.features.virtualGeometry,true);assert.equal(compiler.compile(plan.profile,{backend:"webgpu",features:["storageBuffers","indirectDraw","integerTargets","multipleRenderTargets","compute"]}).path,"hybrid");
const fallback=compiler.compile({objects:20,transparentRatio:.8},{backend:"webgl2",features:[],memoryBudgetMB:128});assert.equal(fallback.path,"forward");assert.ok(fallback.candidates.some(value=>!value.valid));

const distiller=new AutomaticMaterialDistiller({maxTextures:2,errorThreshold:.1});
const material={type:"PhysicalMaterial",map:{id:1},normalMap:{id:2},roughnessMap:{id:3},transmissionMap:{id:4},transmission:1,roughness:.4,metalness:.2};
const distilled=distiller.distill(material,{backend:"webgpu"});assert.equal(distilled.textures.length,2);assert.equal(distilled.removedTextures.length,2);assert.equal(distiller.distill(material,{backend:"webgpu"}),distilled);assert.ok(distilled.featureMask>0);

const destroyed=[];let sequence=0;
const hot=new ShaderHotSwapManager({retireFrames:2});hot.register("main",{id:0},async source=>{const id=++sequence;if(source==="bad")throw new Error("compile");return{id,destroy(){destroyed.push(id);}};});
assert.equal((await hot.request("main","bad")).ok,false);assert.equal((await hot.request("main","good")).ok,true);assert.equal(hot.current("main").id,0);hot.beginFrame();assert.equal(hot.current("main").id,2);hot.beginFrame();hot.beginFrame();assert.equal(hot.report().stats.retired,1);
// Verify deterministic out-of-order completion using a fresh manager.
const race=new ShaderHotSwapManager();let resolveSlow;race.register("r",null,source=>source==="slow"?new Promise(resolve=>{resolveSlow=resolve;}):Promise.resolve({id:"fast",destroy(){}}));const slow=race.request("r","slow");await Promise.resolve();await race.request("r","fast");resolveSlow({id:"slow",destroy(){destroyed.push("slow");}});assert.equal((await slow).superseded,true);race.beginFrame();assert.equal(race.current("r").id,"fast");
const spectral=new SpectralRenderingMode({samples:31});const white=spectral.rgbToSpectrum([1,1,1]),filtered=spectral.multiply(white,spectral.blackbody(6500)),rgb=spectral.spectrumToRGB(filtered);assert.equal(white.length,31);assert.ok(rgb.r>=0&&rgb.g>=0&&rgb.b>=0);assert.throws(()=>spectral.multiply(new Float32Array(2),white),/mismatch/);

const differentiable=new DifferentiableRenderer({render:async parameters=>new Float32Array([parameters.x]),loss:(image,target)=>(image[0]-target[0])**2},{epsilon:1e-4});const gradient=await differentiable.gradient({x:0},new Float32Array([2]));assert.ok(Math.abs(gradient.x+4)<1e-3);const optimized=await differentiable.optimize({x:0},new Float32Array([2]),{iterations:25,learningRate:.2,parameters:["x"]});assert.ok(Math.abs(optimized.parameters.x-2)<.001);

const photo=new BrowserPathTracedPhotoMode({renderSample:async(scene,camera,{sample})=>new Float32Array([sample,2])},{maxSamples:3,timeBudgetMs:100});photo.start({},{});await photo.step();assert.equal(photo.report().state,"complete");assert.equal(photo.result()[0],1);assert.equal(photo.result()[1],2);photo.invalidate("camera-2");assert.equal(photo.report().state,"running");assert.equal(photo.report().samples,0);

const target={quality:null};const governor=new SmartQualityGovernor({targetFps:60,degradeFrames:2,upgradeFrames:2});governor.register("render",target,[{quality:"low"},{quality:"high"}],(object,value)=>Object.assign(object,value));governor.sample({frameMs:30}).sample({frameMs:30});assert.equal(target.quality,"low");for(let i=0;i<30;i++)governor.sample({frameMs:2});assert.equal(target.quality,"high");assert.equal(governor.report().stats.changes,2);

console.log("v9 autonomous rendering: ok");
