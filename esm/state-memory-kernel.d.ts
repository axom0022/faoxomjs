export class CopyOnWritePageArena {
  constructor(options?: { pageSize?: number; maximumBytes?: number; root?: string });
  readonly pageSize: number; readonly maximumBytes: number; readonly length: number;
  reserve(byteLength: number): { address: number; byteLength: number };
  fork(name: string, source?: string): this;
  release(name: string): boolean;
  write(branch: string, address: number, value: ArrayBuffer | ArrayBufferView): this;
  read(branch: string, address: number, byteLength: number): Uint8Array;
  fingerprint(branch: string): string;
  report(): any;
}
export type GenerationalHandle = Readonly<{ index: number; generation: number }>;
export class GenerationalHandlePool<T = any> {
  constructor(options?: { maximumHandles?: number });
  create(value: T): GenerationalHandle;
  has(handle: GenerationalHandle): boolean;
  get(handle: GenerationalHandle): T;
  set(handle: GenerationalHandle, value: T): this;
  remove(handle: GenerationalHandle): boolean;
  entries(): Array<{ handle: GenerationalHandle; value: T }>;
  snapshot(): any;
  restore(snapshot: any): this;
  report(): any;
}
export class DirtyHierarchy {
  constructor(options?: { maximumNodes?: number });
  register(id: string, parent?: string | null): this;
  compile(): this;
  mark(id: string): this;
  propagate(): this;
  consume(options?: { clear?: boolean }): string[];
  clear(id?: string): this;
  report(): any;
}
export function morton3D(x: number | bigint, y: number | bigint, z: number | bigint): bigint;
export class MortonSpatialIndex<T = any> {
  constructor(options?: { cellSize?: number; maximumCellsPerQuery?: number });
  insert(id: string, position: ArrayLike<number>, value?: T): this;
  update(id: string, position: ArrayLike<number>): this;
  remove(id: string): boolean;
  queryRadius(center: ArrayLike<number>, radius: number): Array<{ id: string; position: number[]; value: T; code: bigint }>;
  ordered(): Array<{ id: string; position: number[]; value: T; code: bigint }>;
  report(): any;
}
export type CausalMutation = Readonly<{ format: "faoxom-causal-mutation-1"; id: string; actor: string; clock: number; tick: number; operation: string; target: string; payload: any; dependencies: string[]; sequence: number }>;
export class CausalMutationGraph {
  constructor(options?: { maximumMutations?: number });
  append(options?: { actor?: string; clock?: number; tick?: number; operation?: string; target?: string; payload?: any; dependencies?: string[] }): CausalMutation;
  affected(ids: string[], options?: { ignoreMissing?: boolean }): CausalMutation[];
  replay<T>(ids: string[], apply: (mutation: CausalMutation, context: any) => T, context?: any): { mutations: CausalMutation[]; results: T[] };
  compact(beforeTick: number, summarize: (mutations: CausalMutation[]) => any): { removed: number; summary: any };
  report(): any;
}
export class MemoryBudgetLedger {
  constructor(options?: { budgets?: Record<string, number> });
  setBudget(category: string, bytes: number): this;
  allocate(category: string, bytes: number, metadata?: any): string;
  resize(id: string, bytes: number): this;
  release(id: string): boolean;
  pressure(category: string): number;
  report(): any;
}
export class QualityFallbackController {
  constructor(options?: { minimumDwellFrames?: number; upgradeThreshold?: number; downgradeThreshold?: number });
  addLevel(id: string, options?: { rank?: number; maximumFrameMs?: number; maximumMemoryPressure?: number; values?: any }): this;
  evaluate(metrics?: { frameMs?: number; memoryPressure?: number }): { changed: boolean; id: string; values: any; frame: number };
  report(): any;
}
