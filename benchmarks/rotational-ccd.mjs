import { writeFile } from 'node:fs/promises';
import { PhysicsWorld } from '../src/extras/PhysicsWorld.js';
import { RigidBody } from '../src/extras/RigidBody.js';
import { CollisionShape } from '../src/extras/CollisionShape.js';
import { Vector3 } from '../src/math/index.js';

const world = new PhysicsWorld({ gravity: new Vector3(), iterations: 1 });
const rod = world.addBody(new RigidBody({
  mass: 1,
  shape: new CollisionShape('box', { width: 6, height: .2, depth: .2 }),
  angularVelocity: new Vector3(0, 0, 10000), angularDamping: 0,
  ccd: true, ccdMotionThreshold: .05
}));
const obstacle = world.addBody(new RigidBody({
  mass: 0,
  shape: new CollisionShape('box', { width: .2, height: .2, depth: .2 }),
  position: new Vector3(0, 2, 0)
}));
world.step(1 / 60);
const sweptAngle = rod.previousRotation.angleTo(rod.rotation);
const finalAabb = rod.shape.getAABB(rod.position, null, rod.rotation);
const obstacleAabb = obstacle.shape.getAABB(obstacle.position, null, obstacle.rotation);
const report = {
  format: 'faoxom-v10-rotational-ccd-1',
  correctness: {
    finite: Number.isFinite(sweptAngle),
    angularMotionStopped: rod.angularVelocity.lengthSq() === 0,
    stoppedBeforeObstacle: !finalAabb.intersectsBox(obstacleAabb),
    sweptAngleRadians: sweptAngle
  }
};
report.ok = Object.entries(report.correctness).filter(([key]) => key !== 'sweptAngleRadians').every(([, value]) => value === true);
const output = process.argv.slice(2).find(argument => !argument.startsWith('--')) || '/home/user/reports/FAOXOM_V10_ROTATIONAL_CCD.json';
await writeFile(output, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (process.argv.includes('--require-pass') && !report.ok) process.exitCode = 1;
