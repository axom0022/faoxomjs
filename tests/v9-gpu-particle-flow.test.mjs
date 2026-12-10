import assert from "node:assert/strict";
import { GPUParticleComputeSystem } from "../src/extras/GPUParticleComputeSystem.js";
import { ParticleFlowMap } from "../src/objects/ParticleFlowMap.js";

const writes = { buffers: [], textures: [], dispatches: [] };
const resource = () => ({ destroyed: false, destroy() { this.destroyed = true; } });
const device = {
    queue: { writeBuffer(buffer, offset, data) { writes.buffers.push({ buffer, offset, data: new Float32Array(data.buffer, data.byteOffset, data.byteLength / 4).slice() }); }, writeTexture(destination, data, layout, size) { writes.textures.push({ destination, data, layout, size }); }, submit() {} },
    createBuffer(options) { return { ...resource(), options }; },
    createTexture(options) { return { ...resource(), options, createView() { return { texture: this }; } }; },
    createShaderModule({ code }) { return { code }; },
    createComputePipeline(options) { return { options, getBindGroupLayout() { return {}; } }; },
    createBindGroup(options) { return options; },
    createCommandEncoder() { return { beginComputePass() { return { setPipeline() {}, setBindGroup() {}, dispatchWorkgroups(count) { writes.dispatches.push(count); }, end() {} }; }, finish() { return {}; } }; }
};
const flow = new ParticleFlowMap({ width: 2, height: 2, data: new Float32Array([1, 0, 0, 1, -1, 0, 0, -1]), boundsMin: { x: -2, y: -3 }, boundsMax: { x: 2, y: 3 }, strength: 2 });
const system = new GPUParticleComputeSystem(device, 8).setFlowMap(flow, { mode: "blend" }).init();
assert.match(system.computeShader, /sampleFlow/);
assert.equal(system.bindGroup.entries.length, 4);
assert.equal(writes.textures.length, 1);
assert.equal(writes.textures[0].layout.bytesPerRow % 256, 0);
system.seed(2, [{ position: [0, 0, 0], velocity: [0, 0, 0], life: 1 }]);
system.update(.016, { gravity: 9.81 });
const flowParams = writes.buffers.find(entry => entry.buffer === system.flowParamsBuffer).data;
assert.deepEqual(Array.from(flowParams.slice(0, 10)), [-2, -3, 2, 3, 2, 0, 0, 2, 2, 2]);
assert.equal(writes.dispatches[0], 1);
system.dispose();
assert.equal(system.pipeline, null);
console.log("v9 GPU particle flow: ok");
