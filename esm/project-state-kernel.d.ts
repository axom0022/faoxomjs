export type SchemaField = {
  type?: "any" | "array" | "integer" | "typedArray" | "object" | "string" | "number" | "boolean";
  required?: boolean;
  nullable?: boolean;
  enum?: unknown[];
  items?: SchemaField;
  default?: unknown;
  validate?: (value: unknown, root: Record<string, unknown>) => boolean;
};
export type SchemaDefinition = { fields?: Record<string, SchemaField>; allowUnknown?: boolean; validate?: (value: Record<string, unknown>) => boolean };
export class VersionedSchemaRegistry {
  define(name: string, version: number, definition: SchemaDefinition): this;
  latest(name: string): number;
  get(name: string, version?: number): SchemaDefinition;
  migrate(name: string, fromVersion: number, toVersion: number, migrate: (value: any) => any): this;
  validate(name: string, version: number, value: unknown): { valid: boolean; errors: string[]; name: string; version: number };
  applyDefaults(name: string, version: number, value: any): any;
  upgrade(name: string, fromVersion: number, value: any, targetVersion?: number): { name: string; version: number; value: any };
  manifest(): any;
}
export type ProjectNode<T = any> = Readonly<{ format: "faoxom-project-node-1"; hash: string; schema: string; version: number; parent: string | null; tick: number; metadata: any; data: T; sequence: number }>;
export type ProjectPatch = { format: "faoxom-project-patch-1"; base: string; target: string; schema: string; version: number; operations: Array<{ op: string; path: string; value?: any }>; targetFingerprint: string };
export class PersistentProjectStore {
  constructor(options?: { crypto?: Crypto; schemas?: VersionedSchemaRegistry; maximumNodes?: number });
  schemas: VersionedSchemaRegistry;
  commit<T>(value: T, options?: { schema?: string; version?: number; upgrade?: boolean; parent?: string | null; branch?: string; tick?: number; metadata?: any }): Promise<ProjectNode<T>>;
  resolve(reference: string | ProjectNode): ProjectNode;
  branch(name: string, reference: string): ProjectNode;
  checkout<T = any>(reference: string): ProjectNode<T>;
  diff(from: string, to: string): ProjectPatch;
  apply(base: string, patch: ProjectPatch, options?: { branch?: string; tick?: number; metadata?: any }): Promise<ProjectNode>;
  merge(base: string, left: string, right: string, options?: { branch?: string; tick?: number; metadata?: any; resolve?: (conflict: any, context: any) => any }): Promise<{ merged: boolean; conflicts: any[]; node?: ProjectNode }>;
  history(reference: string): ProjectNode[];
  prune(): any;
  report(): any;
}
export class DeterministicStateRandom { constructor(seed?: number); uint32(): number; float(): number; snapshot(): number; restore(state: number): this; }
export class TraceRing {
  constructor(options?: { capacity?: number; enabled?: boolean; clock?: () => number });
  enabled: boolean;
  event(category: string, name: string, data?: any, timestamp?: number): this;
  span(category: string, name: string, data?: any): (result?: any) => void;
  snapshot(): { format: string; capacity: number; dropped: number; records: any[] };
  clear(): this;
}
export type TickFrame = { tick: number; timeMicros: number; dtMicros: number; dt: number; input: any; events: any[]; random: DeterministicStateRandom; context: any };
export class DeterministicTickRuntime {
  constructor(options?: { tickRate?: number; maximumSubsteps?: number; maximumFrameMicros?: number; seed?: number; trace?: TraceRing });
  tick: number;
  addSystem(id: string, update: ((frame: TickFrame) => void) | { fixedUpdate(dt: number, frame: TickFrame): void }, priority?: number): this;
  registerState(id: string, capture: () => any, restore: (state: any) => void): this;
  setInput(tick: number, input: any): this;
  scheduleEvent(tick: number, entityId: string | number, eventId: string | number, payload?: any): string;
  runTick(context?: any): TickFrame;
  runTicks(count: number, context?: any): TickFrame[];
  advance(deltaSeconds: number, context?: any): { tick: number; substeps: number; alpha: number; droppedMicros: number };
  checkpoint(): any;
  restore(checkpoint: any): this;
  stateFingerprint(): string;
  report(): any;
}
export interface GenerationBackend { write(path: string, bytes: Uint8Array): Promise<void>; read(path: string): Promise<Uint8Array>; remove(path: string): Promise<void>; list(prefix?: string): Promise<string[]>; }
export class MemoryGenerationBackend implements GenerationBackend { files: Map<string, Uint8Array>; failAfterWrites: number; writes: number; write(path: string, bytes: Uint8Array): Promise<void>; read(path: string): Promise<Uint8Array>; remove(path: string): Promise<void>; list(prefix?: string): Promise<string[]>; }
export class OPFSGenerationBackend implements GenerationBackend { constructor(root: FileSystemDirectoryHandle); static create(): Promise<OPFSGenerationBackend>; write(path: string, bytes: Uint8Array): Promise<void>; read(path: string): Promise<Uint8Array>; remove(path: string): Promise<void>; list(prefix?: string): Promise<string[]>; }
export class IndexedDBGenerationBackend implements GenerationBackend { constructor(database: IDBDatabase, storeName?: string); static open(name?: string, storeName?: string): Promise<IndexedDBGenerationBackend>; write(path: string, bytes: Uint8Array): Promise<void>; read(path: string): Promise<Uint8Array>; remove(path: string): Promise<void>; list(prefix?: string): Promise<string[]>; }
export class AtomicGenerationStore { constructor(backend: GenerationBackend, options?: { crypto?: Crypto; namespace?: string }); save(slot: string, value: any, options?: { metadata?: any }): Promise<{ generation: string; digest: string; bytes: number }>; load(slot: string): Promise<{ generation: string; metadata: any; value: any }>; recover(slot: string): Promise<{ generation: string; metadata: any; value: any }>; report(): any; }
export function stableStringify(value: any): string;
export function canonicalBytes(value: any): Uint8Array;
export function cloneCanonical<T>(value: T): T;
export function fnv1a64(bytes: Uint8Array): string;
