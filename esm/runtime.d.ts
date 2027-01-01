export class FrameContext {
  frame: number;
  simulationTick: number;
  time: number;
  simulationTime: number;
  delta: number;
  fixedDelta: number;
  alpha: number;
  cpuBudget: number;
  gpuBudget: number;
  cpuMs: number;
  gpuMs: number;
  quality: any;
  camera: any;
  visibility: any;
  input: any;
  networkTime: number;
  renderer: any;
  scene: any;
  world: EngineWorld | null;
  suspended: boolean;
  metadata: Record<string, any>;
  constructor(options?: Partial<FrameContext>);
  begin(time: number, delta: number): this;
  fixed(tick: number, time: number): this;
  copy(source: Partial<FrameContext>): this;
  snapshot(): Record<string, number | boolean>;
}

export class CapabilityProfile {
  name: string;
  score: number;
  confidence: number;
  renderer: "webgpu" | "webgl2" | string;
  memoryMb: number;
  workerCount: number;
  targetFps: number;
  resolutionScale: number;
  triangleBudget: number;
  drawCallBudget: number;
  shadowSystem: string;
  textureFormats: string[];
  compute: boolean;
  rayQuery: boolean;
  sharedMemory: boolean;
  webgpu: boolean;
  webgl2: boolean;
  xr: boolean;
  reasons: string[];
  limits: Record<string, number>;
  constructor(values?: Partial<CapabilityProfile>);
  static classify(values: any): CapabilityProfile;
  static detect(options?: any): Promise<CapabilityProfile>;
  toJSON(): Record<string, any>;
}

export interface FeatureDescriptor {
  version?: string;
  dependencies?: string[];
  optional?: string[];
  conflicts?: string[];
  capabilities?: string[];
  estimatedBytes?: number;
  lazy?: boolean;
  metadata?: Record<string, any>;
}

export class FeatureManifest {
  strict: boolean;
  stats: { registered: number; loaded: number; failed: number; bytes: number };
  constructor(options?: { strict?: boolean });
  register(name: string, descriptor?: FeatureDescriptor, loader?: (context: any, descriptor: FeatureDescriptor, manifest: FeatureManifest) => any | Promise<any>): this;
  has(name: string): boolean;
  resolve(names: string | string[]): string[];
  load(names: string | string[], context?: any): Promise<any[]>;
  loadOne(name: string, context?: any): Promise<any>;
  disable(name: string): this;
  enable(name: string): this;
  status(name: string): any;
  toJSON(): any;
}

export interface EngineSystem {
  init?(engine: Engine): void | Promise<void>;
  start?(engine: Engine): void | Promise<void>;
  fixedUpdate?(context: FrameContext, engine: Engine): void;
  update?(context: FrameContext, engine: Engine): void;
  render?(context: FrameContext, engine: Engine): void;
  suspend?(reason: string, engine: Engine): void;
  resume?(reason: string, engine: Engine): void;
  stop?(engine: Engine): void;
  dispose?(engine: Engine): void | Promise<void>;
}

export class EngineWorld {
  name: string;
  scene: any;
  camera: any;
  simulationRate: number;
  renderRate: number;
  enabled: boolean;
  visible: boolean;
  timeScale: number;
  metadata: Record<string, any>;
  systems: any[];
  frame: number;
  tick: number;
  constructor(name: string, options?: any);
  addSystem(system: any): this;
  removeSystem(system: any): this;
}

export class Engine {
  renderer: any;
  scene: any;
  camera: any;
  input: any;
  context: FrameContext;
  profile: CapabilityProfile | any;
  features: FeatureManifest;
  contract: any;
  gpuScene: any;
  materialTable: any;
  residency: any;
  frameGraph: any;
  spatial: any;
  worldPartition: any;
  origins: any;
  virtualGeometry: any;
  worlds: Map<string, EngineWorld>;
  activeworld: EngineWorld | null;
  running: boolean;
  initialized: boolean;
  suspended: boolean;
  stats: Record<string, number>;
  constructor(options?: any);
  init(): Promise<this>;
  registerSystem(name: string, system: EngineSystem, options?: { dependencies?: string[]; priority?: number; enabled?: boolean; critical?: boolean }): this;
  unregisterSystem(name: string): this;
  resolveSystems(): any[];
  addWorld(name: string, options?: any): EngineWorld;
  removeWorld(name: string): EngineWorld | null;
  setActiveWorld(name: string): this;
  start(): Promise<this>;
  stop(): this;
  step(time: number): FrameContext;
  suspend(reason?: string): this;
  resume(reason?: string): this;
  on(type: string, listener: (value: any) => void): this;
  off(type: string, listener: (value: any) => void): this;
  emit(type: string, value: any): this;
  report(): any;
  dispose(): Promise<this>;
}

