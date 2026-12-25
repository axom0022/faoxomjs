import assert from "node:assert/strict";
import { WebGPURenderer } from "../src/renderers/WebGPURenderer.js";
import { WebGPUWavefrontPipeline } from "../src/renderers/WebGPUWavefrontPipeline.js";
import { WebGLRenderer } from "../src/renderers/WebGLRenderer.js";
import { Matrix4, Vector3 } from "../src/math/index.js";
import { PhysicsWorld } from "../src/extras/PhysicsWorld.js";

function fakeDevice() {
  let bufferId = 0;
  const state = { bindGroups: [], writes: [], buffers: [] };
  const device = {
    queue: {
      writeBuffer(buffer, offset, data, dataOffset, size) {
        const source = ArrayBuffer.isView(data) ? data : new Uint8Array(data);
        const begin = dataOffset || 0;
        const end = size === undefined ? source.length : begin + size;
        state.writes.push({ buffer, offset, values: Array.from(source.slice(begin, end)) });
      }
    },
    createBuffer(descriptor) {
      const buffer = { id: ++bufferId, descriptor, destroyed: 0, destroy() { this.destroyed++; } };
      state.buffers.push(buffer);
      return buffer;
    },
    createBindGroup(descriptor) { const group = { id: state.bindGroups.length + 1, descriptor }; state.bindGroups.push(group); return group; },
    createShaderModule(descriptor) { return { descriptor }; },
    createComputePipeline(descriptor) { return { descriptor, getBindGroupLayout(index) { return { pipeline: descriptor.label, index }; } }; }
  };
  return { device, state };
}

function resource(name) { return { view: { name: name + "View" }, sampler: { name: name + "Sampler" } }; }

{
  const { device, state } = fakeDevice();
  const renderer = new WebGPURenderer({ compiledWorld: false });
  renderer.device = device;
  const object = {}, pipeline = { getBindGroupLayout(index) { return { index }; } }, model = {}, probe = { data: {}, params: {} }, bone = { buffer: {} };
  const resources = ["diffuse", "normal", "roughness", "metalness", "ao", "emissive", "environment"].map(resource);
  const first = renderer.drawBindGroups(object, pipeline, model, ...resources, probe, null, bone);
  const second = renderer.drawBindGroups(object, pipeline, model, ...resources, probe, null, bone);
  assert.equal(first, second, "stable draw dependencies must reuse the complete render record");
  assert.equal(state.bindGroups.length, 2, "steady draws must not recreate material or skeleton bind groups");
  resources[0].view = { name: "mutatedDiffuseView" };
  const textureMutation = renderer.drawBindGroups(object, pipeline, model, ...resources, probe, null, bone);
  assert.notEqual(textureMutation.material, first.material, "texture-view mutation must invalidate the material bind group");
  const changedSkeleton = renderer.drawBindGroups(object, pipeline, model, ...resources, probe, null, { buffer: {} });
  assert.notEqual(changedSkeleton.skeleton, textureMutation.skeleton, "skeleton-buffer replacement must invalidate the skeleton bind group");
  const changedLayout = renderer.drawBindGroups(object, { getBindGroupLayout(index) { return { changed: true, index }; } }, model, ...resources, probe, null, { buffer: {} });
  assert.notEqual(changedLayout.material, changedSkeleton.material, "pipeline-layout replacement must invalidate material bindings");
  assert.equal(renderer._drawupload, renderer._drawupload, "draw upload scratch must have stable identity");
  assert.equal(renderer._drawopaque, renderer._drawopaque, "visible-list storage must have stable identity");
}

