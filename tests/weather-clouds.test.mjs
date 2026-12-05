import assert from "node:assert/strict";
import { WeatherSystem, WEATHER_PRESETS } from "../src/extras/WeatherSystem.js";
import { GPUCloudVolume, gpuCloudVolumeWGSL } from "../src/renderers/GPUCloudVolume.js";

const weather = new WeatherSystem({ seed: 7, preset: "clear", transitionSeconds: 1 });
weather.setPreset("storm").update(10).setWind(Math.PI / 2, 20);
const zone = weather.addZone({ x: 0, z: 0, radius: 100, state: { temperature: -10, precipitation: 1 } });
const local = weather.sample({ x: 0, z: 0 }), distant = weather.sample({ x: 1000, z: 0 });
assert.equal(local.precipitationType, "snow");
assert.equal(distant.precipitationType, "rain");
assert.ok(Math.abs(local.windX) < 1e-5 && local.windZ > 19);
assert.equal(weather.uniformData().length, 12);
assert.equal(weather.updateZone(zone, { radius: 50 }), true);
assert.equal(weather.removeZone(zone), true);
weather.setTarget({ lightningRate: 2 }).update(2);
assert.ok(weather.consumeEvents().length >= 1);
assert.equal(WEATHER_PRESETS.clear.coverage, .08);
assert.throws(() => weather.setPreset("unknown"), /Unknown weather preset/);

globalThis.GPUBufferUsage = { UNIFORM: 1, COPY_DST: 2, MAP_READ: 4 };
globalThis.GPUTextureUsage = { STORAGE_BINDING: 1, TEXTURE_BINDING: 2, COPY_SRC: 4 };
class Resource { createView(options) { return { resource: this, options }; } destroy() { this.destroyed = true; } }
const calls = [];
const pass = { setPipeline() {}, setBindGroup() {}, dispatchWorkgroups(...args) { calls.push(args); }, end() {} };
const device = {
    queue: { writeBuffer(buffer, offset, data) { calls.push([ "write", data.length ]); }, submit() { calls.push([ "submit" ]); } },
    createBuffer() { return new Resource; }, createTexture() { return new Resource; }, createShaderModule({ code }) { return { code }; },
    createComputePipeline() { return { getBindGroupLayout() { return {}; } }; }, createBindGroup() { return {}; },
    createCommandEncoder() { return { beginComputePass() { return pass; }, finish() { return {}; } }; }
};
const clouds = new GPUCloudVolume(device, { width: 8, height: 4, depth: 8, seed: 7 });
clouds.update(weather);
assert.deepEqual(calls.find(call => typeof call[0] === "number"), [ 2, 1, 2 ]);
assert.equal(clouds.report().stats.voxelsGenerated, 256);
assert.match(clouds.samplingWGSL(2, 3, "densityAt"), /@group\(2\) @binding\(3\)/);
assert.match(clouds.samplingWGSL(2, 3, "densityAt"), /marchCloudVolume/);
assert.match(gpuCloudVolumeWGSL, /texture_storage_3d<r32float/);
clouds.dispose(); clouds.dispose();
assert.throws(() => clouds.update(weather), /disposed/);
console.log("Weather and GPU clouds passed");
