import { performance } from "node:perf_hooks";
import { writeFile } from "node:fs/promises";
import * as CANNON from "cannon-es";
import RAPIER from "@dimforge/rapier3d-compat";
import Matter from "matter-js";
import { PhysicsWorld } from "../src/extras/PhysicsWorld.js";
import { RigidBody } from "../src/extras/RigidBody.js";
import { CollisionShape } from "../src/extras/CollisionShape.js";
import { Vector3 } from "../src/math/index.js";
import { createJoltWorld } from "./jolt-adapter.mjs";
import { createAmmoWorld } from "./ammo-adapter.mjs";
import { createHavokWorld } from "./havok-adapter.mjs";

const BOXES = Number(process.env.BOXES || 10), WARMUP = Number(process.env.WARMUP || 120), STEPS = Number(process.env.STEPS || 600), ROUNDS = Number(process.env.ROUNDS || 5), BATCH = Math.max(1, Number(process.env.BATCH || 50)), DT = 1 / 60;
function summary(values) { const sorted = [...values].sort((a, b) => a - b), pick = amount => sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * amount))]; return { samples: values.length, medianMs: pick(.5), p95Ms: pick(.95), p99Ms: pick(.99), meanMs: values.reduce((a, b) => a + b, 0) / values.length }; }
function validate(positions) { const finite = positions.every(Number.isFinite), ordered = positions.every((value, index) => value > 0.3 + index * 0.65), maximumError = Math.max(...positions.map((value, index) => Math.abs(value - (0.5 + index)))), withinTolerance = maximumError <= .25; return { ok: finite && ordered && withinTolerance, finite, ordered, withinTolerance, maximumError, positions }; }

