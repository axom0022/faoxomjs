import assert from "node:assert/strict";
import { LightAliasTable, EmissiveTriangleSampler, GPULightTree } from "../src/renderers/GPULightTree.js";

const alias=new LightAliasTable([1,3]);
assert.equal(alias.sample(.1,.9).index,1);
assert.deepEqual(Array.from(alias.pdf),[.25,.75]);
const triangles=[
  {a:[0,0,0],b:[2,0,0],c:[0,2,0],material:0},
  {a:[0,0,1],b:[1,0,1],c:[0,1,1],material:1},
  {a:[0,0,2],b:[1,0,2],c:[0,1,2],material:2}
],materials=[{emission:[2,2,2]},{emission:[1,1,1],emissionStrength:2},{emission:[0,0,0]}];
const emissive=new EmissiveTriangleSampler(triangles,materials);
assert.equal(emissive.triangles.length,2);
const selected=emissive.sample(.1,.2,.25);
assert.equal(selected.triangle,0);
assert.ok(Math.abs(selected.barycentric.reduce((a,b)=>a+b,0)-1)<1e-12);
assert.ok(selected.areaPdf>0);
assert.equal(emissive.pack().records.length,40);

const lights=[
  {position:[-4,0,0],color:[1,1,1],intensity:2},
  {position:[4,0,0],color:[1,1,1],intensity:2},
  {position:[0,20,0],color:[1,1,1],intensity:1},
  {position:[0,0,10],color:[1,0,0],intensity:4}
];
const tree=new GPULightTree(lights,{leafSize:1,minimumDistance:.1});
assert.equal(tree.nodes.length,7);
assert.equal(tree.order.length,4);
const sample=tree.sample([-3.9,0,0],[.01,.5]);
assert.equal(sample.index,0);
assert.ok(sample.pdf>0&&sample.pdf<=1);
assert.equal(tree.pack().nodes.byteLength,tree.nodes.length*48);
const topology=tree.order.slice();
tree.refit(lights.map((light,index)=>({...light,position:[light.position[0]+index,light.position[1],light.position[2]]})));
assert.deepEqual(tree.order,topology);
assert.equal(tree.report().stats.refits,1);
assert.throws(()=>tree.refit(lights.slice(1)),/unchanged light count/);
console.log("v9 GPU light tree: ok");