export interface ComponentField {
  type?: "f32" | "f64" | "i8" | "u8" | "i16" | "u16" | "i32" | "u32";
  length?: number;
  default?: number;
}

export class ComponentSchema {
  name: string;
  version: number;
  fields: Record<string, ComponentField>;
  constructor(name: string, definition?: { version?: number; fields?: Record<string, string | ComponentField> });
}

export class ArchetypeTable {
  names: string[];
  signature: string;
  capacity: number;
  count: number;
  entities: Uint32Array;
  columns: Record<string, Record<string, ArrayBufferView>>;
  read(row: number, name: string, target?: any): any;
  write(row: number, name: string, values: any): this;
}

export class ArchetypeQuery {
  tables: ArchetypeTable[];
  refresh(): this;
  forEach(callback: (entity: number, columns: Record<string, Record<string, any>>, row: number, context?: any) => void, context?: any): number;
  count(): number;
  chunks(size?: number): Array<{ table: ArchetypeTable; start: number; end: number }>;
}

export class ArchetypeWorld {
  shared: boolean;
  stats: { created: number; destroyed: number; moved: number; resizes: number; entities: number; archetypes: number };
  constructor(options?: { shared?: boolean; initialCapacity?: number });
  defineComponent(name: string, definition: any): ComponentSchema;
  create(components?: Record<string, any>): number;
  valid(entity: number): boolean;
  destroy(entity: number): boolean;
  has(entity: number, component: string): boolean;
  get(entity: number, component: string, target?: any): any;
  set(entity: number, component: string, values: any): this;
  add(entity: number, component: string, values?: any): this;
  remove(entity: number, component: string): this;
  query(include: string | string[], exclude?: string[]): ArchetypeQuery;
  clear(): this;
  report(): any;
}

export class ArchetypeJobScheduler {
  concurrency: number;
  stats: { jobs: number; chunks: number; workerChunks: number; localChunks: number; failures: number };
  constructor(options?: { taskPool?: any; concurrency?: number });
  run(query: ArchetypeQuery, job: string | ((chunk: { table: ArchetypeTable; start: number; end: number }, payload?: any) => any), options?: { chunkSize?: number; payload?: any }): Promise<any[]>;
}

export class ApplicationLifecycle {
  engine: Engine | null;
  state: string;
  reason: string;
  bound: boolean;
  stats: Record<string, number>;
  constructor(engine?: Engine | null, options?: { autoSuspend?: boolean; autoResume?: boolean; handleNetwork?: boolean; handleDeviceLoss?: boolean });
  attach(): this;
  detach(): this;
  transition(state: string, reason?: string): this;
  monitorDevice(device: any): this;
  on(type: string, listener: (value: any) => void): this;
  off(type: string, listener: (value: any) => void): this;
  report(): any;
  dispose(): this;
}

