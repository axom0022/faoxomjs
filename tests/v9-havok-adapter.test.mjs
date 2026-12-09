import assert from "node:assert/strict";
import { HavokPhysicsAdapter } from "../src/extras/HavokPhysicsAdapter.js";
import { Group } from "../src/objects/Group.js";
import { Vector3 } from "../src/math/Vector3.js";

let steps = 0;
const state = { position: [0, 1, 0], velocity: [0, 0, 0], grounded: true };
const bridge = {
    createWorld: () => ({ id: 1 }),
    stepWorld: (world, delta) => { steps++; state.position[0] += state.velocity[0] * delta; },
    createCharacterController: (world, options) => ({ world, options, input: null }),
    setCharacterInput: (handle, input) => { handle.input = input; state.velocity = input.velocity.slice(); if (input.jump) { state.velocity[1] = input.jumpSpeed; state.grounded = false; } },
    getCharacterState: () => state,
    teleportCharacter: (handle, position) => { state.position = position.slice(); },
    destroyCharacterController: handle => { handle.destroyed = true; },
    destroyWorld: world => { world.destroyed = true; }
};
const adapter = new HavokPhysicsAdapter({ bridge, fixedTimeStep: .1, maxSubSteps: 3 });
await adapter.init();
const object = new Group();
const controller = adapter.createCharacterController({ object });
controller.move(new Vector3(2, 0, 0), 3);
assert.deepEqual(controller.desiredVelocity.toArray(), [3, 0, 0]);
assert.equal(await adapter.step(.25), 2);
assert.equal(steps, 2);
assert.ok(object.position.x > 0);
controller.jump(4);
await adapter.step(.1);
assert.equal(controller.grounded, false);
await controller.teleport(new Vector3(5, 6, 7));
assert.deepEqual(controller.position.toArray(), [5, 6, 7]);
await controller.dispose();
assert.equal(adapter.stats.controllers, 0);
await adapter.dispose();
assert.equal(adapter.disposed, true);

await assert.rejects(() => new HavokPhysicsAdapter({ bridge: {} }).init(), /missing/);
console.log("v9 Havok adapter: ok");
