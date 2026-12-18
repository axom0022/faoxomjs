import assert from "node:assert/strict";
import { PhysXomAccelerator } from "../src/extras/PhysXom.js";
import { RigidBody } from "../src/extras/RigidBody.js";
import { Vector3 } from "../src/math/index.js";

const engine = new PhysXomAccelerator({ backend: "wasm-scalar", gravity: new Vector3(0, -10, 0), capacity: 128 });
const dynamic = [];
for (let index = 0; index < 100; index++) {
  const body = new RigidBody({ mass: 1, position: new Vector3(index, 10, 0), velocity: new Vector3(0, index * 0.01, 0) });
  dynamic.push(body);
  engine.bodyStore.create(body);
}
const fixed = new RigidBody({ mass: 0, position: new Vector3(0, 7, 0) });
engine.bodyStore.create(fixed);
await engine.init();
assert.equal(engine.backendName, "wasm-scalar");
const first = engine.step(0.5);
assert.equal(first.bodies, 101);
assert.equal(fixed.position.y, 7);
for (let index = 0; index < dynamic.length; index++) {
  const expectedVelocity = index * 0.01 - 5;
  const expectedPosition = 10 + expectedVelocity * 0.5;
  assert.ok(Math.abs(dynamic[index].velocity.y - expectedVelocity) < 1e-5);
  assert.ok(Math.abs(dynamic[index].position.y - expectedPosition) < 1e-5);
}
const report = engine.capabilityReport();
assert.ok(report.availableBackends.some(backend => backend.name === "wasm-scalar"));
assert.ok(engine.backend.capabilities.has("wasm"));
console.log(JSON.stringify({ backend: engine.backendName, bodies: first.bodies, memoryBytes: first.memoryBytes, positionY: dynamic[0].position.y, velocityY: dynamic[0].velocity.y }, null, 2));
