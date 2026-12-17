import assert from "node:assert/strict";
import { CollisionShape } from "../src/extras/CollisionShape.js";
import { PhysicsWorld } from "../src/extras/PhysicsWorld.js";
import { RigidBody } from "../src/extras/RigidBody.js";
import { DistanceJoint } from "../src/extras/DistanceJoint.js";
import { BallAndSocketJoint } from "../src/extras/BallAndSocketJoint.js";
import { SliderJoint } from "../src/extras/SliderJoint.js";
import { SpringJoint } from "../src/extras/SpringJoint.js";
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
for (let index = 0; index < first.bodies.slice(1).length; index++) {
  const body = first.bodies[index + 1];
  assert.ok(Number.isFinite(body.position.y));
  assert.ok(body.position.y > 0.4 + index * 0.8, `stack collapsed at body ${index}: ${body.position.y}`);
}
const groundManifold = [...first.manifolds.manifolds.values()].find(manifold => manifold.bodyA.shape.type === "plane" || manifold.bodyB.shape.type === "plane");
assert.ok(groundManifold && groundManifold.points.length === 4, "plane manifold did not retain four support points");
assert.ok(first.manifolds.size >= 1);
assert.ok(first.bodies.slice(1).every(body => body.sleeping), "resting stack did not enter island sleep");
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
for (let index = 1; index < lifecycle.bodies.length; index++) { lifecycle.bodies[index].position.set(index * 20, 100 + index * 20, 0); lifecycle.bodies[index].wake(); }
simulate(lifecycle, 5);
assert.equal(lifecycle.manifolds.size, 0);
const removal = createWorld();
simulate(removal, 120);
const removedBody = removal.bodies[1];
assert.ok(removal.manifolds.manifolds.size > 0);
removal.removeBody(removedBody);
for (const manifold of removal.manifolds.manifolds.values()) assert.ok(manifold.bodyA !== removedBody && manifold.bodyB !== removedBody);

const ccdWorld = new PhysicsWorld({ gravity: new Vector3, iterations: 4 });
ccdWorld.addBody(new RigidBody({ mass: 0, shape: new CollisionShape("plane"), position: new Vector3 }));
const bullet = ccdWorld.addBody(new RigidBody({ mass: 1, shape: new CollisionShape("sphere", { radius: 0.5 }), position: new Vector3(0, 10, 0), velocity: new Vector3(0, -1000, 0), ccd: true, ccdMotionThreshold: 0.1 }));
ccdWorld.step(1 / 60);
assert.ok(bullet.position.y >= 0.49, `CCD crossed plane: ${bullet.position.y}`);
assert.ok(bullet.velocity.y >= -1e-8);

const islandWorld = new PhysicsWorld({ gravity: new Vector3 });
const staticAnchor = islandWorld.addBody(new RigidBody({ mass: 0, position: new Vector3 }));
const linkedBody = islandWorld.addBody(new RigidBody({ mass: 1, position: new Vector3(2, 0, 0) }));
islandWorld.addConstraint(new DistanceJoint(staticAnchor, linkedBody, 2));
islandWorld.step(1 / 60);
assert.equal(islandWorld.islands.length, 1);
assert.equal(islandWorld.islands[0].constraints.length, 1);

const jointWorld = new PhysicsWorld({ gravity: new Vector3, iterations: 8 });
const jointA = jointWorld.addBody(new RigidBody({ mass: 0, position: new Vector3(0, 0, 0) }));
const jointB = jointWorld.addBody(new RigidBody({ mass: 1, position: new Vector3(2, 0, 0) }));
const ball = jointWorld.addConstraint(new BallAndSocketJoint(jointA, jointB, new Vector3(1, 0, 0), new Vector3(1, 0, 0)));
jointB.position.y = 1;
jointWorld.step(1 / 60);
assert.ok(jointB.position.y < 0.1, `ball joint anchor error: ${jointB.position.y}`);
assert.ok(ball.enabled);

const sliderWorld = new PhysicsWorld({ gravity: new Vector3, iterations: 8 });
const sliderA = sliderWorld.addBody(new RigidBody({ mass: 0, position: new Vector3 }));
const sliderB = sliderWorld.addBody(new RigidBody({ mass: 1, position: new Vector3(0, 2, 0) }));
sliderWorld.addConstraint(new SliderJoint(sliderA, sliderB, new Vector3(1, 0, 0), -1, 1));
sliderWorld.step(1 / 60);
assert.ok(Math.abs(sliderB.position.y) < 1e-6);

const springWorld = new PhysicsWorld({ gravity: new Vector3, iterations: 4 });
const springA = springWorld.addBody(new RigidBody({ mass: 0, position: new Vector3 }));
const springB = springWorld.addBody(new RigidBody({ mass: 1, position: new Vector3(2, 0, 0) }));
springWorld.addConstraint(new SpringJoint(springA, springB, 1, 20, 2));
springWorld.step(1 / 60);
assert.ok(springB.velocity.x < 0);

console.log(JSON.stringify({
  restingY: first.bodies.slice(1).map(body => body.position.y),
  manifolds: first.stats.manifolds,
  islands: first.stats.islands,
  slidingVelocity: sliding.bodies[1].velocity.x,
  deterministic: true,
  lifecycleExpired: true
}, null, 2));
