import { Vector3, Quaternion, Box3, Sphere, Ray } from "./math.js";
import { BufferGeometry } from "./geometry.js";
import { Mesh } from "./core.js";
import { DeterministicIslandScheduler } from "./DeterministicIslandScheduler.js";
export * from "./physics-certification.js";
export * from "./physics-runners.js";
export * from "./physxom.js";

export interface RigidBodyOptions {
  mass?: number;
  position?: Vector3;
  quaternion?: Quaternion;
  linearVelocity?: Vector3;
  angularVelocity?: Vector3;
  friction?: number;
  restitution?: number;
  linearDamping?: number;
  angularDamping?: number;
  type?: "dynamic" | "static" | "kinematic";
  collider?: any;
  collisionGroup?: number;
  collisionMask?: number;
  isSensor?: boolean;
  gravityScale?: number;
  maxLinearVelocity?: number;
  maxAngularVelocity?: number;
  lockTranslation?: Vector3;
  lockRotation?: Vector3;
  ccd?: boolean;
  continuous?: boolean;
}

export class RigidBody {
  mass: number;
  invMass: number;
  position: Vector3;
  quaternion: Quaternion;
  linearVelocity: Vector3;
  angularVelocity: Vector3;
  force: Vector3;
  torque: Vector3;
  friction: number;
  restitution: number;
  linearDamping: number;
  angularDamping: number;
  type: "dynamic" | "static" | "kinematic";
  collider: any;
  collisionGroup: number;
  collisionMask: number;
  isSensor: boolean;
  aabb: Box3;
  constructor(options?: RigidBodyOptions);
  applyForce(force: Vector3, worldPoint?: Vector3): void;
  applyImpulse(impulse: Vector3, worldPoint?: Vector3): void;
  applyTorque(torque: Vector3): void;
  updateAABB(): void;
  setKinematicTarget(position: Vector3, rotation?: Quaternion, dt?: number): this;
  gravityScale: number;
  maxLinearVelocity: number;
  maxAngularVelocity: number;
  lockTranslation: Vector3;
  lockRotation: Vector3;
  isKinematic: boolean;
}

export class BVHNode {
  bounds: Box3;
  left: BVHNode | null;
  right: BVHNode | null;
  triangleIndices: number[];
  isLeaf: boolean;
  constructor();
}

export class TriMeshBVH {
  geometry: BufferGeometry;
  root: BVHNode;
  maxTrianglesPerLeaf: number;
  constructor(geometry: BufferGeometry, maxTrianglesPerLeaf?: number);
  build(): void;
  raycast(ray: Ray, intersects?: any[]): any[];
}

export class GJK {
  static support(colliderA: any, colliderB: any, direction: Vector3): Vector3;
  static evaluate(colliderA: any, colliderB: any): { hit: boolean; simplex: Vector3[] };
}

export class EPA {
  static evaluate(simplex: Vector3[], colliderA: any, colliderB: any): { penetrationDepth: number; normal: Vector3; contactPoint: Vector3 };
}

export class ConvexHullCollider {
  vertices: Vector3[];
  constructor(vertices: Vector3[] | BufferGeometry);
  getSupport(direction: Vector3): Vector3;
}

export class BoxCollider {
  size: Vector3;
  constructor(width?: number, height?: number, depth?: number, options?: any);
  constructor(dimensions?: { width?: number, height?: number, depth?: number });
}

export class SphereCollider {
  radius: number;
  constructor(radius?: number, options?: any);
}

export class CapsuleCollider {
  radius: number;
  height: number;
  constructor(radius?: number, height?: number, options?: any);
}

export class PlaneCollider {
  normal: Vector3;
  constant: number;
  constructor(normal?: Vector3, constant?: number, options?: any);
}

export class TriMeshCollider {
  geometry: BufferGeometry;
  bvh: TriMeshBVH;
  constructor(geometry: BufferGeometry);
  getSupport(direction: Vector3): Vector3;
}

