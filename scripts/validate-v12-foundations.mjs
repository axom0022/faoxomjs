import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { WorldSubmissionExecutor } from "../src/renderers/WorldSubmissionExecutor.js";
import { AdaptiveRendererRuntime } from "../src/renderers/AdaptiveRendererRuntime.js";
import { CollaborationTransportHub } from "../src/extras/CollaborationTransport.js";
import { LiveSceneCollaboration } from "../src/extras/LiveSceneCollaboration.js";
import { BinaryStateArchive } from "../src/extras/BinaryStateArchive.js";
import { DeterministicIslandScheduler } from "../src/extras/DeterministicIslandScheduler.js";
import { RigidBody } from "../src/extras/RigidBody.js";
import { DirtyFrameScheduler } from "../src/renderers/DirtyFrameScheduler.js";
import { ExecutionCostModel } from "../src/renderers/ExecutionCostModel.js";
import { FrameArena } from "../src/extras/FrameArena.js";
import { PakArchiveBuilder, PakArchiveReader } from "../src/loaders/PakArchive.js";
import { ParallelRadixSorter } from "../src/extras/ParallelRadixSorter.js";
import { SafeGPUResourceRegistry } from "../src/renderers/SafeGPUResourceRegistry.js";
import { SpatialAccessibilityTree } from "../src/extras/SpatialAccessibilityTree.js";
import { SpatialContextCompiler } from "../src/extras/SpatialContext.js";
import { TypedEntityStore } from "../src/extras/TypedEntityStore.js";
import { TypedSpatialBVH } from "../src/extras/TypedSpatialBVH.js";
import { WebGPUCompilationManager } from "../src/renderers/WebGPUCompilationManager.js";
import { WorldExecutionPlan } from "../src/renderers/WorldExecutionPlan.js";

var cost = new ExecutionCostModel({ sampleRate: 1, confidenceSamples: 2 });
cost.observe("compiled", 1, 100, 1000); cost.observe("compiled", 1, 100, 1000);
assert.equal(cost.confidence("compiled"), 1);
assert.equal(cost.choose([ { name: "compiled", cost: 1 }, { name: "direct", cost: 3 } ]), "compiled");

var entities = new TypedEntityStore({ capacity: 16 }), entity = entities.create({ id: 7, position: { x: 1, y: 2, z: 3 } });
assert.equal(entity.position.y, 2); entity.destroy(); assert.equal(entity.alive, false); assert.throws(function() { return entity.id; }, /stale/);

var arena = new FrameArena({ capacity: 256 }), temporary = arena.createValue(); arena.beginFrame(); arena.reserve(temporary, "f32", 4); temporary.set(0, 1).set(1, 2).set(2, 3).set(3, 4); var retained = arena.retain(temporary); arena.beginFrame(); assert.deepEqual(Array.from(retained), [ 1, 2, 3, 4 ]); assert.throws(function() { return temporary.view(); }, /expired/);

var destroyed = 0, device = { limits: { maxBufferSize: 1024, maxTextureDimension2D: 256, maxTextureArrayLayers: 16 }, createBuffer: function(descriptor) { return { size: descriptor.size, destroy: function() { destroyed++; } }; }, createTexture: function() { return { destroy: function() { destroyed++; } }; } }, registry = new SafeGPUResourceRegistry(device), buffer = registry.createBuffer({ size: 256, usage: 1 });
registry.beginScope("compute"); registry.accessBuffer(buffer, "read", 0, 64, 4); assert.throws(function() { registry.accessBuffer(buffer, "write", 32, 16, 4); }, /hazard/); registry.endScope(); registry.release(buffer); assert.equal(destroyed, 1); assert.throws(function() { registry.resource(buffer); }, /Stale/);

var archive = new BinaryStateArchive, snapshota = archive.capture({ world: { tick: 1, positions: new Float32Array([ 1, 2, 3 ]) } }, { tick: 1 }), snapshotb = archive.capture({ world: { tick: 2, positions: new Float32Array([ 1, 2, 4 ]) }, network: new Uint16Array([ 8, 9 ]) }, { tick: 2 }), patch = archive.diff(snapshota, snapshotb), restored = archive.restore(archive.apply(snapshota, patch));
assert.equal(restored.sections.world.tick, 2); assert.deepEqual(Array.from(restored.sections.network), [ 8, 9 ]);

var packagebytes = new PakArchiveBuilder().add("startup/config.json", "{\"ready\":true}", { group: "startup" }).add("shared/a.bin", new Uint8Array([ 1, 2, 3 ])).add("shared/b.bin", new Uint8Array([ 1, 2, 3 ])).build(), packageReader = new PakArchiveReader(packagebytes, { size: packagebytes.length }); await packageReader.open(); assert.equal(await packageReader.readText("startup/config.json"), "{\"ready\":true}"); assert.deepEqual(Array.from(await packageReader.read("shared/a.bin")), [ 1, 2, 3 ]);