export class FunctionIntelligenceProvider {
  id: string; kind: string; priority: number; capabilities: Set<string>; handlers: Record<string, Function>;
  constructor(id: string, handlers?: Record<string, Function>, options?: { kind?: "local" | "cloud" | string; priority?: number; capabilities?: string[] });
  available(context?: any): boolean | Promise<boolean>;
  invoke(capability: string, request: any, context?: any): any;
}
export class IntelligenceRuntime {
  providers: Map<string, FunctionIntelligenceProvider>; tools: Map<string, any>; preferLocal: boolean; timeout: number; maxToolRounds: number; stats: Record<string, number>;
  constructor(options?: { preferLocal?: boolean; timeout?: number; maxToolRounds?: number });
  registerProvider(id: string, provider: FunctionIntelligenceProvider | Record<string, Function>, options?: any): FunctionIntelligenceProvider;
  removeProvider(id: string): boolean;
  registerTool(name: string, definition: { description?: string; schema?: any }, handler: (argumentsValue: any, context: any) => any): this;
  removeTool(name: string): boolean;
  request(capability: string, request: any, options?: { provider?: string; fallback?: boolean; timeout?: number; signal?: AbortSignal; tools?: false | string[]; metadata?: any }): Promise<{ provider: string; capability: string; output: any; attempts: number }>;
  stream(capability: string, request: any, options?: any): Promise<{ provider: string; stream: AsyncIterable<any> }>;
  describe(): any;
  report(): any;
}

export interface SceneCommand {
  op: "create" | "remove" | "transform" | "set" | "reparent";
  id: string | number;
  type?: string;
  parent?: string | number;
  options?: any;
  transform?: { position?: any; quaternion?: any; scale?: any };
  position?: any;
  quaternion?: any;
  scale?: any;
  property?: string;
  value?: any;
  properties?: Record<string, any>;
}
export class SceneCommandRuntime {
  root: any; rootId: string; objects: Map<string, any>; factories: Map<string, Function>; allowedProperties: Set<string>; undoStack: any[]; redoStack: any[]; audit: any[]; stats: Record<string, number>;
  constructor(root: any, options?: { rootId?: string; allowedProperties?: string[]; maxHistory?: number; policy?: RuntimePermissionPolicy; principal?: string });
  registerFactory(type: string, factory: (options?: any, command?: SceneCommand) => any): this;
  removeFactory(type: string): boolean;
  register(id: string | number, object: any, parentId?: string | number): any;
  unregister(id: string | number, options?: { recursive?: boolean }): boolean;
  get(id: string | number): any | null;
  idOf(object: any): string | null;
  execute(commands: SceneCommand | SceneCommand[], options?: { history?: boolean; principal?: string; approval?: string; now?: number }): { commands: number };
  undo(): boolean;
  redo(): boolean;
  schema(): { operations: string[]; factories: string[]; allowedProperties: string[] };
  executeResponse(response: any, options?: { history?: boolean }): { commands: number };
  report(): any;
}

export interface PermissionDecision { allowed: boolean; principal: string; action: string; resource: string; reason: string; time: number; approvalRequired: boolean; }
export class RuntimePermissionPolicy {
  defaultEffect: "allow" | "deny"; roles: Map<string, any>; assignments: Map<string, Set<string>>; principals: Map<string, any>; audit: PermissionDecision[]; stats: Record<string, number>;
  constructor(options?: { defaultEffect?: "allow" | "deny"; maxAudit?: number });
  defineRole(name: string, definition?: { allow?: string | string[]; deny?: string | string[]; resources?: string | string[]; limits?: Array<{ action?: string; max: number; window?: number }> }): this;
  removeRole(name: string): boolean;
  assign(principal: string, roles: string | string[]): this;
  grant(principal: string, definition?: any): this;
  requireApproval(action: string, resource?: string): this;
  issueApproval(principal: string, action: string, resource?: string, options?: { now?: number; ttl?: number; uses?: number }): string;
  revokeApproval(token: string): boolean;
  decide(principal: string, action: string, resource?: string, context?: { now?: number; approval?: string; consume?: boolean }): PermissionDecision;
  authorize(principal: string, action: string, resource?: string, context?: { now?: number; approval?: string; consume?: boolean }): PermissionDecision;
  prune(now?: number): number;
  report(): any;
}

