import AmmoFactory from 'ammojs-typed/wasm';

/** Executable Bullet/Ammo.js WASM adapter for equivalent cross-engine workloads. */
export async function createAmmoWorld({ gravity = [0, -9.81, 0] } = {}) {
  const Ammo = await AmmoFactory();
  const config = new Ammo.btDefaultCollisionConfiguration();
  const dispatcher = new Ammo.btCollisionDispatcher(config);
  const broadphase = new Ammo.btDbvtBroadphase();
  const solver = new Ammo.btSequentialImpulseConstraintSolver();
  const world = new Ammo.btDiscreteDynamicsWorld(dispatcher, broadphase, solver, config);
  const gravityVector = new Ammo.btVector3(...gravity);
  world.setGravity(gravityVector);
  const records = [];

  function addBox({ half = [0.5, 0.5, 0.5], position = [0, 0, 0], mass = 1, friction = 0.6 } = {}) {
    const halfVector = new Ammo.btVector3(...half);
    const shape = new Ammo.btBoxShape(halfVector);
    const transform = new Ammo.btTransform(); transform.setIdentity();
    const origin = new Ammo.btVector3(...position); transform.setOrigin(origin);
    const motionState = new Ammo.btDefaultMotionState(transform);
    const inertia = new Ammo.btVector3(0, 0, 0); if (mass) shape.calculateLocalInertia(mass, inertia);
    const info = new Ammo.btRigidBodyConstructionInfo(mass, motionState, shape, inertia);
    const body = new Ammo.btRigidBody(info); body.setFriction(friction); world.addRigidBody(body);
    records.push({ body, info, inertia, motionState, transform, origin, shape, halfVector });
    return body;
  }

  return {
    Ammo, world, records, addBox,
    step(dt = 1 / 60) { world.stepSimulation(dt, 1, dt); },
    position(body) { const p = body.getWorldTransform().getOrigin(); return [p.x(), p.y(), p.z()]; },
    isActive(body) { return body.isActive(); },
    dispose() {
      for (const record of records) {
        world.removeRigidBody(record.body);
        for (const key of ['body', 'info', 'inertia', 'motionState', 'transform', 'origin', 'shape', 'halfVector']) Ammo.destroy(record[key]);
      }
      Ammo.destroy(gravityVector); Ammo.destroy(world); Ammo.destroy(solver); Ammo.destroy(broadphase); Ammo.destroy(dispatcher); Ammo.destroy(config);
    }
  };
}