var pakkeys = await webcrypto.subtle.generateKey({ name: "Ed25519" }, true, [ "sign", "verify" ]), signedpackage = await new PakArchiveBuilder().add("signed/config.json", "{}").buildSigned(pakkeys.privateKey, { keyId: "validation", crypto: webcrypto }), signedreader = new PakArchiveReader(signedpackage, { publicKey: pakkeys.publicKey, requireSignature: true, crypto: webcrypto }); await signedreader.open(); assert.equal(signedreader.report().signatureVerified, true); assert.equal(await signedreader.readText("signed/config.json"), "{}");

var encryptionkey = await webcrypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [ "encrypt", "decrypt" ]), encryptedbuilder = new PakArchiveBuilder(); await encryptedbuilder.addEncrypted("private/state.json", "{\"tick\":9}", encryptionkey, { keyId: "state", crypto: webcrypto }); var encryptedpackage = encryptedbuilder.build(), encryptedreader = new PakArchiveReader(encryptedpackage, { decryptionKeys: new Map([ [ "state", encryptionkey ] ]), crypto: webcrypto }); await encryptedreader.open(); assert.equal(await encryptedreader.readText("private/state.json"), "{\"tick\":9}"); assert.equal(encryptedreader.report().stats.decryptions, 1);

var spatial = new TypedSpatialBVH({ leafSize: 2 }), center = spatial.insert({ center: [ 0, 0, 0 ], radius: 1 }, "center", { id: 1 }); spatial.insert({ center: [ 8, 0, 0 ], radius: 1 }, "right", { id: 2 }); assert.deepEqual(spatial.querySphere([ 0, 0, 0 ], 2), [ 1 ]); assert.deepEqual(spatial.queryRay([ -5, 0, 0 ], [ 1, 0, 0 ], 20, { first: true }), [ 1 ]); spatial.remove(center); assert.equal(spatial.valid(center), false);

var sortkeys = new Uint32Array([ 9, 1, 9, 2, 1 ]), sortvalues = new Uint32Array([ 0, 1, 2, 3, 4 ]), sorter = new ParallelRadixSorter({ workers: 2, minimumParallel: 2 }), sorted = await sorter.sort(sortkeys, sortvalues); assert.deepEqual(Array.from(sorted.keys), [ 1, 1, 2, 9, 9 ]); assert.deepEqual(Array.from(sorted.values), [ 1, 4, 3, 0, 2 ]);

var objects = []; for (var objectindex = 0; objectindex < 256; objectindex++) objects.push({ id: objectindex, geometryId: objectindex % 8, materialId: objectindex % 4, matrixWorld: { elements: new Float32Array(16) }, bounds: [ objectindex, 0, 0, 1 ] }); var plan = new WorldExecutionPlan().compile(objects), submission = await plan.compileSubmission(sorter); assert.equal(submission.count, objects.length); assert.equal(new Set(Array.from(submission.order.slice(0, submission.count))).size, objects.length); sorter.dispose();

var queued = new Map, nextframe = 1, renders = 0, scheduler = new DirtyFrameScheduler({ render: function() { renders++; } }, { scene: {}, camera: {}, requestFrame: function(callback) { var id = nextframe++; queued.set(id, callback); return id; }, cancelFrame: function(id) { queued.delete(id); } }); scheduler.markDirty(); assert.equal(queued.size, 0); scheduler.start(); var queuedframe = Array.from(queued.entries())[0]; queued.delete(queuedframe[0]); queuedframe[1](10); assert.equal(renders, 1); scheduler.stop();

var physicsworld = { _awakeDynamicBodies: 1, _restingState: false }, physicsbody = new RigidBody({ mass: 1 }); physicsbody._physicsWorld = physicsworld; var physicsisland = { id: 1, bodies: [ physicsbody ], pairs: [], constraints: [] }, islandscheduler = new DeterministicIslandScheduler({ validationFrames: 2, linearThreshold: .01, angularThreshold: .01 }); islandscheduler.classify([ physicsisland ]); islandscheduler.classify([ physicsisland ]); islandscheduler.classify([ physicsisland ]); assert.equal(physicsbody.sleeping, true); assert.equal(physicsworld._awakeDynamicBodies, 0); physicsbody.force.x = 1; islandscheduler.classify([ physicsisland ]); assert.equal(physicsbody.sleeping, false); assert.equal(physicsworld._awakeDynamicBodies, 1); physicsbody.force.set(0, 0, 0); physicsbody.velocity.x = .1; for (var physicsframe = 0; physicsframe < 4; physicsframe++) islandscheduler.classify([ physicsisland ]); assert.equal(physicsbody.sleeping, false);