export class CCDSolver {
  static sweepSphere(sphere: { center: Vector3; radius: number }, velocity: Vector3, collider: any, dt: number): { hit: boolean; toi: number; point?: Vector3 };
  static sweepCapsule(capsule: { center: Vector3; radius: number; height: number }, velocity: Vector3, collider: any, dt: number): { hit: boolean; toi: number; point?: Vector3 };
  static sweepCapsuleConvex(capsule: { center: Vector3; radius: number; height: number; rotation?: Quaternion; endRotation?: Quaternion }, velocity: Vector3, convex: { shape: any; position: Vector3; rotation?: Quaternion; endRotation?: Quaternion; options?: any }, dt: number, targetVelocity?: Vector3): { hit: boolean; toi: number; point?: Vector3; normal?: Vector3; iterations: number };
  static sweepCapsuleMesh(capsule: { center: Vector3; radius: number; height: number; rotation?: Quaternion; endRotation?: Quaternion }, velocity: Vector3, mesh: { vertices: Vector3[]; indices?: ArrayLike<number>; bvh?: any; position?: Vector3; rotation?: Quaternion; endRotation?: Quaternion; options?: any }, dt: number, targetVelocity?: Vector3): { hit: boolean; toi: number; point?: Vector3; normal?: Vector3; iterations: number };
  static conservativeAdvance(distanceAt: (time: number) => { distance: number; point?: Vector3; normal?: Vector3 }, speed: number, options?: { maximumIterations?: number; tolerance?: number }): { hit: boolean; toi: number; point?: Vector3; normal?: Vector3; iterations: number };
}

export class CharacterController {
  constructor(options?: any);
  body: RigidBody;
  grounded: boolean;
  acceleration: number;
  airAcceleration: number;
  coyoteTime: number;
  jumpBufferTime: number;
  groundSnapDistance: number;
  skinWidth: number;
  maxFallSpeed: number;
  standingHeight: number;
  crouchHeight: number;
  crouched: boolean;
  groundBody: RigidBody | null;
  move(direction: Vector3, immediate?: boolean): this;
  setCrouched(crouched: boolean): boolean;
  jump(): this;
  preStep(dt: number): void;
  postStep(dt: number): void;
  getPosition(target?: Vector3): Vector3;
  reset(position: Vector3): this;
  snapshotState(): any;
  restoreState(state: any): this;
  destroy(): void;
}

export function sweptAABB(bodyA: RigidBody, bodyB: RigidBody, margin?: number): { toi: number; normal: Vector3; relativeMotion: Vector3 } | null;
export function sweptPlane(body: RigidBody, plane: RigidBody, margin?: number): { toi: number; normal: Vector3; relativeMotion: Vector3 } | null;
export function sweptRotationalAABB(bodyA: RigidBody, bodyB: RigidBody, margin?: number): { toi: number; normal: Vector3; relativeMotion: Vector3; rotational: true } | null;

export class Constraint {
  bodyA: RigidBody;
  bodyB: RigidBody;
  enabled: boolean;
  stiffness: number;
  damping: number;
  breakForce: number;
  lastForce: number;
  constructor(bodyA: RigidBody, bodyB: RigidBody);
  solve(dt: number): void;
}

export class DistanceJoint extends Constraint {
  distance: number;
  constructor(bodyA: RigidBody, bodyB: RigidBody, distance?: number);
  solve(dt: number): void;
}

export class HingeJoint extends Constraint {
  axis: Vector3;
  anchorA: Vector3;
  anchorB: Vector3;
  localAxisA: Vector3;
  localAxisB: Vector3;
  minAngle: number;
  maxAngle: number;
  motorSpeed: number;
  maxTorque: number;
  constructor(bodyA: RigidBody, bodyB: RigidBody, axis?: Vector3, anchorA?: Vector3, anchorB?: Vector3);
  solve(dt: number): void;
}

export class BallAndSocketJoint extends Constraint {
  anchorA: Vector3;
  anchorB: Vector3;
  constructor(bodyA: RigidBody, bodyB: RigidBody, anchorA?: Vector3, anchorB?: Vector3);
  solve(dt: number): void;
}

export class SliderJoint extends Constraint {
  axis: Vector3;
  localAxis: Vector3;
  minLimit: number;
  maxLimit: number;
  motorSpeed: number;
  maxForce: number;
  constructor(bodyA: RigidBody, bodyB: RigidBody, axis?: Vector3, minLimit?: number, maxLimit?: number);
  solve(dt: number): void;
}

export const D6_FREE: "free";
export const D6_LIMITED: "limited";
export const D6_LOCKED: "locked";
export class D6Joint extends Constraint {
  linear: Array<{ mode: "free" | "limited" | "locked"; min: number; max: number; motorVelocity: number; maxForce: number }>;
  angular: Array<{ mode: "free" | "limited" | "locked"; min: number; max: number; motorVelocity: number; maxForce: number }>;
  constructor(bodyA: RigidBody, bodyB: RigidBody, options?: any);
  setLinearAxis(axis: 0 | 1 | 2, mode: "free" | "limited" | "locked", min?: number, max?: number): this;
  setAngularAxis(axis: 0 | 1 | 2, mode: "free" | "limited" | "locked", min?: number, max?: number): this;
  setLinearMotor(axis: 0 | 1 | 2, velocity: number, maxForce: number): this;
  setAngularMotor(axis: 0 | 1 | 2, velocity: number, maxTorque: number): this;
  solve(dt: number): void;
}

