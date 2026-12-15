import assert from "node:assert/strict";
import { DirectionalGuidingDistribution, PathGuidingField } from "../src/renderers/PathGuidingField.js";

const distribution=new DirectionalGuidingDistribution({zBins:4,phiBins:8,prior:1e-6});
for(let index=0;index<100;index++)distribution.record([1,0,0],[10,10,10],.5);
distribution.record([-1,0,0],[1,1,1],.5);distribution.commit({decay:0});
let integral=0;for(let index=0;index<distribution.binCount;index++)integral+=distribution.alias.pdf[index]*distribution.solidAngle;assert.ok(Math.abs(integral-distribution.solidAngle)<1e-12); // discrete probabilities sum to one; density integral tested below
let densityIntegral=0;for(let index=0;index<distribution.binCount;index++)densityIntegral+=distribution.alias.pdf[index]/distribution.solidAngle*distribution.solidAngle;assert.ok(Math.abs(densityIntegral-1)<1e-12);
assert.ok(distribution.pdf([1,0,0])>distribution.pdf([-1,0,0]));
const sampled=distribution.sample(.5,.01,.5,.5);assert.ok(Math.abs(Math.hypot(...sampled.direction)-1)<1e-12);assert.ok(sampled.pdf>0);

const field=new PathGuidingField({cellSize:1,zBins:4,phiBins:8,minimumSamples:2,guidedFraction:.75,maximumCells:2});
field.record([.1,.1,.1],[1,0,0],[4,4,4],.5);field.record([.2,.1,.1],[1,0,0],[4,4,4],.5);field.commit({decay:0});
const bsdf=(a,b)=>({direction:[0,0,1],pdf:1/(2*Math.PI),weight:[1,1,1]});
const guided=field.sample([.1,.1,.1],[0,.5,.01,.5,.5],bsdf,()=>1/(2*Math.PI));assert.equal(guided.technique,"guided");assert.ok(guided.pdf>0);
const fallback=field.sample([5,5,5],[0,.5,.5,.5,.5],bsdf,()=>1/(2*Math.PI));assert.equal(fallback.technique,"bsdf");assert.equal(fallback.pdf,1/(2*Math.PI));assert.equal(field.pdf([.1,.1,.1],guided.direction,1/(2*Math.PI)),guided.pdf);
field.record([2,0,0],[0,1,0],1,1);field.record([3,0,0],[0,1,0],1,1);assert.equal(field.cells.size,2);assert.equal(field.stats.cellsEvicted,1);
assert.equal(field.report().stats.guidedSamples,1);
console.log("v9 path guiding: ok");
