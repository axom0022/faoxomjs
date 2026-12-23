import assert from "node:assert/strict";
import { PersistentSimulationRegions } from "../src/extras/PersistentSimulationRegions.js";
import { CausalTimeTravel } from "../src/extras/CausalTimeTravel.js";
import { NeuralAudioPropagation } from "../src/extras/NeuralAudioPropagation.js";
import { ProceduralCivilizationGenerator } from "../src/extras/ProceduralCivilizationGenerator.js";
import { LiveSceneCollaboration } from "../src/extras/LiveSceneCollaboration.js";
import { RuntimeContentFabricator } from "../src/extras/RuntimeContentFabricator.js";
import { AdaptiveNPCMind } from "../src/extras/AdaptiveNPCMind.js";
import { AutomaticCinematicSystem } from "../src/extras/AutomaticCinematicSystem.js";
import { AutonomousEngineCertificationSuite } from "../src/extras/AutonomousEngineCertificationSuite.js";
import { GPUDrivenEverythingPipeline } from "../src/renderers/GPUDrivenEverythingPipeline.js";

let steps = 0;
const regions = new PersistentSimulationRegions({ distances: [ 10, 100, 1000, 10000 ] }).add("city", { step() { steps++; }, snapshot() { return { steps }; }, restore(state) { steps = state.steps; } }, { center: [ 0, 0, 0 ] });
regions.update([ 0, 0, 0 ], 1);
regions.update([ 500, 0, 0 ], 1);
assert.equal(steps, 1);
assert.equal(regions.report().levels.statistical, 1);
const restoredRegions = new PersistentSimulationRegions().restore(regions.snapshot(), function() { return { restore() {}, snapshot() { return {}; } }; });
assert.equal(restoredRegions.report().regions, 1);

const history = new CausalTimeTravel();
history.snapshot({ value: 0 }, 0);
history.record("set", { value: 1 }, 1);
history.fork("alternate", 1).record("set", { value: 2 }, 2);
const state = { value: -1 };
const replay = history.restore(2, { restore(saved) { state.value = saved.value; }, apply(event) { state.value = event.payload.value; } });
assert.equal(state.value, 2);
assert.equal(replay.events.length, 2);

const audio = new NeuralAudioPropagation({ learningRate: .05 });
audio.addSample([ 0, 0, 0 ], [ 1, 0, 0 ], {}, { gain: .8, lowpass: .9, reverb: .2, delay: .01 }).train(20);
assert.ok(audio.predict([ 0, 0, 0 ], [ 1, 0, 0 ], {}).gain > 0);
assert.equal(new NeuralAudioPropagation().restore(audio.serialize()).weights.length, 24);

const civilization = new ProceduralCivilizationGenerator({ seed: 7 }).generate({ districts: 4, population: 40 });
assert.equal(civilization.districts.length, 4);
assert.equal(civilization.citizens.length, 40);
assert.ok(civilization.roads.length >= 3);

const left = new LiveSceneCollaboration({ actor: "left" }), right = new LiveSceneCollaboration({ actor: "right" });
left.operation("set", "cube", "transform.x", 2);
right.merge(left.delta());
right.operation("set", "cube", "visible", true);
left.merge(right.delta(left.vector()));
assert.deepEqual(left.value("cube"), { transform: { x: 2 }, visible: true });

let generated = 0;
const fabricator = new RuntimeContentFabricator().register("mesh", async function(request) { generated++; return { payload: new Float32Array(request.vertices) }; });
const fabricatedA = await fabricator.generate("mesh", { vertices: 9 });
const fabricatedB = await fabricator.generate("mesh", { vertices: 9 });
assert.equal(fabricatedA, fabricatedB);
assert.equal(generated, 1);

const mind = new AdaptiveNPCMind({ needs: { energy: .2 } }).addAction("rest", { utility(npc) { return 1 - npc.needs.energy; }, execute(npc) { npc.needs.energy = 1; return "rested"; } });
assert.equal((await mind.update()).action, "rest");
assert.equal(new AdaptiveNPCMind().restore(mind.snapshot()).memory.length, 1);

const cinema = new AutomaticCinematicSystem({ minimumDuration: .1 }).track({ id: "hero", position: [ 0, 0, 0 ], forward: [ 0, 0, 1 ], importance: 1 });
assert.equal(cinema.update(.2).subject, "hero");
assert.ok(cinema.generateTimeline(1, .2).length > 0);

const gpu = new GPUDrivenEverythingPipeline().installDefault();
const gpuFrame = await gpu.execute({ entities: [ 1, 2, 3 ] });
assert.equal(gpuFrame.outputs.get("indirect").indirectDraws, 3);
assert.equal(gpu.report().stats.dispatches, 5);

const certification = new AutonomousEngineCertificationSuite({ seed: 3 }).register("array", function(input) { return input.every(function(value) { return value >= 0; }); }).registerGenerator("array", function(input) { return [ input.random(), input.random() ]; });
const certificate = await certification.run({ cases: 8 });
assert.equal(certificate.passed, true);
assert.equal(certificate.results.length, 8);
console.log("Futuristic systems validation passed");