export class SpringJoint extends Constraint {
  restLength: number;
  stiffness: number;
  damping: number;
  constructor(bodyA: RigidBody, bodyB: RigidBody, restLength?: number, stiffness?: number, damping?: number);
  solve(dt: number): void;
}

export class RagdollChain {
  bodies: RigidBody[];
  joints: Constraint[];
  constructor();
  addBody(body: RigidBody): void;
  addJoint(joint: Constraint): void;
  update(dt: number): void;
}

export class ClothSimulation {
  width: number;
  height: number;
  segmentsX: number;
  segmentsY: number;
  particles: Array<{ position: Vector3; previous: Vector3; original: Vector3; invMass: number }>;
  constraints: Array<{ p1: number; p2: number; restLength: number; stiffness: number }>;
  mesh: Mesh;
  constructor(width?: number, height?: number, segmentsX?: number, segmentsY?: number);
  step(dt: number, iterations?: number): void;
  pin(x: number, y: number): void;
  snapshot(): any; restore(state:any):this; report():any;
}

export class SoftBodySimulation {
  mesh: Mesh;
  particles: Array<{ position: Vector3; previous: Vector3; invMass: number }>;
  tetrahedra: Array<[number, number, number, number]>;
  constructor(geometry: BufferGeometry);
  step(dt: number, iterations?: number): void;
  snapshot(): any; restore(state:any):this; report():any;
}

export class SPHFluidSimulation {
  maxParticles: number;
  h: number;
  restDensity: number;
  gasConstant: number;
  viscosity: number;
  gravity: Vector3;
  positions: Float32Array;
  velocities: Float32Array;
  densities: Float32Array;
  pressures: Float32Array;
  particleCount: number;
  constructor(maxParticles?: number, options?: { h?: number; restDensity?: number; gasConstant?: number; viscosity?: number; gravity?: Vector3 });
  addParticle(x: number, y: number, z: number): void;
  step(dt: number): void;
  snapshot(): any; restore(state:any):this; report():any;
}

export class ContactPointState {
  point: Vector3;
  normal: Vector3;
  penetration: number;
  normalImpulse: number;
  tangentImpulse: number;
  tangent: Vector3;
  age: number;
  constructor(contact: { point: Vector3; normal: Vector3; penetration: number });
  refresh(contact: { point: Vector3; normal: Vector3; penetration: number }): this;
}

export class PersistentContactManifold {
  bodyA: RigidBody;
  bodyB: RigidBody;
  points: ContactPointState[];
  touched: boolean;
  age: number;
  untouchedFrames: number;
  constructor(bodyA: RigidBody, bodyB: RigidBody);
  update(contact: { point: Vector3; normal: Vector3; penetration: number }, matchDistance: number): ContactPointState;
  prune(): boolean;
}

export class ContactManifoldCache {
  matchDistance: number;
  maxUntouchedFrames: number;
  warmStartFactor: number;
  manifolds: Map<string, PersistentContactManifold>;
  frame: number;
  readonly size: number;
  constructor(options?: { matchDistance?: number; maxUntouchedFrames?: number; warmStartFactor?: number });
  key(bodyA: RigidBody, bodyB: RigidBody): string;
  beginFrame(): this;
  touch(bodyA: RigidBody, bodyB: RigidBody): PersistentContactManifold | null;
  update(bodyA: RigidBody, bodyB: RigidBody, contact: { point: Vector3; normal: Vector3; penetration: number }): { key: string; manifold: PersistentContactManifold; point: ContactPointState };
  endFrame(): this;
  removeBody(body: RigidBody): this;
  clear(): this;
}

export interface PhysicsIsland {
  id: number;
  bodies: RigidBody[];
  pairs: Array<[RigidBody, RigidBody]>;
  constraints: Constraint[];
  sleeping: boolean;
}

export class PhysicsIslandBuilder {
  build(bodies: RigidBody[], pairs: Array<[RigidBody, RigidBody]>, constraints?: Constraint[]): PhysicsIsland[];
}

export class PhysicsProfiler {
  capacity: number;
  invalidStates: number;
  constructor(options?: { capacity?: number });
  record(world: PhysXom): any;
  values(): any[];
  report(): { samples: number; medianStepMs: number; p95StepMs: number; p99StepMs: number; maximumStepMs: number; invalidStates: number; latest: any };
  reset(): this;
}

