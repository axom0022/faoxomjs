import HavokPhysics from '@babylonjs/havok';
import { readFile } from 'node:fs/promises';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector.js';
import { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin.js';
import { PhysicsBody } from '@babylonjs/core/Physics/v2/physicsBody.js';
import { PhysicsShapeBox } from '@babylonjs/core/Physics/v2/physicsShape.js';
import { PhysicsMotionType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin.js';
import '@babylonjs/core/Physics/joinedPhysicsEngineComponent.js';

/** Executable Havok WASM adapter through Babylon's official v2 plugin. */
export async function createHavokWorld({ gravity = [0, -9.81, 0] } = {}) {
  const engine = new NullEngine({ renderWidth: 1, renderHeight: 1 });
  const scene = new Scene(engine);
  const wasmBinary = await readFile(new URL('../node_modules/@babylonjs/havok/lib/esm/HavokPhysics.wasm', import.meta.url));
  const havok = await HavokPhysics({ wasmBinary });
  const plugin = new HavokPlugin(true, havok);
  scene.enablePhysics(new Vector3(...gravity), plugin);
  const physics = scene.getPhysicsEngine();
  const records = [];

  function addBox({ half = [0.5, 0.5, 0.5], position = [0, 0, 0], mass = 1, startAsleep = false } = {}) {
    const node = new TransformNode('havok-body', scene); node.position.set(...position); node.rotationQuaternion = Quaternion.Identity();
    const body = new PhysicsBody(node, mass ? PhysicsMotionType.DYNAMIC : PhysicsMotionType.STATIC, startAsleep, scene);
    const shape = new PhysicsShapeBox(Vector3.Zero(), Quaternion.Identity(), new Vector3(half[0] * 2, half[1] * 2, half[2] * 2), scene);
    body.shape = shape; if (mass) body.setMassProperties({ mass });
    records.push({ node, body, shape }); return body;
  }

  return {
    engine, scene, plugin, physics, records, addBox,
    step(dt = 1 / 60) { physics._step(dt); },
    position(body) { const p = body.transformNode.position; return [p.x, p.y, p.z]; },
    velocity(body) { const v = body.getLinearVelocity(); return [v.x, v.y, v.z]; },
    dispose() { for (const { body, shape, node } of records) { body.dispose(); shape.dispose(); node.dispose(); } scene.dispose(); engine.dispose(); }
  };
}
