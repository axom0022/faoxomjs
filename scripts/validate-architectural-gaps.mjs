import assert from "node:assert/strict";
import fs from "node:fs";
import { BackendFeatureFactory } from "../src/renderers/BackendFeatureFactory.js";
import { DynamicWorkloadCoordinator } from "../src/renderers/DynamicWorkloadCoordinator.js";
import { GPUDrivenWorldPipeline, gpuDrivenWorldCullWGSL } from "../src/renderers/GPUDrivenWorldPipeline.js";
import { RawGLBCompiler } from "../src/loaders/RawGLBCompiler.js";
import { FaoxomMicroKernel } from "../src/core/MicroKernel.js";

function makeGLB(json) {
    var text = JSON.stringify(json), padding = (4 - text.length % 4) % 4, encoded = new TextEncoder().encode(text + " ".repeat(padding));
    var output = new Uint8Array(20 + encoded.length), view = new DataView(output.buffer);
    view.setUint32(0, 0x46546c67, true); view.setUint32(4, 2, true); view.setUint32(8, output.length, true);
    view.setUint32(12, encoded.length, true); view.setUint32(16, 0x4e4f534a, true); output.set(encoded, 20); return output;
}

var shadows = 0, bounds = 0;
var coordinator = new DynamicWorkloadCoordinator({ dormancyFrames: 2, shadowInvalidator: function() { shadows++; }, boundsSink: function() { bounds++; }, probeVolume: { sample: function() { return [ 1, 1, 1 ]; } } });
var source = {}, updates = 0;
coordinator.register("skin", { lane: "skinned", source: source, interval: 1, position: { x: 0, y: 0, z: 0 }, update: function() { updates++; return { changed: updates === 1, deformed: updates === 1, bounds: { radius: 2 } }; } });
await coordinator.tick(1 / 60); await coordinator.tick(1 / 60); await coordinator.tick(1 / 60);
assert.equal(shadows, 1); assert.equal(bounds, 1); assert.deepEqual(source.probeLighting, [ 1, 1, 1 ]); assert.equal(coordinator.report().dormant, 1);
coordinator.markDirty("skin"); assert.equal(coordinator.report().dormant, 0);

var backend = await new BackendFeatureFactory().create({ order: [ "cpu" ] });
assert.equal(backend.backend, "cpu"); assert.equal(backend.tier, "cpu"); assert.equal(backend.features.compute, false);
var denied = new BackendFeatureFactory({ policy: [ { match: "broken", action: "deny" } ] });
assert.equal(denied.driverAction({ renderer: "broken gpu" }).action, "deny");

assert.match(gpuDrivenWorldCullWGSL, /uniforms\.motion\.x/);
var pipeline = new GPUDrivenWorldPipeline({}, { velocityPaddingScale: 2, cameraAngularPaddingScale: 3 });
pipeline.setMotionPadding({ objectVelocity: 4, cameraAngularVelocity: .5, deltaTime: .25, sceneRadius: 10 });
assert.equal(pipeline.motionPadding, 5.75);
pipeline.dispose();

var compiler = new RawGLBCompiler;
var glb = makeGLB({ asset: { version: "2.0" }, scenes: [ {} ], nodes: [ {} ], meshes: [ {} ], animations: [ {} ] });
var first = await compiler.compile(glb), second = await compiler.compile(glb);
assert.equal(first.cached, false); assert.equal(second.cached, true); assert.equal(first.manifest.meshes, 1); assert.equal(first.reader.entry("scene.glb").metadata.optimized, true);
compiler.dispose();

var events = [], kernel = new FaoxomMicroKernel({ context: { events: events } });
kernel.use({ name: "core", boot: function(context) { context.events.push("boot"); }, frame: function(context) { context.events.push("frame"); }, suspend: function(context) { context.events.push("suspend"); }, dispose: function(context) { context.events.push("dispose"); } });
await kernel.boot(); await kernel.tick(); await kernel.suspend(); await kernel.dispose();
assert.deepEqual(events, [ "boot", "frame", "suspend", "dispose" ]); assert.deepEqual(kernel.report().hooks, [ "boot", "frame", "suspend", "dispose" ]);
assert.throws(function() { new FaoxomMicroKernel().use({ name: "invalid", render: function() {} }); }, /only implement/);
for (var name of [ "kernel", "rendering", "assets", "animation" ]) { var manifest = JSON.parse(fs.readFileSync(new URL("../packages/" + name + "/package.json", import.meta.url))); assert.match(manifest.name, /^@faoxom\//); assert.equal(manifest.sideEffects, false); }

console.log(JSON.stringify({ dynamic: coordinator.report(), backend: backend.backend, motionPadding: pipeline.motionPadding, asset: first.manifest, kernel: events, packages: 4 }, null, 2));
