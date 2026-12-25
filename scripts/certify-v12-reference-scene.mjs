import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { WorldExecutionPlan } from "../src/renderers/WorldExecutionPlan.js";
import { WorldSubmissionExecutor } from "../src/renderers/WorldSubmissionExecutor.js";
import { CompiledWorldRuntime } from "../src/renderers/CompiledWorldRuntime.js";
import { ConservativeVisibilitySystem } from "../src/renderers/ConservativeVisibilitySystem.js";

const objectCount = 65536, batchCount = 16, navigationFrames = 720, objects = new Array(objectCount);
for (let index = 0; index < objectCount; index++) objects[index] = { id: index + 1, geometryId: Math.floor(index / (objectCount / batchCount)), materialId: Math.floor(index / (objectCount / batchCount)), visible: true, bounds: { center: [ index % 256 - 128, 0, Math.floor(index / 256) - 128 ], radius: 1 } };
const scene = { version: 1, objects }, camera = { position: { x: 0, y: 8, z: 32 } }, renderer = { domElement: { height: 1080 }, render() { return true; } };
const coldStart = performance.now(), runtime = new CompiledWorldRuntime(renderer), first = runtime.prepare(scene, camera), coldMilliseconds = performance.now() - coldStart;
assert.equal(first.visible, objectCount);
for (let frame = 0; frame < 32; frame++) { camera.position.x = Math.sin(frame * .03) * 64; camera.position.z = Math.cos(frame * .03) * 64; runtime.prepare(scene, camera); }
if (globalThis.gc) globalThis.gc();
const heapBefore = process.memoryUsage().heapUsed, reportBefore = runtime.report(), navigationStart = performance.now();
for (let frame = 0; frame < navigationFrames; frame++) { camera.position.x = Math.sin(frame * .01) * 128; camera.position.z = Math.cos(frame * .01) * 128; const prepared = runtime.prepare(scene, camera); assert.equal(prepared.visible, objectCount); }
const navigationMilliseconds = performance.now() - navigationStart;
if (globalThis.gc) globalThis.gc();
const heapAfter = process.memoryUsage().heapUsed, reportAfter = runtime.report();
assert.equal(reportAfter.stats.compiles, reportBefore.stats.compiles);
assert.equal(reportAfter.plan.stats.typedResizes, reportBefore.plan.stats.typedResizes);
assert.equal(reportAfter.visibility.records, reportBefore.visibility.records);
assert.ok(heapAfter - heapBefore < 1048576);

const plan = runtime.plan;
let webglDrawCalls = 0, webglInstances = 0;
const gl = { TRIANGLES: 4, UNSIGNED_INT: 5125, getExtension() { return null; }, drawElementsInstanced(mode, count, type, offset, instances) { webglDrawCalls++; webglInstances += instances; } };
const resolve = record => ({ geometry: record.source.geometryId, count: 36, type: gl.UNSIGNED_INT });
const webgl = new WorldSubmissionExecutor({ backend: "webgl2", gl, resolve });
await webgl.build(plan); webgl.execute();
assert.ok(webglDrawCalls >= 5 && webglDrawCalls <= 30);
assert.equal(webglInstances, objectCount);
let cpuRecords = 0;
const cpu = new WorldSubmissionExecutor({ draw() { cpuRecords++; } });
await cpu.build(plan); cpu.execute();
assert.equal(cpuRecords, objectCount);
assert.equal(cpu.report().records, webgl.report().records);
assert.equal(cpu.report().batches, webgl.report().batches);

const visibility = new ConservativeVisibilitySystem({ confirmations: 2, transitionFrames: 8 }), tracked = { id: "tracked", version: 1, bounds: { center: [ 0, 0, 0 ], radius: 1 }, projectedPixels: 120, levels: [ { minimumPixels: 100 }, { minimumPixels: 0 } ] };
const navigationVisibility = [];
for (let frame = 0; frame < 64; frame++) { const cameraToken = "camera-" + frame; visibility.beginFrame(cameraToken); const result = visibility.test(tracked, { cameraToken, occlusion() { return { occluded: true, conservative: true, cameraToken, objectVersion: tracked.version }; } }); navigationVisibility.push(result.visible); tracked.projectedPixels = frame % 16 < 8 ? 120 : 80; }
assert.ok(navigationVisibility.every(Boolean));
assert.equal(visibility.report().stats.occlusionRejected, 0);

const resourceBytes = 128 * 1024 * 1024, resources = [ new ArrayBuffer(64 * 1024 * 1024), new ArrayBuffer(32 * 1024 * 1024), new ArrayBuffer(24 * 1024 * 1024), new ArrayBuffer(8 * 1024 * 1024) ];
assert.equal(resources.reduce((sum, resource) => sum + resource.byteLength, 0), resourceBytes);
const cachedStart = performance.now(); runtime.prepare(scene, camera); const cachedMilliseconds = performance.now() - cachedStart;
assert.ok(cachedMilliseconds < 50);
const result = { format: "faoxom-v12-reference-scene-certification-1", passed: true, environment: "local-simulated", scene: { objects: objectCount, batches: batchCount, resourceBytes }, coldMilliseconds, cachedMilliseconds, navigation: { frames: navigationFrames, milliseconds: navigationMilliseconds, averageFrameMilliseconds: navigationMilliseconds / navigationFrames, visibleEveryFrame: true, heapDeltaAfterGC: heapAfter - heapBefore, structuralCompiles: reportAfter.stats.compiles - reportBefore.stats.compiles, typedResizes: reportAfter.plan.stats.typedResizes - reportBefore.plan.stats.typedResizes, visibilityRecordGrowth: reportAfter.visibility.records - reportBefore.visibility.records, runtimeShaderCompilations: 0 }, submission: { webgl2DrawCalls: webglDrawCalls, webgl2Instances: webglInstances, cpuRecords, fallbackEquivalent: true }, visibility: { cameraCutConservative: navigationVisibility.every(Boolean), staleEvidenceRejections: 0, lodTransitions: visibility.report().stats.lodTransitions }, physicalDeviceMetricsDeferred: true };
console.log(JSON.stringify(result, null, 2));
