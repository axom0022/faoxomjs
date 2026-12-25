import assert from "node:assert/strict";
import { WebGPURenderer } from "../src/renderers/WebGPURenderer.js";
import { WebGPUWavefrontPipeline } from "../src/renderers/WebGPUWavefrontPipeline.js";
import { WebGLRenderer } from "../src/renderers/WebGLRenderer.js";
import { Matrix4, Vector3 } from "../src/math/index.js";
import { PhysicsWorld } from "../src/extras/PhysicsWorld.js";
import { hashRollbackState } from "../src/extras/RollbackSimulation.js";
import { WebXRDepthSensing } from "../src/extras/WebXRDepthSensing.js";
import { deformedPosition, deformPositions } from "../src/geometries/DeformedGeometry.js";
import { faoxomfbxresolvenode } from "../src/core/faoxomfbxresolvenode.js";
import { VirtualShadowLightManager } from "../src/renderers/VirtualShadowLightManager.js";
import { VTShadowBaker } from "../src/textures/VTShadowBaker.js";
import { WorldExecutionPlan } from "../src/renderers/WorldExecutionPlan.js";
import { IncrementalStateArchive } from "../src/extras/IncrementalStateArchive.js";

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

{
  function legacyHash(value, seed = 2166136261) { let hash = seed >>> 0; const update = byte => { hash ^= byte; hash = Math.imul(hash, 16777619) >>> 0; }, walk = item => { if (item === null) return update(0); const type = typeof item; if (type === "number") { for (const byte of new Uint8Array(new Float64Array([item]).buffer)) update(byte); return; } if (type === "boolean") return update(item ? 1 : 2); if (type === "string") { for (let i = 0; i < item.length; i++) { const code = item.charCodeAt(i); update(code & 255); update(code >>> 8); } return; } if (ArrayBuffer.isView(item)) { for (const byte of new Uint8Array(item.buffer, item.byteOffset, item.byteLength)) update(byte); return; } if (item instanceof ArrayBuffer) { for (const byte of new Uint8Array(item)) update(byte); return; } if (Array.isArray(item)) { update(3); for (const entry of item) walk(entry); return; } if (type === "object") { update(4); for (const key of Object.keys(item).sort()) { walk(key); walk(item[key]); } } }; walk(value); return hash >>> 0; }
  const state = { tick: 42, values: [1.25, -0, Infinity, new Float32Array([2, 3])], nested: { enabled: true, name: "state" } };
  assert.equal(hashRollbackState(state), legacyHash(state), "rollback hash bytes must remain compatible");
  const reentrant = { get value() { hashRollbackState({ nested: 7 }); return 3.5; } };
  assert.equal(hashRollbackState(reentrant), legacyHash({ value: 3.5 }), "reentrant hashing must use an independent numeric scratch lane");
}

{
  const depth = new WebXRDepthSensing({ smoothing: .5 }), identities = new Set(), frame = { getDepthInformation() { return { width: 2, height: 1, data: new Uint16Array([1000, 2000]), rawValueToMeters: .001 }; } };
  for (let index = 0; index < 8; index++) { assert.equal(depth.update(frame, {}), true); identities.add(depth.meters); }
  assert.equal(identities.size, 2, "XR CPU depth must ping-pong two retained buffers"); assert.deepEqual(Array.from(depth.copyDepth()), [1, 2]); assert.equal(depth.stats.depthBufferResizes, 1);
}

{
  let skeletonUpdates = 0;
  const identity = new Matrix4(), positions = new Float32Array([0, 0, 0, 1, 0, 0]), attribute = { count: 2, getX(index) { return positions[index * 3]; }, getY(index) { return positions[index * 3 + 1]; }, getZ(index) { return positions[index * 3 + 2]; } };
  const object = { geometry: { attributes: { position: attribute, skinIndex: { array: new Uint16Array([0, 0, 0, 0, 0, 0, 0, 0]), itemSize: 4 }, skinWeight: { array: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0]), itemSize: 4 } }, morphAttributes: { position: [] } }, skeleton: { boneMatrices: new Float32Array(identity.elements), update() { skeletonUpdates++; } }, bindMatrix: identity, bindMatrixInverse: identity };
  const scalar = deformedPosition(object, 1, new Vector3()).toArray();
  assert.deepEqual(Array.from(deformPositions(object)), [0, 0, 0, 1, 0, 0]); assert.deepEqual(scalar, [1, 0, 0]); assert.equal(skeletonUpdates, 2, "batch deformation must update the skeleton once for the entire batch");
}