export class RuntimeTelemetry {
  counters: Map<string, number>; gauges: Map<string, number>; events: any[]; completedSpans: any[]; stats: Record<string, number>;
  constructor(options?: { maxEvents?: number; maxSpans?: number });
  increment(name: string, value?: number): number;
  gauge(name: string, value: number): number;
  observe(name: string, value: number): number;
  event(name: string, attributes?: Record<string, any>, time?: number): any;
  startSpan(name: string, options?: { time?: number; parent?: string; attributes?: Record<string, any> }): string;
  endSpan(id: string, options?: { time?: number; status?: string; attributes?: Record<string, any> }): any;
  percentile(name: string, percentile: number): number | null;
  histogram(name: string): any;
  snapshot(): any;
  merge(snapshot: any): this;
  chromeTrace(): any[];
  clear(): this;
  report(): any;
}
export class StateArchive {
  format: string; formatVersion: number; maxBytes: number; stats: Record<string, number>;
  constructor(options?: { format?: string; formatVersion?: number; maxBytes?: number });
  registerCodec(id: string, definition: { version?: number; encode(value: any, options?: any): any; decode(value: any, options?: any): any; migrations?: Record<number, (value: any, options?: any) => any> }): this;
  removeCodec(id: string): boolean;
  capture(sections: Record<string, any | { codec: string; value: any }>, options?: { created?: number; metadata?: any }): Uint8Array;
  inspect(bytes: Uint8Array | ArrayBuffer): any;
  restore(bytes: Uint8Array | ArrayBuffer, handlers?: Record<string, (value: any, inspection: any) => void>, options?: any): { metadata: any; created: number; checksum: string; sections: Record<string, any> };
  report(): any;
}
export interface BinaryStateSection { hash: number; bytes: Uint8Array; }
export interface BinaryStateSnapshot { format: "faoxom-binary-state-1"; id: string; tick: number; metadata: any; sections: Record<string, BinaryStateSection>; bytes: number; }
export interface BinaryStateDiff { format: "faoxom-binary-diff-1"; base: string; id: string; tick: number; metadata: any; changed: Record<string, BinaryStateSection>; removed: string[]; }
export { DeterministicStateSynchronizer } from "./DeterministicStateSynchronizer.js";
export class BinaryStateArchive {
  constructor(options?: { maximumBytes?: number; maximumSnapshots?: number });
  readonly stats: Record<string, number>;
  encode(value: any): Uint8Array;
  decode(bytes: Uint8Array): any;
  capture(sections: Record<string, any | (() => any)>, options?: { tick?: number; metadata?: any }): BinaryStateSnapshot;
  restore(snapshotOrId: BinaryStateSnapshot | string, handlers?: Record<string, (value: any, snapshot: BinaryStateSnapshot) => void>): { id: string; tick: number; metadata: any; sections: Record<string, any> };
  diff(base: BinaryStateSnapshot | string, next: BinaryStateSnapshot | string): BinaryStateDiff;
  apply(base: BinaryStateSnapshot | string, diff: BinaryStateDiff): BinaryStateSnapshot;
  report(): any;
}
export function binaryhash(bytes: Uint8Array): number;
export class MicroSceneCodec {
  constructor(options?: { maximumBytes?: number; prefix?: string });
  encode(state: any, metadata?: any): string;
  decode(hash: string): { state: any; metadata: any; hash: string };
  write(state: any, metadata?: any, locationTarget?: { hash: string }): string;
  read(hash?: string): { state: any; metadata: any; hash: string };
  report(): any;
}
export function microscenehash(bytes: Uint8Array): string;
export interface CollaborationTransport { send(packet: any): void; subscribe(listener: (packet: any) => void): (() => void); close?(): void; }
export class CollaborationTransportHub {
  constructor(collaboration: any, options?: { room?: string; maximumSeen?: number; enabled?: boolean });
  static broadcast(name: string): CollaborationTransport;
  static dataChannel(channel: any): CollaborationTransport;
  attach(transport: CollaborationTransport): this;
  detach(): this;
  send(type: string, payload: any): false | any;
  operation(type: string, id: string | number, path?: string, value?: any): any;
  operations(operations: any[]): number;
  updatePresence(presence?: { cursor?: any; frustum?: any; camera?: any; selection?: any; note?: any; updatedAt?: number }): any;
  sendSnapshot(): any;
  receive(packet: any): boolean;
  subscribe(listener: (packet: any) => void): () => void;
  prunePresence(maximumAge?: number, now?: number): number;
  report(): any;
  dispose(): this;
}
export interface SpatialContextOptions { maximumTokens?: number; precision?: number; localOnly?: boolean; focus?: string | number; camera?: any; sceneName?: string; includeUserData?: boolean; }
export interface SpatialContext { format: "faoxom-spatial-context-1"; localOnly: boolean; scene: string | null; nodes: any[]; omitted: number; text: string; hash: string; estimatedTokens: number; }
export class SpatialContextCompiler {
  constructor(options?: SpatialContextOptions);
  compile(scene: any, options?: SpatialContextOptions): SpatialContext;
  diff(previous: SpatialContext, next: SpatialContext): { format: "faoxom-spatial-context-diff-1"; from: string; to: string; added: any[]; removed: string[]; changed: any[] };
  report(): any;
}
export function spatialcontexthash(value: any): string;
export function toSpatialContext(scene: any, options?: SpatialContextOptions): SpatialContext;
export interface SpatialAccessibilityOptions { id?: string | number; label?: string; description?: string; role?: string; disabled?: boolean; hidden?: boolean; position?: any | ((object: any) => any); activate?: (object: any, node: any, tree: SpatialAccessibilityTree) => void; actions?: Record<string, Function>; group?: string; order?: number; }
export class SpatialAccessibilityTree {
  constructor(options?: { enabled?: boolean; wrap?: boolean; reducedMotion?: boolean; highContrast?: boolean; onFocus?: Function; onActivate?: Function });
  register(object: any, options?: SpatialAccessibilityOptions): string;
  update(id: string | number, options?: Partial<SpatialAccessibilityOptions>): boolean;
  remove(id: string | number): boolean;
  attach(container?: any): this;
  detach(): this;
  sync(): this;
  focus(id: string | number, moveDomFocus?: boolean): boolean;
  first(): string | null;
  move(direction: "left" | "right" | "up" | "down" | "forward" | "back"): string | null;
  activate(id?: string | number, action?: string): boolean;
  announce(message: string): this;
  preferences(): { reducedMotion: boolean; highContrast: boolean };
  snapshot(): any;
  report(): any;
  dispose(): this;
}
export interface WorkflowNode { id: string; handler: string; depends?: string[]; input?: any; condition?: boolean | ((state: any) => boolean | Promise<boolean>); retries?: number; timeout?: number; capability?: string; options?: any; }
export class WorkflowRuntime {
  handlers: Map<string, Function>; nodes: Map<string, WorkflowNode>; order: string[] | null; lastRun: any; stats: Record<string, number>;
  constructor(options?: { intelligence?: IntelligenceRuntime; telemetry?: RuntimeTelemetry });
  registerHandler(name: string, handler: (input: any, execution: any) => any): this;
  removeHandler(name: string): boolean;
  define(nodes: WorkflowNode[]): this;
  addNode(node: WorkflowNode): this;
  compile(): string[];
  execute(context?: any, options?: { checkpoint?: any; signal?: AbortSignal; continueOnError?: boolean; now?: number }): Promise<any>;
  describe(): any;
  report(): any;
}

