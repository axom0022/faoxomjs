import assert from 'node:assert/strict';
import { PhysXom } from '../src/extras/PhysXom.js';
import { CollisionShape } from '../src/extras/CollisionShape.js';
import { RigidBody } from '../src/extras/RigidBody.js';
import { D6Joint, D6_FREE, D6_LIMITED } from '../src/extras/D6Joint.js';
import { Quaternion, Vector3 } from '../src/math/index.js';

let seed = Number(process.env.PHYSXOM_FUZZ_SEED || 0x5f3759df) >>> 0;
const initialSeed = seed;
const sceneCount = Math.max(1, Number(process.env.PHYSXOM_FUZZ_SCENES || 24));
const stepCount = Math.max(1, Number(process.env.PHYSXOM_FUZZ_STEPS || 180));
const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const range = (min, max) => min + (max - min) * random();
const finiteVector = value => Number.isFinite(value.x) && Number.isFinite(value.y) && Number.isFinite(value.z);
const shapeTypes = ['box', 'sphere', 'capsule', 'cylinder'];
let bodiesChecked = 0, constraintsChecked = 0, originShifts = 0;

for (let scene = 0; scene < sceneCount; scene++) {
  const world = new PhysXom({ gravity: new Vector3(0, -9.81, 0), iterations: 8, deterministic: true, broadphase: scene % 2 ? 'sap' : 'grid' });
  world.addBody(new RigidBody({ mass: 0, shape: new CollisionShape({ type: 'box', width: 30, height: 1, depth: 30 }), position: new Vector3(0, -0.5, 0) }));
  const dynamic = [];
  for (let index = 0; index < 16; index++) {
    const type = shapeTypes[(scene + index) % shapeTypes.length];
    const shape = new CollisionShape({ type, radius: range(.2, .7), width: range(.4, 1.4), height: range(.4, 1.5), depth: range(.4, 1.4) });
    const axis = new Vector3(range(-1, 1), range(-1, 1), range(-1, 1)); if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0); axis.normalize();
    const body = world.addBody(new RigidBody({ mass: range(.2, 20), shape, position: new Vector3(range(-3, 3), range(1, 9), range(-3, 3)), rotation: new Quaternion().setFromAxisAngle(axis, range(-Math.PI, Math.PI)), velocity: new Vector3(range(-4, 4), range(-2, 2), range(-4, 4)), angularVelocity: new Vector3(range(-3, 3), range(-3, 3), range(-3, 3)) }));
    dynamic.push(body);
  }
  for (let index = 1; index < dynamic.length; index += 5) {
    const joint = new D6Joint(dynamic[index - 1], dynamic[index]);
    joint.setLinearAxis(0, D6_LIMITED, -.5, .5).setLinearAxis(1, D6_FREE).setAngularAxis(2, D6_LIMITED, -.6, .6);
    world.addConstraint(joint); constraintsChecked++;
  }
  for (let step = 0; step < stepCount; step++) {
    if (step === Math.floor(stepCount / 2)) { world.shiftOrigin(new Vector3(10000, -20000, 30000)); originShifts++; }
    world.step(1 / 60);
    for (const body of world.bodies) {
      assert.ok(finiteVector(body.position) && finiteVector(body.velocity) && finiteVector(body.angularVelocity), `non-finite body state in scene ${scene}, step ${step}`);
      assert.ok(Math.max(Math.abs(body.position.x), Math.abs(body.position.y), Math.abs(body.position.z)) < 1e9, `divergent body in scene ${scene}, step ${step}`);
      bodiesChecked++;
    }
    assert.ok(Number.isFinite(world.stats.stepMs));
  }
}

console.log(JSON.stringify({ format: 'faoxom-v10-physxom-fuzz-1', initialSeed, finalSeed: seed, sceneCount, stepCount, bodiesChecked, constraintsChecked, originShifts, shapeTypes, correctness: true }, null, 2));
