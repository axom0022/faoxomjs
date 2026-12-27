import { Vector3 } from "./math.js";
import { PhysXom } from "./physics.js";
export { PhysXom } from "./physics.js";
export { PhysXom as PhysXomEngine };
export const PHYSXOM_VERSION: "v10";
export const PHYSXOM_REQUIRED_AREAS: readonly string[];
export const PHYSICS_COMBINE_MODES: readonly ["average", "minimum", "maximum", "multiply"];
export function combinePhysicsValue(a: number, b: number, mode?: "average" | "minimum" | "maximum" | "multiply"): number;
export class PhysicsMaterial { constructor(options?: any); name: string; density: number; friction: number; staticFriction: number; dynamicFriction: number; restitution: number; rollingFriction: number; spinningFriction: number; adhesion: number; softness: number; contactDamping: number; surfaceVelocity: Vector3 | null; frictionCombine: string; restitutionCombine: string; combine(other: PhysicsMaterial): Record<string, number> }
export class PhysicsMaterialLibrary { add(name: string, material?: PhysicsMaterial | any): PhysicsMaterial; get(name: string): PhysicsMaterial | null; has(name: string): boolean; remove(name: string): boolean; clear(): this }
export interface PhysXomHandle { index: number; generation: number }
export class PhysXomBodyStore { constructor(capacity?: number); capacity: number; count: number; activeCount: number; create(body?: any): PhysXomHandle; valid(handle: PhysXomHandle): boolean; destroy(handle: PhysXomHandle): boolean; syncFromBody(index: number, body: any): this; syncToBodies(): this; integrate(dt: number, gravity?: Vector3): this; memoryUsage(): { capacity: number; activeBodies: number; allocatedBytes: number }; snapshot(): any }
export class PhysXomJSBackend { constructor(options?: any); kind: "js"; world: any; step(dt: number): any; snapshot(): any; restore(state: any): this; dispose(): this }
export function loadPhysXomWasmBytes(options?: { wasmBytes?: BufferSource; wasmURL?: string | URL }): Promise<BufferSource>;
export class PhysXomWasmBackend { constructor(options: { bodyStore: PhysXomBodyStore; gravity?: Vector3; wasmBytes?: BufferSource; wasmURL?: string | URL }); kind: "wasm-scalar"; store: PhysXomBodyStore; gravity: Vector3; capabilities: Set<string>; init(): Promise<this>; step(dt: number): { backend: string; bodies: number; memoryBytes: number }; snapshot(): any; dispose(): this }
export function createPhysXomWasmBackend(options: { bodyStore: PhysXomBodyStore; gravity?: Vector3; wasmBytes?: BufferSource; wasmURL?: string | URL }): Promise<PhysXomWasmBackend>;
export class PhysXomThreadedWasmBackend { constructor(options: { bodyStore: PhysXomBodyStore; gravity?: Vector3; wasmBytes?: BufferSource; threads?: number }); kind: "wasm-threads"; store: PhysXomBodyStore; workerCount: number; capabilities: Set<string>; init(): Promise<this>; step(dt: number): Promise<{ backend: string; bodies: number; threads: number; memoryBytes: number; zeroCopy: boolean }>; snapshot(): any; dispose(): Promise<this> }
export function createPhysXomThreadedWasmBackend(options: { bodyStore: PhysXomBodyStore; gravity?: Vector3; wasmBytes?: BufferSource; threads?: number }): Promise<PhysXomThreadedWasmBackend>;
export const REQUIRED_PHYSX_BRIDGE_METHODS: readonly string[];
export function resolvePhysXModule(options: { module?: any; factory?: Function; importURL?: string; moduleOptions?: any }): Promise<any>;
export class PhysXWasmBackend { constructor(options: any); capabilities: Set<string>; init(): Promise<this>; addBody(id: string|number, descriptor?: any): any; removeBody(id: string|number): boolean; step(dt: number, substeps?: number): Float32Array; sync(objects: Map<any,any>|Record<string,any>): this; report(): any; dispose(): this; }
export function createPhysXWasmBackend(options: any): Promise<PhysXWasmBackend>;
export class PhysXomAccelerator { constructor(options?: any); bodyStore: PhysXomBodyStore; backend: any; backendName: string | null; init(options?: any): Promise<this>; step(dt: number): any; capabilityReport(): any; dispose(): this }
/** @deprecated Use PhysXomAccelerator for low-level batch execution. */
export { PhysXomAccelerator as PhysXomBackendEngine };
export class PhysXomReleaseGate { constructor(options?: { minimumAdvantagePercent?: number; maximumP95RegressionPercent?: number; maximumMemoryRegressionPercent?: number }); evaluate(evidence: any): { ok: boolean; failures: string[]; requiredAreas: string[]; thresholds: any } }