export class TypedVectorView {
  readonly length: number;
  x: number;
  y: number;
  z: number;
  w: number;
  set(x: number, y?: number, z?: number, w?: number): this;
  copy(value: { x: number; y?: number; z?: number; w?: number }): this;
  toArray(target?: number[] | Float32Array, offset?: number): number[] | Float32Array;
}
export class TypedMatrixView {
  readonly elements: Float32Array;
  identity(): this;
  copy(value: { elements: ArrayLike<number> } | ArrayLike<number>): this;
}
export class TypedEntity {
  readonly id: number;
  readonly alive: boolean;
  readonly version: number;
  visible: boolean;
  readonly position: TypedVectorView;
  readonly quaternion: TypedVectorView;
  readonly scale: TypedVectorView;
  readonly boundingSphere: TypedVectorView;
  readonly matrixWorld: TypedMatrixView;
  readonly userData: Record<string, any>;
  markDirty(): this;
  destroy(): boolean;
}
export class TypedEntityStore {
  readonly capacity: number;
  readonly count: number;
  constructor(options?: { capacity?: number; shared?: boolean });
  create(options?: { id?: number; visible?: boolean; position?: any; quaternion?: any; scale?: any; boundingSphere?: any; matrixWorld?: any }): TypedEntity;
  valid(entity: TypedEntity): boolean;
  destroy(entity: TypedEntity): boolean;
  forEach(callback: (entity: TypedEntity, context?: any) => void, context?: any): number;
  arrays(): { ids: Uint32Array; generations: Uint32Array; versions: Uint32Array; flags: Uint32Array; positions: Float32Array; quaternions: Float32Array; scales: Float32Array; bounds: Float32Array; matrices: Float32Array };
  report(): any;
}
export class FrameArenaValue {
  readonly type: string;
  readonly offset: number;
  readonly length: number;
  valid(): boolean;
  view(): Float32Array | Float64Array | Int32Array | Uint32Array | Int16Array | Uint16Array | Int8Array | Uint8Array;
  copy(target?: ArrayBufferView): ArrayBufferView;
  get(index: number): number;
  set(index: number, value: number): this;
}
export class FrameArena {
  constructor(options?: { capacity?: number; shared?: boolean; strict?: boolean });
  beginFrame(frame?: number): this;
  createValue(): FrameArenaValue;
  reserve(target: FrameArenaValue, type: "f32" | "f64" | "i32" | "u32" | "i16" | "u16" | "i8" | "u8", length: number): FrameArenaValue;
  allocate(type: "f32" | "f64" | "i32" | "u32" | "i16" | "u16" | "i8" | "u8", length: number): FrameArenaValue;
  view(type: "f32" | "f64" | "i32" | "u32" | "i16" | "u16" | "i8" | "u8", length: number): ArrayBufferView;
  retain(value: FrameArenaValue, target?: ArrayBufferView): ArrayBufferView;
  remaining(type?: string): number;
  reset(): this;
  report(): any;
}

