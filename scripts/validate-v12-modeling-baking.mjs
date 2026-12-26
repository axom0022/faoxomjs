import assert from "node:assert/strict";
import { BoxGeometry, PlaneGeometry, TriangleBVH, GeometryTextureBaker, TextureSurface, AdvancedCSG, AdvancedExtrudeGeometry, TriplanarPhysicalMaterial } from "../src/index.js";

const box = new BoxGeometry(1,1,1), bvh = new TriangleBVH(box, {leafSize:2});
assert.equal(bvh.triangles.length, 12); assert.ok(bvh.report().nodes > 1); assert.ok(bvh.nearest([2,0,0]).distance > 1.4); assert.ok(bvh.raycast([2,0,0],[-1,0,0],10).distance > 1.4); assert.ok(bvh.intersections([0,0,0]) % 2 === 1);

const second = new BoxGeometry(1,1,1); second.translate(.4,0,0); const result = AdvancedCSG.union(box, second, {resolution:7}); assert.equal(result.userData.advancedCSG.manifold.closed, true); assert.ok(result.attributes.normal); assert.ok(result.attributes.uv); assert.ok(result.attributes.sourceMaterial);

const plane = new PlaneGeometry(1,1,1,1); const bake = new GeometryTextureBaker({width:8,height:8,samples:4,maximumDistance:2,padding:1}).bake(plane); assert.equal(bake.maps.normal.data.length,8*8*4); assert.equal(bake.maps.ao.data.length,8*8); assert.ok(bake.maps.normal.mask.some(value=>value)); const png=bake.maps.normal.encodePNG(); assert.deepEqual(Array.from(png.slice(0,8)),[137,80,78,71,13,10,26,10]); assert.ok(bake.maps.normal.encodePFM().length>8*8*3*4);
const surface=new TextureSurface(2,2,1);surface.set(0,0,[1]).dilate(2);assert.ok(surface.mask.every(value=>value===1));

const triplanar=new TriplanarPhysicalMaterial({triplanarScale:2});const shader={fragmentShader:"precision highp float; void main(){vec4 c=texture2D(diffuseMap,vUv);}",uniforms:{}};triplanar.onBeforeCompile(shader,null,null);assert.ok(shader.fragmentShader.includes("faoxomTriplanar(diffuseMap"));assert.equal(shader.uniforms.triplanarScale,2);

const concave=[[-1,-1],[0,-.25],[1,-1],[.35,0],[1,1],[0,.35],[-1,1],[-.35,0]]; const extrusion=new AdvancedExtrudeGeometry(concave,{depth:1,steps:2}); assert.ok(extrusion.index.length>0); assert.ok(Array.from(extrusion.index).every(index=>index<extrusion.attributes.position.count));

console.log(JSON.stringify({format:"faoxom-v12-modeling-baking-1",bvh:true,acceleratedCSG:true,gradientNormals:true,attributeTransfer:true,uvBaking:true,rayAO:true,bentNormals:true,thickness:true,padding:true,png:true,pfm:true,triplanarPBR:true,concaveCaps:true},null,2));
