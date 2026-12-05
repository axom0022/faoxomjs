import assert from "node:assert/strict";
import { AcousticMaterial, AcousticRayTracer } from "../src/audio/AcousticRayTracer.js";

const positions = new Float32Array([
  -2,-2,-2, 2,-2,-2, 2,2,-2, -2,2,-2,
  -2,-2, 2, 2,-2, 2, 2,2, 2, -2,2, 2
]);
const indices = new Uint32Array([
  0,2,1, 0,3,2, 4,5,6, 4,6,7,
  0,1,5, 0,5,4, 3,7,6, 3,6,2,
  0,4,7, 0,7,3, 1,2,6, 1,6,5
]);
const tracer = new AcousticRayTracer({ frequencies: [ 125, 500, 2000, 8000 ], speedOfSound: 340 });
const room = tracer.addMaterial("room", { absorption: [ .05, .1, .2, .4 ], scattering: .15 });
assert.ok(room instanceof AcousticMaterial);
assert.deepEqual(room.toJSON().absorption.map(value => +value.toFixed(2)), [ .05, .1, .2, .4 ]);
tracer.addGeometry("room", { positions, indices }, { material: "room" }).build({ maxLeafTris: 2 });
const options = { rays: 1024, maxBounces: 4, maxDistance: 30, receiverRadius: .6, seed: 42 };
const first = tracer.trace([ 0, 0, 0 ], [ .5, 0, 0 ], options);
const second = tracer.trace([ 0, 0, 0 ], [ .5, 0, 0 ], options);
assert.equal(first.arrivals[0].bounce, 0);
assert.equal(first.arrivals[0].occluded, false);
assert.equal(+first.arrivals[0].time.toFixed(6), +(0.5 / 340).toFixed(6));
assert.ok(first.arrivals.some(arrival => arrival.bounce > 0));
assert.deepEqual(first.arrivals.map(arrival => [ +arrival.time.toFixed(8), arrival.bounce ]), second.arrivals.map(arrival => [ +arrival.time.toFixed(8), arrival.bounce ]));
const analysis = tracer.analyze(first);
assert.ok(analysis.directEnergy > 0 && analysis.reflectedEnergy > 0);
assert.ok(Number.isFinite(analysis.clarity80));
const impulse = tracer.synthesizeImpulseResponse(first, { sampleRate: 16000, duration: .25 });
assert.equal(impulse.bands.length, 4);
assert.equal(impulse.mono.length, 4000);
assert.ok(impulse.mono.some(value => value !== 0));
assert.equal(tracer.report().triangles, 12);

const wall = new AcousticRayTracer({ airAbsorption: 0 });
wall.addMaterial("glass", { absorption: 0, transmission: [ .25, .2, .15, .1 ] });
wall.addGeometry("wall", { positions: [ -2,-2,0, 2,-2,0, 2,2,0, -2,-2,0, 2,2,0, -2,2,0 ] }, { material: "glass" }).build();
const blocked = wall.trace([ 0, 0, 1 ], [ 0, 0, -1 ], { rays: 1, maxBounces: 0, seed: 1 });
assert.equal(blocked.arrivals[0].occluded, true);
assert.deepEqual(Array.from(blocked.arrivals[0].energy).map(value => +value.toFixed(2)), [ .25, .2, .15, .1 ]);
assert.throws(() => wall.addGeometry("bad", { positions: [ 0, 0, 0 ] }), /triangle/);
tracer.dispose(); wall.dispose();
console.log("Acoustic ray tracer passed");
