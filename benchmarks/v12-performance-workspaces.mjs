import { performance } from "node:perf_hooks";
import { WebGPURenderer } from "../src/renderers/WebGPURenderer.js";
import { WebGPUWavefrontPipeline } from "../src/renderers/WebGPUWavefrontPipeline.js";

function median(values) { const sorted = values.slice().sort((a, b) => a - b); return sorted[sorted.length >> 1]; }
function measure(work, rounds = 9) { const samples = []; for (let round = 0; round < rounds + 2; round++) { const start = performance.now(); work(); const elapsed = performance.now() - start; if (round >= 2) samples.push(elapsed); } return { medianMs: median(samples), samplesMs: samples }; }
function resource() { return { view: {}, sampler: {} }; }
function rendererWorkload(iterations, invalidate) {
  const renderer = new WebGPURenderer({ compiledWorld: false });
  renderer.device = { createBindGroup(descriptor) { let checksum = descriptor.entries.length; for (const entry of descriptor.entries) checksum += entry.binding; return { checksum }; } };
  const object = {}, pipeline = { getBindGroupLayout() { return {}; } }, model = {}, probe = { data: {}, params: {} }, bone = { buffer: {} }, resources = Array.from({ length: 7 }, resource);
  return function() { let checksum = 0; for (let index = 0; index < iterations; index++) { if (invalidate) renderer._drawrecords = new WeakMap; const record = renderer.drawBindGroups(object, pipeline, model, ...resources, probe, null, bone); checksum += record.material.checksum; } if (!checksum) throw new Error("invalid renderer benchmark"); };
}
function fakeWavefrontDevice() {
  return { queue: { writeBuffer() {} }, createBuffer(descriptor) { return { descriptor, destroy() {} }; }, createBindGroup(descriptor) { let checksum = descriptor.entries.length; for (const entry of descriptor.entries) checksum += entry.binding; return { checksum }; }, createShaderModule() { return {}; }, createComputePipeline(descriptor) { return { descriptor, getBindGroupLayout() { return {}; } }; } };
}
function encoder() { return { beginComputePass() { return { setPipeline() {}, setBindGroup() {}, dispatchWorkgroups() {}, dispatchWorkgroupsIndirect() {}, end() {} }; } }; }
function wavefrontWorkload(iterations, invalidate) {
  const pipeline = new WebGPUWavefrontPipeline(fakeWavefrontDevice(), { capacity: 64, maximumBounces: 4 });
  pipeline.registerStage("shade", { code: "@compute @workgroup_size(1) fn main() {}", outputs: ["hit", "shadow"] });
  return function() { for (let index = 0; index < iterations; index++) { if (invalidate) { pipeline.prepareBindGroups.clear(); pipeline.stageBindGroups.clear(); } pipeline.encode(encoder(), { bounces: 4 }); } };
}
const rendererCold = measure(rendererWorkload(50000, true)), rendererCached = measure(rendererWorkload(50000, false));
const wavefrontCold = measure(wavefrontWorkload(5000, true)), wavefrontCached = measure(wavefrontWorkload(5000, false));
const report = { format: "faoxom-v12-performance-workspaces-benchmark-1", methodology: { rounds: 9, warmups: 2, statistic: "median", rendererDrawsPerRound: 50000, wavefrontEncodesPerRound: 5000, wavefrontBounces: 4 }, rendererBindGroups: { rebuildMedianMs: rendererCold.medianMs, cachedMedianMs: rendererCached.medianMs, speedup: rendererCold.medianMs / rendererCached.medianMs, rebuildSamplesMs: rendererCold.samplesMs, cachedSamplesMs: rendererCached.samplesMs }, wavefrontBindGroups: { rebuildMedianMs: wavefrontCold.medianMs, cachedMedianMs: wavefrontCached.medianMs, speedup: wavefrontCold.medianMs / wavefrontCached.medianMs, rebuildSamplesMs: wavefrontCold.samplesMs, cachedSamplesMs: wavefrontCached.samplesMs } };
console.log(JSON.stringify(report, null, 2));
