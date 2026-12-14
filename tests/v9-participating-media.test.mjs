import assert from "node:assert/strict";
import { HenyeyGreensteinPhase, DensityGridVolume, ParticipatingMediaIntegrator, participatingMediaWGSL } from "../src/renderers/ParticipatingMedia.js";

const isotropic=new HenyeyGreensteinPhase(0);assert.ok(Math.abs(isotropic.evaluate(.4)-1/(4*Math.PI))<1e-12);const phaseSample=isotropic.sample([0,0,1],.25,.5);assert.ok(Math.abs(Math.hypot(...phaseSample.direction)-1)<1e-12);assert.ok(Math.abs(phaseSample.pdf-1/(4*Math.PI))<1e-12);
const forward=new HenyeyGreensteinPhase(.8);assert.ok(forward.evaluate(1)>forward.evaluate(-1));
const grid=new DensityGridVolume({minimum:[0,0,0],maximum:[1,1,1],dimensions:[2,2,2],density:[0,1,1,0,1,0,0,1],sigmaA:.25,sigmaS:.75,anisotropy:.5});assert.ok(Math.abs(grid.sampleDensity([.5,.5,.5])-.5)<1e-12);assert.equal(grid.extinction([2,2,2]),0);assert.equal(grid.majorant,1);
const uniform=new DensityGridVolume({uniformDensity:2,sigmaA:.25,sigmaS:.75,majorant:3});const integrator=new ParticipatingMediaIntegrator;const ray={origin:[0,0,0],direction:[1,0,0]};assert.ok(Math.abs(integrator.transmittance(uniform,ray,2,()=>.5)-Math.exp(-4))<1e-12);
const values=[.1,0,0],event=integrator.sample(uniform,ray,10,()=>values.shift()??.5);assert.equal(event.type,"scatter");assert.ok(event.distance>0&&event.distance<1);assert.equal(event.albedo,.75);
const vacuum=new DensityGridVolume({uniformDensity:0,sigmaA:1,sigmaS:1});assert.deepEqual(integrator.sample(vacuum,ray,5,()=>.5),{type:"escape",distance:5,transmittance:1});assert.match(participatingMediaWGSL,/ratioTrackingUpdate/);assert.equal(integrator.report().method,"delta tracking and ratio tracking");
console.log("v9 participating media: ok");
