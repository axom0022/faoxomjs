import assert from 'node:assert/strict';
import { PhysXom } from '../src/extras/PhysXom.js';
import { RigidBody } from '../src/extras/RigidBody.js';
import { CollisionShape } from '../src/extras/CollisionShape.js';
import { D6Joint, D6_FREE, D6_LIMITED } from '../src/extras/D6Joint.js';
import { PhysicsProfiler } from '../src/extras/PhysicsProfiler.js';
import { Vector3 } from '../src/math/index.js';

const world = new PhysXom({ gravity: new Vector3(), iterations: 16 });
const anchor = world.addBody(new RigidBody({ mass: 0, shape: new CollisionShape('box'), position: new Vector3() }));
const body = world.addBody(new RigidBody({ mass: 1, shape: new CollisionShape('box'), position: new Vector3(2, 1, 0), velocity: new Vector3(20, -10, 8), linearDamping: 0, angularDamping: 0 }));
const joint = new D6Joint(anchor, body);
joint.setLinearAxis(0, D6_LIMITED, -.1, .1).setAngularAxis(2, D6_LIMITED, -.2, .2);
world.addConstraint(joint);
for (let step = 0; step < 240; step++) world.step(1 / 60);
const relative = body.position.clone().sub(anchor.position), expected = joint.referencePosition;
const positionError = relative.distanceTo(expected);
assert.ok(positionError < .15, `D6 position error ${positionError}`);
assert.ok(Number.isFinite(joint.lastForce));

const motorWorld = new PhysXom({ gravity: new Vector3(), iterations: 8 });
const motorAnchor = motorWorld.addBody(new RigidBody({ mass: 0, shape: new CollisionShape('box') }));
const motorBody = motorWorld.addBody(new RigidBody({ mass: 1, shape: new CollisionShape('box'), position: new Vector3(0, 2, 0), linearDamping: 0 }));
const motor = new D6Joint(motorAnchor, motorBody).setLinearAxis(0, D6_FREE).setLinearMotor(0, 2, 100);
motorWorld.addConstraint(motor);
for (let step = 0; step < 60; step++) motorWorld.step(1 / 60);
assert.ok(motorBody.velocity.x > 1.5);

const largeWorld = new PhysXom({ gravity: new Vector3() });
const distant = largeWorld.addBody(new RigidBody({ mass: 1, shape: new CollisionShape('sphere'), position: new Vector3(1e9 + 2, 1e9 + 3, 1e9 + 4) }));
largeWorld.shiftOrigin(new Vector3(1e9, 1e9, 1e9));
assert.ok(distant.position.distanceTo(new Vector3(2, 3, 4)) < 1e-6);
assert.ok(largeWorld.originOffset.distanceTo(new Vector3(1e9, 1e9, 1e9)) < 1e-6);
const restored = largeWorld.snapshot(); largeWorld.shiftOrigin(new Vector3(2, 0, 0)); largeWorld.restore(restored);
assert.ok(largeWorld.originOffset.distanceTo(new Vector3(1e9, 1e9, 1e9)) < 1e-6);
assert.ok(distant.position.distanceTo(new Vector3(2, 3, 4)) < 1e-6);

const profiler = new PhysicsProfiler({ capacity: 32 });
const profiledWorld = new PhysXom({ gravity: new Vector3(), profiler });
profiledWorld.addBody(new RigidBody({ mass: 1, shape: new CollisionShape('sphere') }));
for (let step = 0; step < 10; step++) profiledWorld.step(1 / 60);
const profile = profiler.report();
assert.equal(profile.samples, 10);
assert.equal(profile.invalidStates, 0);
assert.ok(Number.isFinite(profile.p95StepMs));

console.log(JSON.stringify({ format: 'faoxom-v10-advanced-constraints-validation-1', d6: { positionError, lastForce: joint.lastForce, enabled: joint.enabled }, motor: { velocityX: motorBody.velocity.x }, largeWorld: { localPosition: distant.position.toArray(), originOffset: largeWorld.originOffset.toArray() }, profiler: profile, correctness: true }, null, 2));
