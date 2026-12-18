import initJolt from 'jolt-physics';

/** Executable Jolt WASM adapter used by equivalent cross-engine workloads. */
export async function createJoltWorld({ gravity = [0, -9.81, 0], maxBodies = 10000 } = {}) {
  const Jolt = await initJolt();
  const settings = new Jolt.JoltSettings();
  settings.mMaxBodies = maxBodies;
  settings.mMaxBodyPairs = Math.max(65536, maxBodies * 8);
  settings.mMaxContactConstraints = Math.max(10240, maxBodies * 4);

  const objectFilter = new Jolt.ObjectLayerPairFilterTable(2);
  objectFilter.EnableCollision(0, 1);
  objectFilter.EnableCollision(1, 1);
  const broadphase = new Jolt.BroadPhaseLayerInterfaceTable(2, 2);
  broadphase.MapObjectToBroadPhaseLayer(0, new Jolt.BroadPhaseLayer(0));
  broadphase.MapObjectToBroadPhaseLayer(1, new Jolt.BroadPhaseLayer(1));
  const objectVsBroadphase = new Jolt.ObjectVsBroadPhaseLayerFilterTable(broadphase, 2, objectFilter, 2);
  settings.mObjectLayerPairFilter = objectFilter;
  settings.mBroadPhaseLayerInterface = broadphase;
  settings.mObjectVsBroadPhaseLayerFilter = objectVsBroadphase;

  const iface = new Jolt.JoltInterface(settings);
  Jolt.destroy(settings);
  const physics = iface.GetPhysicsSystem();
  const bodyInterface = physics.GetBodyInterface();
  physics.SetGravity(new Jolt.Vec3(...gravity));
  const ids = [];
  const bodies = [];

  function addBox({ half = [0.5, 0.5, 0.5], position = [0, 0, 0], dynamic = true, activate = true, friction = 0.6, linearDamping = 0.05, angularDamping = 0.05 }) {
    const extent = new Jolt.Vec3(...half);
    const shape = new Jolt.BoxShape(extent, 0.02);
    const pos = new Jolt.RVec3(...position);
    const rot = new Jolt.Quat(0, 0, 0, 1);
    const bodySettings = new Jolt.BodyCreationSettings(shape, pos, rot,
      dynamic ? Jolt.EMotionType_Dynamic : Jolt.EMotionType_Static, dynamic ? 1 : 0);
    bodySettings.mFriction = friction; bodySettings.mLinearDamping = linearDamping; bodySettings.mAngularDamping = angularDamping;
    const body = bodyInterface.CreateBody(bodySettings);
    const id = body.GetID();
    bodyInterface.AddBody(id, activate ? Jolt.EActivation_Activate : Jolt.EActivation_DontActivate);
    ids.push(id); bodies.push(body);
    Jolt.destroy(bodySettings); Jolt.destroy(pos); Jolt.destroy(rot); Jolt.destroy(extent);
    return id;
  }

  return {
    Jolt, iface, physics, bodyInterface, ids, bodies, addBox,
    step(dt = 1 / 60) { iface.Step(dt, 1); },
    position(id) { const p = bodyInterface.GetPosition(id); return [p.GetX(), p.GetY(), p.GetZ()]; },
    isActive(id) { return bodyInterface.IsActive(id); },
    dispose() {
      for (const body of bodies) { const id = body.GetID(); bodyInterface.RemoveBody(id); bodyInterface.DestroyBody(id); }
      Jolt.destroy(iface);
    }
  };
}