export class HeadlessDataAPI { types:Map<string,any>; collections:Map<string,Map<string,any>>; constructor(); registerType(name:string,schema?:any):this; create(type:string,name:string,properties?:any):any; get(type:string,name:string):any; set(type:string,name:string,property:string,value:any):any; remove(type:string,name:string):boolean; list(type:string):any[]; snapshot():any; restore(state:any):this; report():any; }
export class AutomationContext { constructor(values?:any); get(name:string):any; set(name:string,value:any):this; override<T>(values:any,callback:(context:AutomationContext)=>T):T; snapshot():any; restore(values:any):this; }
export class AutomationEventBus { on(type:string,listener:(event:any)=>void):()=>void; emit(type:string,payload:any):any; }
export class AutomationOperatorRegistry { constructor(data:HeadlessDataAPI,options?:any); register(id:string,specification:any):this; call(id:string,properties?:any,options?:any):Promise<any>; undo():boolean; reflect():any[]; report():any; }
export class AutomationDependencyGraph { nodes:Map<string,any>; add(id:string,dependencies:string[],evaluate:Function):this; order():string[]; invalidate(id:string):number; evaluate(id:string,context?:any):Promise<any>; report():any; }
export class HeadlessAutomationRuntime { data:HeadlessDataAPI; context:AutomationContext; events:AutomationEventBus; operators:AutomationOperatorRegistry; dependencies:AutomationDependencyGraph; constructor(options?:any); report():any; }
export class ParityCertificationMatrix { constructor(options?:{program?:string}); define(id:string,options?:any):this; pass(id:string,evidence:any):this; fail(id:string,diagnostics:any):this; exclude(id:string,reason:string):this; certify():any; toJSON():any; report():any; static fromJSON(data:any):ParityCertificationMatrix; }
export class DeterministicReplayHarness { constructor(options?:{repetitions?:number}); add(id:string,scenario:Function):this; run(context?:any):Promise<any>; report():any; }
export class SerializationMigrationRegistry { register(format:string,from:number,to:number,migrate:Function):this; migrate(format:string,value:any,targetVersion:number):any; report():any; }
export function certificationHash(value:any):string;
export function certificationStable(value:any):string;
export class RuntimeAssetRegistry { assets:Map<string,any>; constructor(options?:any); register(id:string,payload:any,options?:any):this; descriptor(id:string):any; dependencyOrder(ids?:string[]):string[]; scan():any; manifest():any; report():any; }
export class ShaderPermutationCooker { constructor(options?:{maximumPermutations?:number}); cook(id:string,source:string,defines?:Record<string,any[]>):any[]; manifest():any; report():any; }
export class CookedPackage { constructor(entries?:any[],options?:any); add(id:string,bytes:any,options?:any):this; read(id:string):Uint8Array; readRange(id:string,offset:number,length:number):Uint8Array; manifest():any; report():any; }
export class SceneCooker { registry:RuntimeAssetRegistry; shaderCooker:ShaderPermutationCooker; constructor(options?:any); processor(type:string,handler:Function):this; cook(ids?:string[],options?:any):Promise<CookedPackage>; report():any; }
export class PackageStreamer { constructor(source:CookedPackage,options?:any); load(id:string,options?:{signal?:AbortSignal}):Promise<Uint8Array>; evict():boolean; invalidate(id:string):boolean; report():any; }
export function cookHash(value:any):string;
export function cookStable(value:any):string;
export class CrossRuntimeMatrix { constructor(options?:any); runtime(id:string,options?:any):this; workload(id:string):this; record(workload:string,runtime:string,output:any,metrics?:any):this; certify(workload:string):any; report():any; }
export class LongRunFuzzCampaign { constructor(options?:any); random():number; run(iterations:number,fixture:Function,options?:any):Promise<any>; checkpoint():any; restore(data:any):this; report():any; }
export class ResourceLeakSentinel { constructor(options?:any); capture(provider:any):any; verify():any; report():any; }
export class CrashRecoveryJournal { entries:any[]; checkpoints:any[]; constructor(options?:{maximumEntries?:number}); append(type:string,payload:any):string; checkpoint(state:any):any; recover(apply:Function,checkpoint?:any):any; verify():any; toJSON():any; report():any; static fromJSON(data:any,options?:{repair?:boolean}):CrashRecoveryJournal; }
export class DeploymentContract { constructor(options?:any); target(id:string,options?:any):this; artifact(id:string,data:any,options?:any):this; validate():any; compatible(runtime?:any):any; manifest():any; report():any; }
export class AtomicReleasePlan { constructor(options?:any); stage(id:string,options:{dependencies?:string[];run:Function;rollback?:Function}):this; order():string[]; execute(context?:any,options?:any):Promise<any>; report():any; }
export function compareVersion(a:string,b:string):number;
export class HeadlessProfiler { constructor(options?:any); budget(name:string,milliseconds:number):this; begin(name:string,attributes?:any):number; end(id:number,status?:string,attributes?:any):any; measure<T>(name:string,callback:()=>T,attributes?:any):T; event(name:string,attributes?:any):this; increment(name:string,value?:number):this; gauge(name:string,value:number):this; summary():any; merge(report:any,options?:any):this; export():any; chromeTrace():any; report():any; }
export class UnsupportedDifferenceRegistry { constructor(options?:any); register(id:string,options:any):this; resolve(id:string,version:string,evidence:any):this; reopen(id:string,behavior?:string,impact?:string):this; blockers():any[]; toJSON():any; report():any; static fromJSON(data:any,options?:{repair?:boolean}):UnsupportedDifferenceRegistry; }
export * from "./project-state-kernel.js";
export * from "./state-memory-kernel.js";
export class OptInAttestationValidator { constructor(options?:any); payload(statement:any):Uint8Array; validate(statement:any,context?:any):Promise<any>; report():any }
export class CapabilityManifestPolicy { constructor(options?:any); validate(manifest:any):any; restrict(manifest:any,implementations?:any):Readonly<any>; report():any }