var submissiondraws = [], submissionexecutor = new WorldSubmissionExecutor({ draw: function(record) { submissiondraws.push(record.id); } }); await submissionexecutor.build(plan); assert.equal(submissionexecutor.execute(), 256); assert.equal(submissiondraws.length, 256);
var submissioninstances = 0, submissiongl = { TRIANGLES: 4, UNSIGNED_INT: 5125, getExtension: function() { return null; }, drawElementsInstanced: function(mode, count, type, offset, instances) { submissioninstances += instances; } }, webglsubmission = new WorldSubmissionExecutor({ backend: "webgl2", gl: submissiongl, resolve: function(record) { return { geometry: record.signature, count: 3, type: submissiongl.UNSIGNED_INT }; } }); await webglsubmission.build(plan); webglsubmission.execute(); assert.equal(submissioninstances, 256);

var adaptiveratios = [], adaptiverenderer = { pixelRatio: 1, render: function() { return true; }, setPixelRatio: function(value) { this.pixelRatio = value; adaptiveratios.push(value); }, info: { render: { calls: 0, triangles: 0 } } }, adaptiveframe = { history: [], _inFrame: false, beginFrame: function() { this._inFrame = true; }, endFrame: function() { this._inFrame = false; }, report: function() { return {}; }, dispose: function() {} }, adaptive = new AdaptiveRendererRuntime(adaptiverenderer, { profiler: { profile: async function() { return { tier: "mid", score: 40 }; } }, frameProfiler: adaptiveframe, resolution: { interval: 1, kp: .1, ki: 0, kd: 0 } }); await adaptive.startup(); var adaptivescale = adaptive.scaler.scale; adaptive.sample(40, 35); assert.ok(adaptive.scaler.scale < adaptivescale); assert.ok(adaptiveratios.length > 0);

var transportlistenersa = [], transportlistenersb = [], transporta = { send: function(packet) { transportlistenersb.forEach(function(listener) { listener(structuredClone(packet)); }); }, subscribe: function(listener) { transportlistenersa.push(listener); return function() {}; } }, transportb = { send: function(packet) { transportlistenersa.forEach(function(listener) { listener(structuredClone(packet)); }); }, subscribe: function(listener) { transportlistenersb.push(listener); return function() {}; } }, collaborationa = new LiveSceneCollaboration({ actor: "a" }), collaborationb = new LiveSceneCollaboration({ actor: "b" }), huba = new CollaborationTransportHub(collaborationa, { room: "validation" }).attach(transporta), hubb = new CollaborationTransportHub(collaborationb, { room: "validation" }).attach(transportb); huba.operation("set", "door", "position.x", 4); assert.deepEqual(collaborationb.value("door"), { position: { x: 4 } }); hubb.updatePresence({ cursor: [ 1, 2 ], updatedAt: 10 }); assert.deepEqual(huba.presence.get("b").cursor, [ 1, 2 ]);

var contextscene = { id: "scene", name: "Validation", type: "Scene", children: [ { id: "door", name: "Door", type: "Mesh", position: { x: 2, y: 0, z: 0 }, accessibilityRole: "button", children: [] } ] }, contextcompiler = new SpatialContextCompiler({ maximumTokens: 128 }), contexta = contextcompiler.compile(contextscene, { focus: "door" }); contextscene.children[0].position.x = 3; contextscene.children.push({ id: "light", type: "Light", position: { x: 0, y: 3, z: 0 }, children: [] }); var contextb = contextcompiler.compile(contextscene), contextdiff = contextcompiler.diff(contexta, contextb); assert.deepEqual(contextdiff.added.map(function(node) { return node.id; }), [ "light" ]); assert.deepEqual(contextdiff.changed.map(function(node) { return node.id; }), [ "door" ]); assert.ok(contexta.estimatedTokens <= 128);

var accessibility = new SpatialAccessibilityTree({ reducedMotion: true }); accessibility.register({ id: 1, name: "Center", position: { x: 0, y: 0, z: 0 } }); accessibility.register({ id: 2, name: "Right", position: { x: 2, y: 0, z: 0 } }); assert.equal(accessibility.first(), "1"); assert.equal(accessibility.move("right"), "2");

var compilation = new WebGPUCompilationManager, shadermodule = await compilation.createShaderModule({ createShaderModule: function() { return { getCompilationInfo: async function() { return { messages: [] }; } }; } }, "valid", { code: "@compute @workgroup_size(1) fn main() {}" }); assert.ok(shadermodule); compilation.assertReady([ "valid" ]);

console.log(JSON.stringify({ format: "faoxom-v12-foundations-1", correctness: true, entities: entities.report(), arena: arena.report(), resources: registry.report(), archive: archive.report(), pak: packageReader.report(), signedPak: signedreader.report(), encryptedPak: encryptedreader.report(), spatial: spatial.report(), physics: islandscheduler.report(), submission: { records: submission.count, batches: submission.batches, cpu: submissionexecutor.report(), webgl: webglsubmission.report() }, scheduler: scheduler.report(), adaptive: adaptive.report(), collaboration: { a: huba.report(), b: hubb.report() }, spatialContext: { context: contextb, diff: contextdiff, report: contextcompiler.report() }, accessibility: accessibility.report(), compilation: compilation.report() }, null, 2));