export class PhysXom {
  readonly name: "PhysXom";
  readonly version: "v10";
  executionBackend: string;
  capabilities: Set<string>;
  originOffset: Vector3;
  profiler: PhysicsProfiler | null;
  gravity: Vector3;
  bodies: RigidBody[];
  constraints: Constraint[];
  substeps: number;
  broadphase: "sap" | "grid" | "aabb";
  manifolds: ContactManifoldCache;
  islandBuilder: PhysicsIslandBuilder;
  islandScheduler: DeterministicIslandScheduler | null;
  islands: PhysicsIsland[];
  stats: { steps: number; bodies: number; broadphasePairs: number; narrowphaseTests: number; contacts: number; manifolds: number; islands: number; activeIslands: number; sleeping: number; stepMs: number };
  onCollisionStart: ((bodyA: RigidBody, bodyB: RigidBody, contact: any) => void) | null;
  onCollisionStay: ((bodyA: RigidBody, bodyB: RigidBody, contact: any) => void) | null;
  onCollisionEnd: ((bodyA: RigidBody, bodyB: RigidBody, contact: any) => void) | null;
  constructor(options?: { gravity?: Vector3; substeps?: number; fixedTimeStep?: number; maxSubSteps?: number; iterations?: number; broadphase?: "sap" | "grid" | "aabb"; broadphaseCellSize?: number; deterministic?: boolean; profiler?: PhysicsProfiler; manifolds?: { matchDistance?: number; maxUntouchedFrames?: number; warmStartFactor?: number }; islandScheduler?: DeterministicIslandScheduler | false; islandScheduling?: any });
  addBody(body: RigidBody): void;
  removeBody(body: RigidBody): void;
  addConstraint(constraint: Constraint): void;
  removeConstraint(constraint: Constraint): void;
  step(dt: number): void;
  capabilityReport(): { name: string; version: string; fullEngine: true; executionBackend: string; capabilities: string[]; bodies: number; constraints: number; originOffset: number[]; stats: any };
  shiftOrigin(offset: Vector3): this;
  snapshot(): any;
  restore(snapshot: any): this;
  overlapAABB(aabb: Box3, options?: { mask?: number; includeSensors?: boolean; predicate?: (body: RigidBody) => boolean }): RigidBody[];
  querySphere(center: Vector3, radius: number, options?: { mask?: number; includeSensors?: boolean; predicate?: (body: RigidBody) => boolean }): RigidBody[];
  sweepSphere(origin: Vector3, radius: number, direction: Vector3, maxDistance?: number, options?: { exclude?: RigidBody; mask?: number; includeSensors?: boolean; predicate?: (body: RigidBody) => boolean }): { body: RigidBody; point: Vector3; normal: Vector3; distance: number; toi: number } | null;
  raycast(ray: Ray, maxDistance?: number, options?: RigidBody | { exclude?: RigidBody; mask?: number; group?: number; includeSensors?: boolean; predicate?: (body: RigidBody) => boolean; firstHit?: boolean }): Array<{ body: RigidBody; point: Vector3; normal: Vector3; distance: number }>;
}

/** @deprecated Use PhysXom, the canonical full physics engine. */
export class PhysicsWorld extends PhysXom {}

export class GPUBroadphase {
  pairs: number[][];
  updateCount: number;
  constructor(renderer: any);
  update(world: any): Promise<GPUBroadphase>;
  bodyPairs(world: any): any[][];
}

export class FixedSimulation {
  timeStep: number;
  maxSubSteps: number;
  accumulator: number;
  tick: number;
  time: number;
  world: any;
  onTick: ((tick: number, input: any, sim: FixedSimulation) => void) | null;
  onSnapshot: (() => any) | null;
  onRestore: ((extra: any, sim: FixedSimulation) => void) | null;
  inputDelay: number;
  defaultInput: any;
  inputs: Record<number, any>;
  constructor(options?: { timeStep?: number; maxSubSteps?: number; world?: any; onTick?: (tick: number, input: any, sim: FixedSimulation) => void; onSnapshot?: () => any; onRestore?: (extra: any, sim: FixedSimulation) => void; inputDelay?: number; defaultInput?: any });
  pushInput(tick: number, input: any): FixedSimulation;
  inputAt(tick: number): any;
  currentInput(): any;
  advance(frameDelta: number): number;
  stepOnce(): FixedSimulation;
  snapshot(): any;
  restore(state: any): FixedSimulation;
  interpolatedPosition(body: any, alpha: number, target?: any): any;
  applyInterpolation(alpha: number): FixedSimulation;
  reset(): FixedSimulation;
}