export class PhysicalCameraProfile { constructor(options?:any); effectiveFocalLength(focusDistance?:number):number; fieldOfView(focusDistance?:number):number; horizontalFieldOfView():number; exposureValue():number; scanlineTime(frameTime:number,scanline:number):number; circleOfConfusion(distance:number):number; apply(camera:any):any; toJSON():any; static fromJSON(value:any):PhysicalCameraProfile }
export class CameraSafetyRig { constructor(options?:any); update(desired:any,delta:number,context?:any):any; lateLatch(pose:any):any; report():any }
export class DeterministicSequencer { readonly sampleRate:number; readonly frameRate:number; readonly tracks:Map<string,any>; readonly markers:any[]; constructor(options?:any); tick(seconds:number):number; track(id:string,options?:any):this; key(id:string,time:number,value:any,options?:any):this; marker(time:number,type:string,payload?:any):this; evaluate(time:number,options?:any):any; snapshot():any; restore(value:any):this; report():any }
export class MediaRenderQueue { constructor(options?:any); add(id:string,options?:any):any; schedule(job:any):any; run(job:any,adapters?:any):Promise<any>; report():any }

export class GLTFRoundTripAuditor { constructor(options?:any); inventory(document?:any):any; audit(source:any,result:any,options?:any):any; report():any }
export class USDCompositionStage { constructor(options?:any); layer(id:string,spec?:any):this; select(set:string,value:string):this; compose(options?:any):Promise<any>; snapshot():any; restore(value:any):this; report():any }
export class ProgressiveAssetRepository { constructor(options?:any); register(id:string,descriptor?:any):this; read(id:string,options?:any):Promise<Uint8Array>; applyPatch(patch:any,options?:any):Promise<number>; pinConfig(config?:any):any; snapshot():any; restore(value:any):this; report():any }

