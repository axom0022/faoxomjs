import assert from "node:assert/strict";
import { InstancedBufferAttribute, InterleavedBuffer, InstancedInterleavedBuffer } from "../src/core/index.js";
import { InterleavedBufferAttribute } from "../src/core/InterleavedBufferAttribute.js";
import { InstancedBufferGeometry } from "../src/geometries/index.js";
import { Color, ColorManagement } from "../src/math/index.js";
import { WebGLRenderer } from "../src/renderers/WebGLRenderer.js";
import { WebGPURenderer } from "../src/renderers/WebGPURenderer.js";

const interleaved = new InterleavedBuffer(new Float32Array([
    1, 2, 3, .1, .2,
    4, 5, 6, .3, .4
]), 5);
const position = new InterleavedBufferAttribute(interleaved, 3, 0);
const uv = new InterleavedBufferAttribute(interleaved, 2, 3);
assert.equal(interleaved.count, 2);
assert.deepEqual([position.getX(1), position.getY(1), position.getZ(1)], [4, 5, 6]);
assert.ok(Math.abs(uv.getX(0) - .1) < 1e-7);
assert.ok(Math.abs(uv.getY(0) - .2) < 1e-7);
const version = interleaved.version;
position.setXYZ(1, 7, 8, 9);
assert.ok(interleaved.version > version);
assert.deepEqual(Array.from(interleaved.array.slice(5, 8)), [7, 8, 9]);

const instances = new InstancedInterleavedBuffer(new Float32Array(8), 4, 2);
assert.equal(instances.meshPerAttribute, 2);
assert.equal(instances.clone().meshPerAttribute, 2);
const instancedAttribute = new InstancedBufferAttribute(new Float32Array(12), 3, false, 4);
assert.equal(instancedAttribute.meshPerAttribute, 4);

const geometry = new InstancedBufferGeometry();
geometry.setAttribute("position", position);
geometry.setAttribute("uv", uv);
geometry.setAttribute("instanceOffset", instancedAttribute);
geometry.instanceCount = 12;
assert.equal(geometry.getAttribute("position"), position);
assert.equal(geometry.instanceCount, 12);
assert.deepEqual(geometry.boundingBox.min.toArray(), [1, 2, 3]);
assert.deepEqual(geometry.boundingBox.max.toArray(), [7, 8, 9]);
const geometryClone = geometry.clone();
assert.equal(geometryClone.instanceCount, 12);
assert.notEqual(geometryClone.getAttribute("position").data, interleaved);
assert.equal(geometryClone.getAttribute("position").data, geometryClone.getAttribute("uv").data);
assert.equal(geometryClone.getAttribute("instanceOffset").isInstancedBufferAttribute, true);

const uploads = [];
const renderer = Object.create(WebGLRenderer.prototype);
renderer.bufferCache = new WeakMap();
renderer.gl = {
    ARRAY_BUFFER: 34962,
    DYNAMIC_DRAW: 35048,
    STATIC_DRAW: 35044,
    createBuffer: () => ({}),
    bindBuffer: () => {},
    bufferData: (target, array) => uploads.push(array)
};
renderer.getBuffer(geometry, "position", position);
assert.equal(uploads[0], interleaved.array);
assert.equal(renderer.getAttributeStride(position), 5 * Float32Array.BYTES_PER_ELEMENT);
assert.equal(renderer.getAttributeOffset(uv), 3 * Float32Array.BYTES_PER_ELEMENT);
const webgpuRenderer = Object.create(WebGPURenderer.prototype);
const packedPosition = webgpuRenderer.deinterleaveAttribute(position);
assert.deepEqual(Array.from(packedPosition.array), [1, 2, 3, 7, 8, 9]);
assert.equal(webgpuRenderer.deinterleaveAttribute(position), packedPosition);
position.setXYZ(0, 10, 11, 12);
const updatedPackedPosition = webgpuRenderer.deinterleaveAttribute(position);
assert.equal(updatedPackedPosition, packedPosition);
assert.deepEqual(Array.from(updatedPackedPosition.array), [10, 11, 12, 7, 8, 9]);

ColorManagement.enabled = true;
const css = new Color("#808080");
assert.ok(Math.abs(css.r - 0.2158605001) < 1e-9);
assert.ok(Math.abs(css.g - 0.2158605001) < 1e-9);
assert.ok(Math.abs(css.b - 0.2158605001) < 1e-9);
const linear = new Color().setStyle("#808080", "srgb-linear");
assert.ok(Math.abs(linear.r - 128 / 255) < 1e-12);
const rgbLinear = new Color().setRGB(.5, .5, .5);
assert.equal(rgbLinear.r, .5);
ColorManagement.enabled = false;
assert.ok(Math.abs(new Color("#808080").r - 128 / 255) < 1e-12);
ColorManagement.enabled = true;

console.log("v9 compatibility foundations: ok");
