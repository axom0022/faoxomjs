import assert from "node:assert/strict";
import { CollisionShape } from "../src/extras/CollisionShape.js";
import { PhysicsWorld } from "../src/extras/PhysicsWorld.js";
import { RigidBody } from "../src/extras/RigidBody.js";
import { Vector3 } from "../src/math/index.js";

function createWorld(sliding = false) {
  const world = new PhysicsWorld({ iterations: 8, deterministic: true });
  world.addBody(new RigidBody({ mass: 0, shape: new CollisionShape("plane"), position: new Vector3(0, 0, 0), friction: 0.8 }));
  for (let index = 0; index < 4; index++) world.addBody(new RigidBody({
    mass: 1,
    shape: new CollisionShape("box", { width: 1, height: 1, depth: 1 }),
    position: new Vector3(0, 0.51 + index * 1.01, 0),
    velocity: index === 0 && sliding ? new Vector3(3, 0, 0) : new Vector3,
    friction: 0.8,
    restitution: 0
  }));
  return world;
}

function simulate(world, frames) { for (let frame = 0; frame < frames; frame++) world.step(1 / 60); }

const first = createWorld();
simulate(first, 600);
for (const body of first.bodies.slice(1)) {
  assert.ok(Number.isFinite(body.position.y));
  assert.ok(body.position.y > 0.4, `stack body fell through plane: ${body.position.y}`);
}
assert.ok(first.manifolds.size >= 1);
assert.ok(first.stats.islands >= 1);
assert.ok(first.islands.some(island => island.bodies.length >= 1));

const deterministicA = createWorld();
const deterministicB = createWorld();
simulate(deterministicA, 300);
simulate(deterministicB, 300);
assert.deepEqual(deterministicA.snapshot(), deterministicB.snapshot());

const sliding = createWorld(true);
simulate(sliding, 180);
assert.ok(Math.abs(sliding.bodies[1].velocity.x) < 3, "friction did not reduce sliding velocity");

const lifecycle = createWorld();
simulate(lifecycle, 120);
assert.ok(lifecycle.manifolds.size > 0);
for (let index = 1; index < lifecycle.bodies.length; index++) lifecycle.bodies[index].position.set(index * 20, 100 + index * 20, 0);
simulate(lifecycle, 5);
assert.equal(lifecycle.manifolds.size, 0);
const removal = createWorld();
simulate(removal, 120);
const removedBody = removal.bodies[1];
assert.ok(removal.manifolds.manifolds.size > 0);
removal.removeBody(removedBody);
for (const manifold of removal.manifolds.manifolds.values()) assert.ok(manifold.bodyA !== removedBody && manifold.bodyB !== removedBody);

console.log(JSON.stringify({
  restingY: first.bodies.slice(1).map(body => body.position.y),
  manifolds: first.stats.manifolds,
  islands: first.stats.islands,
  slidingVelocity: sliding.bodies[1].velocity.x,
  deterministic: true,
  lifecycleExpired: true
}, null, 2));
