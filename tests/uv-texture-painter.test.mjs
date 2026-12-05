import assert from "node:assert/strict";
import { Geometry } from "../src/geometries/Geometry.js";
import { UVTexturePainter } from "../src/textures/UVTexturePainter.js";

const painter = new UVTexturePainter(8, 8);
painter.paintPoint(.5, .5, [ 1, 0, 0, 1 ], { radius: 1, hardness: 1 });
const center = painter.sample(.5, .5);
assert.ok(center[0] > 240 && center[1] === 0 && center[3] === 255);
assert.ok(painter.report().coverage > 0 && painter.report().coverage < 1);
painter.inpaint(8);
assert.equal(painter.report().coverage, 1);
assert.ok(painter.sample(0, 0)[0] > 200);
const texture = painter.toTexture();
assert.equal(texture.width, 8);
assert.equal(texture.data, painter.data);
assert.equal(texture.flipY, false);

const triangle = new UVTexturePainter(16, 16);
triangle.rasterizeTriangle([ .1, .1 ], [ .9, .1 ], [ .5, .9 ], [ 1, 0, 0, 1 ], [ 0, 1, 0, 1 ], [ 0, 0, 1, 1 ]);
assert.ok(triangle.report().coveredPixels > 50);
assert.equal(triangle.report().stats.triangles, 1);
const middle = triangle.sample(.5, .4);
assert.ok(middle[0] > 0 && middle[1] > 0 && middle[2] > 0);

const geometry = new Geometry;
geometry.setAttribute("uv", new Float32Array([ 0, 0, 1, 0, 0, 1 ]), 2);
geometry.setAttribute("position", new Float32Array([ 0, 0, 0, 1, 0, 0, 0, 1, 0 ]), 3);
geometry.setAttribute("color", new Float32Array([ 1, 1, 1, 1, 0, 0, 0, 1, 0 ]), 3);
const atlas = new UVTexturePainter(8, 8).rasterizeGeometry(geometry);
assert.equal(atlas.report().stats.triangles, 1);
atlas.paintStroke([ [ .1, .1 ], [ .9, .9 ] ], [ 0, 0, 1, 1 ], { radius: 1, spacing: 1 });
assert.equal(atlas.report().stats.strokes, 1);
assert.throws(() => new UVTexturePainter(4, 4).setImage(new Uint8Array(3)), /size does not match/);
console.log("UV texture painter passed");