export class RollbackSimulation {
  simulation: FixedSimulation;
  maxRollback: number;
  confirmedTick: number;
  stats: { steps: number; predictions: number; corrections: number; rollbacks: number; replayedTicks: number; maxRollbackDepth: number; droppedLateInputs: number; hashChecks: number; hashMismatches: number };
  constructor(options: { simulation: FixedSimulation; maxRollback?: number; defaultInput?: any; predictor?: (tick: number, previous: any, rollback: RollbackSimulation) => any; compare?: (a: any, b: any) => boolean; onRollback?: (fromTick: number, targetTick: number, depth: number, rollback: RollbackSimulation) => void; onHashMismatch?: (tick: number, localHash: number | undefined, remoteHash: number, peer: any, rollback: RollbackSimulation) => void });
  setInput(tick: number, input: any, confirmed?: boolean): this;
  step(): this;
  advance(delta: number): number;
  stepTo(targetTick: number): this;
  rollback(tick: number): boolean;
  verifyHash(tick: number, remoteHash: number, peer?: any): { tick: number; local: number | undefined; remote: number; matches: boolean; peer: any };
  stateHash(tick?: number): number | undefined;
  report(): any;
  dispose(): this;
}

export function cloneRollbackState<T>(value: T): T;
export function hashRollbackState(value: any, seed?: number): number;

export { PhysXom as PhysXomEngine };
export { PhysXomAccelerator, PhysXomBackendEngine, PhysXomBodyStore, PhysXomReleaseGate } from "./physxom.js";
export * from "./RealTimeDestructionCompiler.js";
export * from "./UnifiedMultiphysicsWorld.js";
export * from "./NeuralCharacterMotionEngine.js";
export * from "./SemanticWorldSystem.js";
export * from "./SelfOptimizingAssetPipeline.js";
export * from "./PersistentSimulationRegions.js";
export * from "./CausalTimeTravel.js";
export * from "./NeuralAudioPropagation.js";
export * from "./ProceduralCivilizationGenerator.js";
export * from "./LiveSceneCollaboration.js";
export * from "./RuntimeContentFabricator.js";
export * from "./AdaptiveNPCMind.js";
export * from "./AutomaticCinematicSystem.js";
export * from "./AutonomousEngineCertificationSuite.js";
export * from "./ParallelWorkerTaskGraph.js";
export * from "./ExactAdaptiveSimulationScheduler.js";
export * from "./IncrementalStateArchive.js";
export * from "./DeterministicIslandScheduler.js";
export * from "./ProductionWorkloadGraph.js";
export * from "./AdaptiveSubsystemOrchestrator.js";
export * from "./RegionSynchronizationSession.js";
export * from "./IncrementalRollbackStore.js";
export * from "./ExecutionOptimizationCertification.js";
export * from "./ProductionWorkerPool.js";

export { PhysXWasmBackend, createPhysXWasmBackend, REQUIRED_PHYSX_BRIDGE_METHODS, resolvePhysXModule } from "./physxom.js";
export * from "./mobile.js";
export class ConstraintGraphSolver { constructor(options?:any); addParticle(position:number[],options?:any):number; addDistance(a:number,b:number,options?:any):number; compile():this; step(delta:number):any; snapshot():any; restore(data:any):this; report():any }
export class IPCBarrierSolver { constructor(options?:any); timeOfImpact(a:any,b:any,delta:number):number; solve(bodies:any[],delta:number):any; report():any }
export class SparseMPMSolver { constructor(options?:any); addParticle(position:number[],options?:any):number; step(delta:number,context?:any):any; applyImpulse(position:number[],impulse:number[],radius:number):number; snapshot():any; restore(data:any):this; report():any }
export class CoupledFluidDynamics { constructor(options?:any); addParticle(position:number[],velocity?:number[]):this; sampleVelocity(position:number[]):number[]; step(delta:number,bodies?:any[]):any; snapshot():any; restore(data:any):this; report():any }
export class DifferentiableDynamicsPolicy { constructor(options?:any); gradient(simulate:(parameters:any,context:any)=>number,parameters:any,names?:string[],context?:any):any; report():any }
export class SharedPhysicsLayout { constructor(options?:any); setBodies(values:any[]):this; setContacts(values:any[]):this; setStress(values:number[][]):this; pack():any; report():any }
export class SparseCombustionSolver { constructor(options?:any); injectSphere(position:number[],radius:number,values?:any):number; step(delta:number,context?:any):any; sample(position:number[]):any; packBricks():any; snapshot():any; restore(state:any):this; report():any }
export class VFXEventTimeline { constructor(options?:any); emit(type:string,descriptor?:any):number; step(delta:number):any; snapshot():any; restore(state:any):this; report():any }
