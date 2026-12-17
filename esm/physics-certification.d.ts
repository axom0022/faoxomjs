export const PHYSICS_REFERENCE_ENGINES: readonly ["faoxomjs", "rapier", "jolt", "havok", "chaos", "bepu", "ammo", "cannon-es", "matter-js"];
export const PHYSICS_CERTIFICATION_WORKLOADS: readonly ["sparse-broadphase", "dense-broadphase", "rigid-stack", "compound-shapes", "convex-collision", "triangle-mesh", "continuous-collision", "constraints", "ragdoll", "character-controller", "vehicle", "destruction", "cloth", "soft-body", "fluid", "queries", "sleeping", "determinism", "rollback", "memory", "endurance"];
export interface PhysicsTimingSummary { samples: number; meanMs: number; medianMs: number; p95Ms: number; p99Ms: number; minMs: number; maxMs: number }
export function summarizePhysicsSamples(values: number[]): PhysicsTimingSummary;
export class PhysicsBackendRegistry {
  register(name: string, factory: (options?: any) => any | Promise<any>, capabilities?: string[]): this;
  unregister(name: string): boolean;
  has(name: string): boolean;
  list(): Array<{ name: string; capabilities: string[] }>;
  create(name: string, options?: any): Promise<any>;
  negotiate(requirements?: string[], preference?: string[]): string | null;
}
export interface PhysicsEngineAdapter { create(options?: any): any | Promise<any>; step(engine: any, dt: number): any | Promise<any>; synchronize?(engine: any): any | Promise<any>; memory?(engine: any, state: any): any | Promise<any>; diagnostics?(engine: any, state: any): any | Promise<any>; dispose?(engine: any): any | Promise<any> }
export interface PhysicsWorkload { setup(engine: any, adapter: PhysicsEngineAdapter, round: number): any | Promise<any>; beforeStep?(engine: any, state: any, step: number, warmup: boolean): any | Promise<any>; validate?(engine: any, state: any, maximumError: number): { ok: boolean; [key: string]: any } | Promise<{ ok: boolean; [key: string]: any }>; dispose?(engine: any, state: any): any | Promise<any>; timeStep?: number; options?: Partial<PhysicsCertificationOptions> }
export interface PhysicsCertificationOptions { warmupSteps: number; measuredSteps: number; rounds: number; minimumAdvantagePercent: number; maximumP95RegressionPercent: number; maximumMemoryRegressionPercent: number; maximumError: number }
export class PhysicsCertificationSuite {
  constructor(options?: Partial<PhysicsCertificationOptions>);
  addEngine(name: string, adapter: PhysicsEngineAdapter): this;
  addWorkload(name: string, definition: PhysicsWorkload): this;
  missingWorkloads(): string[];
  missingEngines(): string[];
  run(environment?: Record<string, unknown>): Promise<Record<string, any> & { version: "v10"; ok: boolean; wins: number; losses: number; inconclusive: number }>;
}
