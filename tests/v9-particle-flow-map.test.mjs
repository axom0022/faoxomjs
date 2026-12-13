import assert from "node:assert/strict";
import { ParticleFlowMap } from "../src/objects/ParticleFlowMap.js";
import { ParticleSystem } from "../src/objects/ParticleSystem.js";
import { Vector2, Vector3 } from "../src/math/index.js";

const flow = new ParticleFlowMap({
    width: 2,
    height: 2,
    channels: 2,
    data: new Float32Array([1, 0, 1, 0, 0, 1, 0, 1]),
    boundsMin: new Vector2(0, 0),
    boundsMax: new Vector2(10, 10),
    strength: 2
});
const center = flow.sample(new Vector3(5, 0, 5));
assert.ok(Math.abs(center.x - 1) < 1e-6);
assert.ok(Math.abs(center.z - 1) < 1e-6);
const particle = { position: new Vector3(5, 0, 5), velocity: new Vector3() };
flow.apply(particle, .5);
assert.deepEqual(particle.velocity.toArray(), [.5, 0, .5]);

const system = new ParticleSystem({ flowMap: flow, gravity: new Vector3(), drag: 0, sortParticles: false });
const spawned = system.spawn({ position: new Vector3(5, 0, 5), life: 2 });
system.update(.5);
assert.ok(spawned.velocity.x > 0 && spawned.velocity.z > 0);
assert.ok(spawned.position.x > 5 && spawned.position.z > 5);

const bytes = new ParticleFlowMap({ width: 1, height: 1, channels: 2, data: new Uint8Array([255, 0]) });
assert.deepEqual(bytes.sample(new Vector3()).toArray(), [1, 0, -1]);
assert.throws(() => new ParticleFlowMap({ width: 2, height: 2, channels: 2, data: new Float32Array(2) }), /smaller/);

console.log("v9 particle flow map: ok");
