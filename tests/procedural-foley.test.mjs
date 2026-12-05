import assert from "node:assert/strict";
import { FOLEY_MATERIALS, ProceduralFoley } from "../src/audio/ProceduralFoley.js";
const first = new ProceduralFoley({ sampleRate: 16000, seed: 9 }), second = new ProceduralFoley({ sampleRate: 16000, seed: 9 });
assert.ok(FOLEY_MATERIALS.metal.resonance > FOLEY_MATERIALS.dirt.resonance);
const footA = first.footstep({ material: "wood", seed: 2 }), footB = second.footstep({ material: "wood", seed: 2 });
assert.deepEqual(footA.samples, footB.samples); assert.ok(footA.samples.some(value => value !== 0));
const impact = first.impact({ material: "metal", intensity: .8, seed: 3 }), scrape = first.scrape({ material: "concrete", duration: .2, seed: 4 }), roll = first.roll({ material: "dirt", duration: .2, seed: 5 });
for (const clip of [ impact, scrape, roll ]) { assert.ok(clip.samples.length > 100); assert.ok(clip.samples.every(Number.isFinite)); }
const mix = first.mix([ { time: 0, clip: footA }, { time: .1, clip: impact, gain: .5 } ]);
assert.ok(mix.duration >= impact.duration + .1); assert.ok(mix.samples.every(value => Math.abs(value) <= 1));
assert.equal(first.generate("impact", { material: "wood", seed: 6 }).type, "impacts");
assert.throws(() => first.generate("unknown"), /Unknown/); assert.equal(first.report().stats.mixes, 1);
console.log("Procedural Foley passed");