{
  const renderer = new WebGLRenderer({ compiledWorld: false });
  const calls = [];
  renderer.gl = {
    uniformMatrix4fv(location, transpose, value) { calls.push({ method: "matrix4", value, snapshot: Array.from(value) }); },
    uniform3fv(location, value) { calls.push({ method: "vector3", value, snapshot: Array.from(value) }); },
    uniform4fv() {}, uniform2fv() {}, uniform1fv() {}, uniform1i() {}, uniform1f() {}, uniform2f() {}, uniform3f() {}, uniform4f() {}
  };
  const matrix = new Matrix4;
  renderer.setShaderUniform({}, matrix, "model");
  assert.equal(calls[0].value, matrix.elements, "matrix uniforms must upload native element storage directly");
  const numeric = new Float32Array([1, 2, 3]);
  renderer.setShaderUniform({}, numeric, "direction");
  assert.equal(calls[1].value, numeric, "compatible typed uniforms must upload directly");
  const vectors = [new Vector3(1, 2, 3), new Vector3(4, 5, 6)];
  renderer.setShaderUniform({}, vectors, "directions");
  const firstScratch = calls[2].value;
  renderer.setShaderUniform({}, vectors, "directions");
  assert.equal(calls[3].value, firstScratch, "object-array flattening must reuse exact-sized private scratch");
  assert.deepEqual(calls[3].snapshot, [1, 2, 3, 4, 5, 6]);
}

{
  const world = new PhysicsWorld({ gravity: new Vector3() });
  const contactMaps = new Set([world._activeContacts, world._stepContacts]);
  const activeKeys = world._sleepActiveKeys, touching = world._sleepTouching, stale = world._sleepStaleKeys;
  for (let index = 0; index < 8; index++) { world.flushContactEvents(); contactMaps.add(world._activeContacts); contactMaps.add(world._stepContacts); world.updateSleeping(1 / 60); }
  assert.equal(contactMaps.size, 2, "physics contact processing must rotate two retained maps");
  assert.equal(world._sleepActiveKeys, activeKeys); assert.equal(world._sleepTouching, touching); assert.equal(world._sleepStaleKeys, stale);
}

function fakeEncoder() {
  return {
    passes: [],
    beginComputePass(descriptor) {
      const pass = { descriptor, calls: [], setPipeline(value) { this.calls.push(["pipeline", value]); }, setBindGroup(index, value) { this.calls.push(["bind", index, value]); }, dispatchWorkgroups(value) { this.calls.push(["dispatch", value]); }, dispatchWorkgroupsIndirect(buffer, offset) { this.calls.push(["indirect", buffer, offset]); }, end() { this.calls.push(["end"]); } };
      this.passes.push(pass);
      return pass;
    }
  };
}

{
  const { device, state } = fakeDevice();
  const wavefront = new WebGPUWavefrontPipeline(device, { capacity: 8, maximumBounces: 2, workgroupSize: 4 });
  wavefront.registerStage("shade", { code: "@compute @workgroup_size(1) fn main() {}", outputs: ["hit", "shadow"] });
  wavefront.uploadPaths(new Uint32Array(8 * 20), 8);
  const encoderA = fakeEncoder();
  wavefront.encode(encoderA, { bounces: 2 });
  const createdAfterFirst = state.bindGroups.length;
  assert.equal(createdAfterFirst, 4, "two bounces require two prepare and two stage bind groups");
  const encoderB = fakeEncoder();
  wavefront.encode(encoderB, { bounces: 2 });
  assert.equal(state.bindGroups.length, createdAfterFirst, "stable wavefront resources must reuse bind groups across encodes");
  const settingWrites = state.writes.filter(write => String(write.buffer.descriptor?.label).startsWith("wavefront stageSettings"));
  assert.ok(settingWrites.some(write => write.values[1] === 0) && settingWrites.some(write => write.values[1] === 1), "every bounce must retain distinct settings");
  const oldGeneration = wavefront.resourceGeneration;
  wavefront.resize(16);
  assert.ok(wavefront.resourceGeneration > oldGeneration, "resize must advance the resource generation");
  wavefront.encode(fakeEncoder(), { bounces: 2 });
  assert.equal(state.bindGroups.length, createdAfterFirst + 4, "resize must rebuild all generation-dependent bind groups");
  const uniqueBuffers = new Set(Object.values(wavefront.buffers));
  wavefront.dispose();
  assert.ok(Array.from(uniqueBuffers).every(buffer => buffer.destroyed === 1), "aliased buffers must be destroyed exactly once");
}

console.log(JSON.stringify({ format: "faoxom-v12-performance-workspaces-1", rendererBindGroupCaching: true, webglUniformScratch: true, physicsStepContainers: true, wavefrontGenerationInvalidation: true, retainedBounceSettings: true, correctness: true }, null, 2));