export class PlatformDeploymentMatrix { constructor(options?:any); target(id:string,options?:any):this; validate(id:string):any; record(id:string,result?:any):any; report():any }
export class PerceptualImageComparator { constructor(options?:any); compare(actual:ArrayLike<number>,expected:ArrayLike<number>,options?:any):any; report():any }
export class StateHashWatchdog { constructor(options?:any); record(runtime:string,tick:number,state:any):any; assert(tick:number):any; report():any }
export class FaultInjectionHarness { constructor(options?:any); register(id:string,options?:any):this; run(id:string,context?:any):Promise<any>; report():any }
export class NumericQuarantine { constructor(options?:any); scan(value:any,path?:string):any; report():any }
export class BoundedRuntimeTuner { constructor(options?:any); candidate(id:string,configuration?:any):this; sample(id:string,metrics?:any):this; tune(profile?:any,options?:any):any; report():any }

export class NonEuclideanCoordinateProfile { constructor(options?:any); portal(id:string,options?:any):this; traverse(point:ArrayLike<number>,id:string,options?:any):any; logarithmic(value:number):number; linear(value:number):number; slice4D(points:number[][],w?:number,tolerance?:number):number[][]; report():any }
export class RetardedObservationProfile { constructor(options?:any); observe(options?:any):any; report():any }
export class GameplaySuperposition { readonly states:Map<string,any>; constructor(options?:any); add(id:string,value:any,weight?:number):this; normalize():this; expectation(project?:Function):number; collapse(sample?:number):any; snapshot():any; restore(value:any):this; report():any }
export class EcologicalRuleFusion { constructor(options?:any); population(id:string,value:number,options?:any):this; rule(id:string,evaluate:Function):this; step(delta?:number,context?:any):any; state():any; report():any }

export class PluginSDK { constructor(options?:any); define(id:string,definition?:any):this; install(id:string,host?:any):Promise<any>; uninstall(id:string):Promise<boolean>; manifest():any; report():any }
export class SchemaSDK { constructor(options?:any); define(name:string,version:number,fields?:any):this; migrate(name:string,from:number,to:number,apply:Function):this; validate(name:string,version:number,value:any):any; upgrade(name:string,value:any,from:number,to:number):any; report():any }
export class AuthoringSDK { constructor(options?:any); register(kind:"shader"|"material"|"node",id:string,definition?:any):this; create(kind:string,id:string,parameters?:any):any; catalog():any[]; report():any }
export class WorkflowRecipeCatalog { constructor(options?:any); register(id:string,options?:any):this; run(id:string,context?:any):Promise<any>; manifest():any; report():any }
export class ReleaseGovernance { constructor(options?:any); record(id:string,status:string,evidence?:string[]):this; reproducibility(metadata?:any):this; certify():any; report():any }