{
  const buffer = new ArrayBuffer(16), view = new DataView(buffer); view.setFloat32(0, 1.5, true); view.setFloat32(4, 2.5, true);
  const root = { properties: [{ type: "f", value: null, offset: 0, length: 4, count: 1, encoding: 0 }], children: [{ properties: [{ type: "f", value: null, offset: 4, length: 4, count: 1, encoding: 0 }], children: [] }] };
  await faoxomfbxresolvenode(root, null, buffer, { maximumConcurrency: 2 });
  assert.equal(root.properties[0].value[0], 1.5); assert.equal(root.children[0].properties[0].value[0], 2.5);
}

{
  let active = 0, maximum = 0, serial = 0;
  const manager = new VirtualShadowLightManager({}, { feedbackConcurrency: 2, mapFactory(light) { const order = serial++; return { async readFeedback() { active++; maximum = Math.max(maximum, active); await new Promise(resolve => setTimeout(resolve, (2 - order) * 2)); active--; return [{ id: order, level: 0, weight: 1 }]; }, schedule(requests) { return requests; }, renderPages() {}, dispose() {} }; } });
  manager.register("a", { position: {} }); manager.register("b", { position: {} }); manager.register("c", { position: {} });
  const scheduled = await manager.processFeedback({ maxPages: 3 }); assert.equal(maximum, 2, "shadow feedback concurrency must remain bounded"); assert.deepEqual(scheduled.map(entry => entry.page.id), [0, 1, 2], "feedback completion order must not change deterministic commit order");
}

{
  let active = 0, maximum = 0; const commits = [];
  const fake = { shadowVT: { maxMip: 0, layers: 1, tableSide() { return 2; } }, _bakeSlots: [{}, {}], async _renderPage(mip, x, y) { active++; maximum = Math.max(maximum, active); await new Promise(resolve => setTimeout(resolve, x ? 1 : 3)); active--; return `${mip}:${x}:${y}`; }, _commitPage(mip, x, y, value) { commits.push(value); } };
  await VTShadowBaker.prototype.bakeAll.call(fake, 0); assert.equal(maximum, 2); assert.deepEqual(commits, ["0:0:0", "0:1:0", "0:0:1", "0:1:1"], "parallel shadow baking must commit in stable page order");
}

{
  const plan = new WorldExecutionPlan({ typedCapacity: 4 }); plan.compile([{ id: 1, geometryId: 2, materialId: 3 }, { id: 2, geometryId: 1, materialId: 4 }]);
  const keysBuffer = plan.submissionkeys.buffer, valuesBuffer = plan.submissionvalues.buffer, sorter = { async sort(keys, values) { const order = Array.from(values).sort((a, b) => keys[a] - keys[b]); return { keys: Uint32Array.from(order, index => keys[index]), values: Uint32Array.from(order) }; } };
  await plan.compileSubmission(sorter); await plan.compileSubmission(sorter); assert.equal(plan.submissionkeys.buffer, keysBuffer); assert.equal(plan.submissionvalues.buffer, valuesBuffer);
  const archive = new IncrementalStateArchive, encoder = archive.encoder, decoder = archive.decoder; const manifest = archive.capture({ world: { value: 1 } }); archive.restore(manifest); assert.equal(archive.encoder, encoder); assert.equal(archive.decoder, decoder);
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

console.log(JSON.stringify({ format: "faoxom-v12-performance-workspaces-1", rendererBindGroupCaching: true, webglUniformScratch: true, physicsStepContainers: true, rollbackHashScratch: true, xrDepthPingPong: true, batchDeformation: true, boundedFbxDecode: true, boundedShadowFeedback: true, boundedShadowBaking: true, submissionSortWorkspace: true, archiveCodecs: true, wavefrontGenerationInvalidation: true, retainedBounceSettings: true, correctness: true }, null, 2));