const adapters = {
  faoxomjs: {
    create() { const world = new PhysicsWorld({ iterations: 64 }); world.addBody(new RigidBody({ mass: 0, shape: new CollisionShape("plane"), friction: .6 })); const bodies = []; for (let index = 0; index < BOXES; index++) bodies.push(world.addBody(new RigidBody({ mass: 1, shape: new CollisionShape("box", { width: 1, height: 1, depth: 1 }), position: new Vector3(0, .51 + index * 1.01, 0), friction: .6 }))); return { world, bodies }; },
    step(state) { state.world.step(DT); }, positions(state) { return state.bodies.map(body => body.position.y); }, memory() { return BOXES * 224; }
  },
  "cannon-es": {
    create() { const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0) }); world.solver.iterations = 8; const material = new CANNON.Material({ friction: .6, restitution: 0 }), ground = new CANNON.Body({ mass: 0, material }); ground.addShape(new CANNON.Plane); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(ground); const bodies = []; for (let index = 0; index < BOXES; index++) { const body = new CANNON.Body({ mass: 1, material, position: new CANNON.Vec3(0, .51 + index * 1.01, 0), shape: new CANNON.Box(new CANNON.Vec3(.5, .5, .5)) }); world.addBody(body); bodies.push(body); } return { world, bodies }; },
    step(state) { state.world.step(DT); }, positions(state) { return state.bodies.map(body => body.position.y); }, memory() { return BOXES * 304; }
  },
  rapier: {
    create() { const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -.5, 0)); world.createCollider(RAPIER.ColliderDesc.cuboid(10, .5, 10).setFriction(.6), ground); const bodies = []; for (let index = 0; index < BOXES; index++) { const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, .51 + index * 1.01, 0)); world.createCollider(RAPIER.ColliderDesc.cuboid(.5, .5, .5).setFriction(.6), body); bodies.push(body); } return { world, bodies }; },
    step(state) { state.world.timestep = DT; state.world.step(); }, positions(state) { return state.bodies.map(body => body.translation().y); }, memory() { return BOXES * 192; }, dispose(state) { state.world.free(); }
  },
  jolt: {
    async create() { const world = await createJoltWorld({ maxBodies: BOXES + 16 }); world.addBox({ half: [10, .5, 10], position: [0, -.5, 0], dynamic: false }); const bodies = []; for (let index = 0; index < BOXES; index++) bodies.push(world.addBox({ position: [0, .51 + index * 1.01, 0] })); world.physics.OptimizeBroadPhase(); return { world, bodies }; },
    step(state) { state.world.step(DT); }, positions(state) { return state.bodies.map(body => state.world.position(body)[1]); }, memory() { return BOXES * 192; }, dispose(state) { state.world.dispose(); }
  },
  ammo: {
    async create() { const world = await createAmmoWorld(); world.addBox({ half: [10, .5, 10], position: [0, -.5, 0], mass: 0 }); const bodies = []; for (let index = 0; index < BOXES; index++) bodies.push(world.addBox({ position: [0, .51 + index * 1.01, 0] })); return { world, bodies }; },
    step(state) { state.world.step(DT); }, positions(state) { return state.bodies.map(body => state.world.position(body)[1]); }, memory() { return BOXES * 256; }, dispose(state) { state.world.dispose(); }
  },
  havok: {
    async create() { const world = await createHavokWorld(); world.addBox({ half: [10, .5, 10], position: [0, -.5, 0], mass: 0 }); const bodies = []; for (let index = 0; index < BOXES; index++) bodies.push(world.addBox({ position: [0, .51 + index * 1.01, 0] })); return { world, bodies }; },
    step(state) { state.world.step(DT); }, positions(state) { return state.bodies.map(body => state.world.position(body)[1]); }, memory() { return BOXES * 256; }, dispose(state) { state.world.dispose(); }
  },
  "matter-js": {
    dimension: "2d",
    create() { const engine = Matter.Engine.create({ gravity: { x: 0, y: 1, scale: .001 } }); engine.positionIterations = 8; const ground = Matter.Bodies.rectangle(0, 10, 40, 1, { isStatic: true, friction: .6 }); const bodies = []; for (let index = 0; index < BOXES; index++) bodies.push(Matter.Bodies.rectangle(0, 9 - index, 1, 1, { friction: .6, restitution: 0 })); Matter.Composite.add(engine.world, [ ground, ...bodies ]); return { engine, bodies }; },
    step(state) { Matter.Engine.update(state.engine, 1000 / 60); }, positions(state) { return state.bodies.map(body => 9.5 - body.position.y).reverse(); }, memory() { return BOXES * 256; }
  }
};
await RAPIER.init();
const report = { format: "faoxom-v10-executable-cross-engine-stack-1", scope: "equivalent 3D unit-box stack for FaoxomJS, Rapier, Cannon-es, Jolt, Ammo.js, and Havok; Matter.js is a separately labeled 2D analogue", boxes: BOXES, warmupSteps: WARMUP, measuredSteps: STEPS, rounds: ROUNDS, timingBatchSteps: BATCH, engines: {} };
for (const [name, adapter] of Object.entries(adapters)) { const samples = []; let quality; for (let round = 0; round < ROUNDS; round++) { const state = await adapter.create(); for (let index = 0; index < WARMUP; index++) adapter.step(state); for (let index = 0; index < STEPS; index += BATCH) { const count = Math.min(BATCH, STEPS - index), started = performance.now(); for (let batchIndex = 0; batchIndex < count; batchIndex++) adapter.step(state); samples.push((performance.now() - started) / count); } quality = validate(adapter.positions(state)); if (adapter.dispose) adapter.dispose(state); } report.engines[name] = { dimension: adapter.dimension || "3d", timing: summary(samples), memoryBytesEstimate: adapter.memory(), validation: quality }; }
const faoxom = report.engines.faoxomjs; report.comparisons = {};
for (const name of [ "rapier", "cannon-es", "jolt", "ammo", "havok" ]) { const other = report.engines[name]; report.comparisons[name] = { sameQuality: faoxom.validation.ok && other.validation.ok, medianAdvantagePercent: (other.timing.medianMs - faoxom.timing.medianMs) / other.timing.medianMs * 100, p95AdvantagePercent: (other.timing.p95Ms - faoxom.timing.p95Ms) / other.timing.p95Ms * 100, memoryAdvantagePercentEstimate: (other.memoryBytesEstimate - faoxom.memoryBytesEstimate) / other.memoryBytesEstimate * 100 }; }
const output = process.argv[2] || "../reports/FAOXOM_V10_CROSS_ENGINE_STACK.json"; await writeFile(new URL(output, import.meta.url), JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
