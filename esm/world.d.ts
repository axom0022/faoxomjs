export interface WeatherState { coverage: number; humidity: number; precipitation: number; storm: number; windSpeed: number; temperature: number; lightningRate: number; windX?: number; windZ?: number; precipitationType?: "none" | "rain" | "snow"; }
export class WeatherSystem {
  seed: number; time: number; state: WeatherState; target: WeatherState; stats: Record<string, number>;
  constructor(options?: { seed?: number; time?: number; transitionSeconds?: number; windDirection?: number; preset?: string; state?: Partial<WeatherState> });
  setPreset(name: "clear" | "cloudy" | "rain" | "storm" | "snow", transitionSeconds?: number): this;
  setTarget(values?: Partial<WeatherState>): this;
  setWind(direction: number, speed?: number): this;
  addZone(options?: { x?: number; z?: number; radius?: number; falloff?: number; state?: Partial<WeatherState> }): number;
  updateZone(id: number, patch?: any): boolean;
  removeZone(id: number): boolean;
  update(deltaSeconds: number): this;
  sample(position?: { x?: number; z?: number }): WeatherState;
  consumeEvents(): Array<{ type: "lightning"; time: number; x: number; z: number; intensity: number }>;
  uniformData(position?: { x?: number; z?: number }): Float32Array;
  report(): any;
}
export const WEATHER_PRESETS: Record<string, WeatherState>;

export interface SpatialBounds {
  min: { x: number; y: number; z: number } | [number, number, number];
  max: { x: number; y: number; z: number } | [number, number, number];
}

export interface TypedSpatialHandle { readonly index: number; readonly generation: number; readonly id: number; }
export class TypedSpatialBVH {
  constructor(options?: { capacity?: number; leafSize?: number });
  readonly stats: Record<string, number>;
  insert(bounds: SpatialBounds | any, payload?: any, options?: { id?: number }): TypedSpatialHandle;
  update(handle: TypedSpatialHandle, bounds: SpatialBounds | any): this;
  remove(handle: TypedSpatialHandle): boolean;
  valid(handle: TypedSpatialHandle): boolean;
  build(): this;
  queryAABB(bounds: SpatialBounds | any, options?: { payloads?: boolean; handles?: boolean }, target?: any[]): any[];
  querySphere(center: any, radius: number, options?: { payloads?: boolean; handles?: boolean }, target?: any[]): any[];
  queryRay(origin: any, direction: any, distance?: number, options?: { payloads?: boolean; first?: boolean }, target?: any[]): any[];
  queryFrustum(planes: any, options?: { payloads?: boolean }, target?: any[]): any[];
  arrays(): any;
  report(): any;
}

export class UnifiedSpatialDatabase {
  cellSizes: number[];
  stats: Record<string, number>;
  constructor(options?: { cellSizes?: number[] });
  insert(id: string | number, bounds: SpatialBounds | any, options?: any): this;
  update(id: string | number, bounds: SpatialBounds | any, options?: any): this;
  remove(id: string | number): boolean;
  queryAABB(bounds: SpatialBounds | any, options?: any, target?: any[]): any[];
  querySphere(center: any, radius: number, options?: any, target?: any[]): any[];
  queryRay(origin: any, direction: any, distance?: number, options?: any, target?: any[]): Array<{ id: string | number; distance: number; record?: any }>;
  get(id: string | number): any;
  clear(): this;
  report(): any;
}

export class PredictiveStreamer {
  horizons: number[];
  points: any[];
  constructor(options?: any);
  predict(position: any, velocity?: any, direction?: any, intents?: any[]): any[];
}

export class WorldCell {
  id: string | number;
  bounds: SpatialBounds;
  center: { x: number; y: number; z: number };
  importance: number;
  layers: Map<string, any>;
  metadata: Record<string, any>;
  constructor(specification: any);
}

export class WorldPartition {
  spatial: UnifiedSpatialDatabase;
  predictor: PredictiveStreamer;
  cells: Map<string | number, WorldCell>;
  frame: number;
  stats: Record<string, number>;
  constructor(options?: any);
  register(specification: any): WorldCell;
  unregister(id: string | number): boolean;
  update(position: any, velocity?: any, direction?: any, intents?: any[]): this;
  flush(): Promise<this>;
  cell(id: string | number): WorldCell | null;
  report(): any;
}

export class OriginNode {
  name: string;
  parent: OriginNode | null;
  origin: Float64Array;
  version: number;
  constructor(name: string, parent?: OriginNode | null, origin?: any);
  set(origin: any): this;
}

export class OriginHierarchy {
  nodes: Map<string, OriginNode>;
  stats: Record<string, number>;
  constructor(options?: any);
  define(name: string, parent?: string, origin?: any): OriginNode;
  remove(name: string): boolean;
  node(name: string | OriginNode): OriginNode;
  globalOrigin(name: string | OriginNode, target?: Float64Array): Float64Array;
  toGlobal(name: string | OriginNode, position: any, target?: Float64Array): Float64Array;
  fromGlobal(name: string | OriginNode, position: any, target?: Float64Array): Float64Array;
  convert(from: string | OriginNode, to: string | OriginNode, position: any, target?: Float64Array): Float64Array;
  rebase(name: string | OriginNode, origin: any, objects?: any[]): Float64Array;
  onRebase(listener: (event: any) => void): this;
  offRebase(listener: (event: any) => void): this;
  serialize(): any[];
  restore(records: any[]): this;
  report(): any;
}

export class GeometryPageCodec {
  static encode(geometry: any): { buffer: ArrayBuffer; vertexCount: number; indexCount: number; byteLength: number; flags: number; bounds: number[] };
  static decode(input: ArrayBuffer | ArrayBufferView | { buffer: ArrayBuffer }): { attributes: { position: Float32Array; normal: Float32Array | null; uv: Float32Array | null }; index: Uint16Array | Uint32Array; vertexCount: number; indexCount: number; bounds: number[]; byteLength: number };
}

export class RuntimeGeometryCache {
  maxBytes: number;
  bytes: number;
  stats: Record<string, number>;
  constructor(options?: { maxBytes?: number });
  hash(value: any): string;
  get(key: string): any;
  set(key: string, value: any, bytes?: number): any;
  getOrCreate(key: string, generator: (key: string) => any | Promise<any>): Promise<any>;
  enforce(): this;
  clear(): this;
  report(): any;
}

export class VirtualGeometryAsset {
  id: string;
  levels: any[];
  nodes: any[];
  roots: number[];
  pages: Map<string, any>;
  built: boolean;
  stats: Record<string, number>;
  constructor(id: string, options?: { maxVertices?: number; maxTriangles?: number });
  addLevel(geometry: any, error: number, options?: { material?: number; pageId?: string }): this;
  build(): this;
  page(id: string): any;
  report(): any;
}

export class GeometryPageResidency {
  manager: any;
  cache: RuntimeGeometryCache;
  pages: Map<string, any>;
  stats: Record<string, number>;
  constructor(options?: any);
  registerAsset(asset: VirtualGeometryAsset): this;
  resident(id: string): boolean;
  request(id: string, context?: any): Promise<any>;
  touch(id: string, values?: any): boolean;
  update(): this;
  report(): any;
}

export class VirtualGeometrySelector {
  pixelError: number;
  maxClusters: number;
  maxTriangles: number;
  selected: any[];
  requests: string[];
  stats: Record<string, number>;
  constructor(options?: any);
  select(asset: VirtualGeometryAsset, options?: any): { selected: any[]; requests: string[]; stats: Record<string, number> };
  requestPages(residency: GeometryPageResidency, context?: any): Promise<any[]>;
}

export class VertexPullingStore {
  vertexCapacity: number;
  indexCapacity: number;
  vertexCount: number;
  indexCount: number;
  pages: Map<string, any>;
  stats: Record<string, number>;
  constructor(device?: any, options?: any);
  addPage(id: string, decoded: any): any;
  removePage(id: string): boolean;
  compact(decodedPages: Map<string, any>): any[];
  upload(): number;
  shaderLayout(): any;
  report(): any;
  dispose(): this;
}

export class IndirectCommandStream {
  maxCommands: number;
  count: number;
  stats: Record<string, number>;
  constructor(options?: { maxCommands?: number });
  build(nodes: any[], pageRecords: Map<string, any>, triangleBudget?: number, drawBudget?: number): { commands: Uint32Array; metadata: Uint32Array; count: number; stats: Record<string, number> };
}

export class VirtualGeometryRuntime {
  residency: GeometryPageResidency;
  store: VertexPullingStore;
  commandStream: IndirectCommandStream;
  assets: Map<string, VirtualGeometryAsset>;
  instances: any[];
  stats: Record<string, number>;
  constructor(device?: any, options?: any);
  addAsset(asset: VirtualGeometryAsset): this;
  addInstance(asset: string | VirtualGeometryAsset, options?: any): any;
  prepare(assetId: string): Promise<this>;
  syncPages(): this;
  update(camera: any, options?: any): any;
  report(): any;
  dispose(): this;
}

export class NavmeshCrowd {
  navmesh: any; capacity: number; fixedStep: number; stats: Record<string, number>;
  constructor(navmesh: { findPath(start: any, target: any): any[] }, options?: { capacity?: number; fixedStep?: number; maxSubsteps?: number });
  addAgent(options?: { position?: any; maxSpeed?: number; acceleration?: number; radius?: number }): string;
  removeAgent(handle: string): boolean;
  setTarget(handle: string, target: any): boolean;
  clearTarget(handle: string): this;
  update(deltaSeconds: number): number;
  getAgent(handle: string, target?: any): { handle: string; position: any; velocity: any; hasTarget: boolean; waypoint: number };
  forEach(callback: (agent: any, handle: string) => void): void;
  snapshot(): any;
  report(): any;
}
export class SpatialPortal {
  id: string | number; center: any; normal: any; up: any; right: any; width: number; height: number; enabled: boolean; zone: any; target: string | number | null; metadata: any;
  constructor(id: string | number, options?: any);
  coordinates(point: any): any;
  contains(point: any, margin?: number): boolean;
  toJSON(): any;
}
export class PortalSystem {
  portals: Map<string | number, SpatialPortal>; maxRecursion: number; epsilon: number; stats: Record<string, number>;
  constructor(options?: { maxRecursion?: number; epsilon?: number });
  addPortal(id: string | number, options?: any): SpatialPortal;
  removePortal(id: string | number): boolean;
  getPortal(id: string | number): SpatialPortal | null;
  link(a: string | number, b: string | number, bidirectional?: boolean): this;
  unlink(id: string | number, bidirectional?: boolean): boolean;
  transformPoint(id: string | number, point: any, output?: any): any;
  transformDirection(id: string | number, direction: any, output?: any): any;
  crossing(id: string | number, previous: any, current: any, margin?: number): any;
  traverse(id: string | number, previous: any, current: any, velocity?: any): any;
  findTraversal(previous: any, current: any, velocity?: any): any;
  visibleZones(startZone: any, depth?: number): Set<any>;
  recursiveViews(startPortal: string | number, position: any, direction: any, depth?: number): any[];
  serialize(): any;
  restore(data: any): this;
  report(): any;
}

export interface CRDTOperation { id: string; actor: string; sequence: number; time: number; type: string; path: string; value?: any; delta?: number; tags?: string[]; }
export class CRDTDocument {
  actor: string; sequence: number; lamport: number; stats: Record<string, number>;
  constructor(options: { actor: string | number });
  set(path: string | number | Array<string | number>, value: any): CRDTOperation;
  delete(path: string | number | Array<string | number>): CRDTOperation;
  increment(path: string | number | Array<string | number>, delta?: number): CRDTOperation;
  add(path: string | number | Array<string | number>, value: any): CRDTOperation;
  remove(path: string | number | Array<string | number>, value: any): CRDTOperation;
  apply(operation: CRDTOperation): boolean;
  applyAll(operations: CRDTOperation[]): number;
  merge(other: CRDTDocument | CRDTOperation[] | { operations: CRDTOperation[] }): number;
  get(path: any, fallback?: any): any;
  has(path: any): boolean;
  getCounter(path: any): number;
  getSet(path: any): any[];
  entry(path: any): any;
  version(): Record<string, number>;
  delta(version?: Record<string, number> | Map<string, number>): CRDTOperation[];
  snapshot(): any;
  restore(snapshot: any): this;
  onOperation(listener: (operation: CRDTOperation, document: CRDTDocument) => void): () => boolean;
  report(): any;
}
export class CRDTPresence {
  actor: string; ttl: number; sequence: number; stats: Record<string, number>;
  constructor(options?: { actor?: string | number; ttl?: number });
  update(value: any, now?: number): any;
  receive(packet: any, now?: number): boolean;
  prune(now?: number): number;
  list(now?: number): any[];
  report(): any;
}
export class SceneCRDTBridge {
  document: CRDTDocument; prefix: string; stats: Record<string, number>;
  constructor(document: CRDTDocument, options?: { prefix?: string });
  bind(id: string | number, object: any): this;
  unbind(id: string | number): boolean;
  writeTransform(id: string | number): CRDTOperation;
  apply(id: string | number): boolean;
  applyAll(): number;
  report(): any;
}

export class DeterministicRandom { constructor(seed?: number); nextUint(): number; next(): number; range(min: number, max: number): number; integer(min: number, max: number): number; fork(label: string): DeterministicRandom; snapshot(): number; restore(state: number): DeterministicRandom; }
export class PlanetToPebbleCoordinates {
  constructor(options?: { cellSize?: number; origin?: { x: number; y: number; z: number } });
  encode(position: any): { cell: number[]; local: number[] }; decode(coordinate: { cell: number[]; local: number[] }, target?: any): any; normalize(coordinate: any): any; difference(a: any, b: any, target?: any): any; rebase(origin: any): PlanetToPebbleCoordinates; split(position: any): { high: any; low: any }; report(): any;
}
export class DeterministicWorldSimulation {
  tickRate: number; fixedDelta: number; tick: number; random: DeterministicRandom;
  constructor(options?: { tickRate?: number; maxSubsteps?: number; seed?: number }); addSystem(id: string, system: any, order?: number): DeterministicWorldSimulation; removeSystem(id: string): DeterministicWorldSimulation; queueInput(tick: number, input: any): DeterministicWorldSimulation; step(): any; update(delta: number): number; snapshot(): any; restore(state: any): DeterministicWorldSimulation; checksum(): number; report(): any;
}
export class TimeTravelDebugger { constructor(simulation: DeterministicWorldSimulation, options?: { capacity?: number; interval?: number }); capture(metadata?: any): TimeTravelDebugger; recordInput(tick: number, input: any): TimeTravelDebugger; rewind(tick: number): number; replayTo(tick: number): TimeTravelDebugger; branch(tick: number): TimeTravelDebugger; report(): any; }
export class ProceduralWorldDirector { constructor(options?: { seed?: number; budget?: number }); addRule(rule: any): ProceduralWorldDirector; update(delta: number, context?: any): ProceduralWorldDirector; snapshot(): any; restore(state: any): ProceduralWorldDirector; report(): any; }
export class HierarchicalCrowdSystem { constructor(options?: { fullDistance?: number; reducedDistance?: number; capacity?: number }); addAgent(id: string, agent?: any): HierarchicalCrowdSystem; removeAgent(id: string): HierarchicalCrowdSystem; setPopulation(cell: string, count: number, metadata?: any): HierarchicalCrowdSystem; update(delta: number, observer?: any): HierarchicalCrowdSystem; totalPopulation(): number; report(): any; }
export class DestructionGraph { constructor(options?: { gravity?: number }); addNode(id: string, options?: any): DestructionGraph; addBond(id: string, a: string, b: string, options?: any): DestructionGraph; applyDamage(id: string, amount: number): DestructionGraph; breakConnected(nodeId: string): void; propagate(): DestructionGraph; snapshot(): any; restore(state: any): DestructionGraph; report(): any; }
export class UnifiedFieldSimulation { constructor(options?: { cellSize?: number; chunkSize?: number }); addChannel(name: string, components?: number, options?: { diffusion?: number; dissipation?: number }): UnifiedFieldSimulation; set(name: string, x: number, y: number, z: number, value: number | number[]): UnifiedFieldSimulation; sample(name: string, x: number, y: number, z: number, target?: number[]): number[]; step(delta: number,options?:{velocity?:string;advect?:string[]}): UnifiedFieldSimulation; advect(name:string,velocityName:string,delta:number):UnifiedFieldSimulation; buoyancy(densityName:string,temperatureName:string,velocityName:string,delta:number,options?:any):UnifiedFieldSimulation; snapshot(): any; restore(state:any):UnifiedFieldSimulation; report(): any; }
export class LivingEcosystemSimulator { constructor(options?: { seed?: number }); addSpecies(id: string, options?: any): LivingEcosystemSimulator; setPopulation(cell: string, species: string, count: number): LivingEcosystemSimulator; step(context?: any): LivingEcosystemSimulator; population(species: string): number; snapshot(): any; restore(state: any): LivingEcosystemSimulator; report(): any; }
export class UniversalVehicleFramework { constructor(options?: any); addModule(id: string, module: { force(state: any, context: any): any }): UniversalVehicleFramework; setControls(controls?: any): UniversalVehicleFramework; step(context?: any): UniversalVehicleFramework; snapshot(): any; restore(state: any): UniversalVehicleFramework; report(): any; static propulsion(options?: any): any; static buoyancy(options?: any): any; static aerodynamics(options?: any): any; }

export class ReplicationSchema { constructor(name: string, fields?: Record<string, any>); field(name: string, options?: any): ReplicationSchema; encode(source: any, baseline?: any): any; decode(packet: any, target?: any): any; report(): any; }
export class NetworkAwareSceneGraph { constructor(options?: { defaultRadius?: number }); register(id: string, object: any, options?: any): NetworkAwareSceneGraph; unregister(id: string): boolean; setAuthority(id: string, authority: string, owner?: string | null): NetworkAwareSceneGraph; markDirty(id: string): NetworkAwareSceneGraph; relevant(observer: any, options?: { bandwidthBudget?: number; tags?: string[] }): any[]; report(): any; }
export class ZeroConfigMultiplayer { constructor(options?: { peerId?: string; role?: "client" | "server"; tickRate?: number; graph?: NetworkAwareSceneGraph; transport?: any }); schema(name: string, fields: any): ReplicationSchema; register(id: string, object: any, options?: any): ZeroConfigMultiplayer; connect(transport: any): ZeroConfigMultiplayer; disconnect(): ZeroConfigMultiplayer; addPeer(id: string, options?: any): ZeroConfigMultiplayer; update(now?: number): boolean; receive(packet: any, peerId?: string | null): boolean; interpolate(id: string, time: number, target?: any): any; report(): any; dispose(): ZeroConfigMultiplayer; }
export class RollbackPhysicsCoordinator { constructor(options?: { maxRollback?: number }); addIsland(id: string, simulation: any, options?: any): any; assign(entity: string, island: string): RollbackPhysicsCoordinator; input(id: string, tick: number, value: any, confirmed?: boolean): RollbackPhysicsCoordinator; stepTo(tick: number): RollbackPhysicsCoordinator; hashes(tick: number): Record<string, number | undefined>; report(): any; dispose(): RollbackPhysicsCoordinator; }
export class EdgeDistributedWorldCells { constructor(options?: { maxMigrations?: number }); addWorker(id: string, options?: any): EdgeDistributedWorldCells; setWorkerOnline(id: string, online: boolean): EdgeDistributedWorldCells; addCell(id: string, options?: any): any; beginMigration(cellId: string, targetId?: string | null, transfer?: (state: any, migration: any) => any | Promise<any>): Promise<any>; rebalance(): Promise<any[]>; report(): any; }
export class ReplayAsURL { static encode(data: Uint8Array | any, options?: { maxBytes?: number; base?: string; key?: string }): string; static decode(url: string, options?: { key?: string; binary?: boolean }): any; }
export class CollaborativeRuntimeEditor { constructor(options?: { actor?: string; document?: CRDTDocument; presence?: CRDTPresence; presenceTTL?: number; permissions?: (actor: string, type: string, payload: any, context: any) => boolean }); register(type: string, handler: any): CollaborativeRuntimeEditor; begin(label?: string): CollaborativeRuntimeEditor; execute(type: string, payload: any, context?: any): any; commit(): any; rollback(context?: any): boolean; undo(context?: any): boolean; applyRemote(operations: any[], context?: any): number; updatePresence(value: any, now?: number): any; report(): any; }

export class EngineFlightRecorder { constructor(options?: { durationMs?: number; maxBytes?: number }); enabled: boolean; frame(frame?: any): EngineFlightRecorder; event(type: string, data?: any, time?: number): EngineFlightRecorder; resource(id: string, metadata: any): EngineFlightRecorder; prune(now?: number): EngineFlightRecorder; capture(metadata?: any): any; clear(): EngineFlightRecorder; report(): any; }
export class CrossBackendShaderLanguage { constructor(options?: { name?: string }); uniform(name: string, type?: "f32" | "vec2" | "vec3" | "vec4"): CrossBackendShaderLanguage; input(name: string, type?: "f32" | "vec2" | "vec3" | "vec4"): CrossBackendShaderLanguage; output(name: string, type?: "f32" | "vec2" | "vec3" | "vec4", expression?: any): CrossBackendShaderLanguage; literal(value: number | number[], type?: string): any; ref(name: string): any; binary(operator: "+" | "-" | "*" | "/", left: any, right: any, type?: string): any; call(name: string, args: any[], type?: string): any; set(name: string, expression: any): CrossBackendShaderLanguage; compile(backend?: "wgsl" | "glsl" | "cpu"): string | ((scope: any) => any); report(): any; }
export class UniversalStreamingAssetContainer { static pack(entries: Array<{ id: string; type?: string; data: any; metadata?: any }>, options?: { metadata?: any }): Uint8Array; constructor(input: ArrayBuffer | Uint8Array, options?: { maxBytes?: number }); get(id: string, options?: { verify?: boolean; text?: boolean; json?: boolean }): any; range(id: string, start?: number, end?: number): Uint8Array | null; list(): any[]; report(): any; }
export class PredictiveStreamingPlanner { constructor(options?: { horizons?: number[] }); register(id: string, options?: any): PredictiveStreamingPlanner; predict(context?: any): any[]; update(context?: any): string[]; report(): any; }
export class InstantGameBoot { constructor(options?: { maxConcurrent?: number }); state: string; add(id: string, task: (context: any, task: any) => any | Promise<any>, options?: { critical?: boolean; dependencies?: string[]; priority?: number }): InstantGameBoot; start(context?: any): Promise<InstantGameBoot>; value(id: string): any; report(): any; }
export class RuntimeModSandbox { constructor(options?: { capabilities?: Record<string, (...args: any[]) => any>; maxCalls?: number; maxEvents?: number }); load(manifest: any, module: any, options?: any): Promise<any>; unload(id: string): Promise<boolean>; report(): any; }
export class OneClickReproductionPackage { constructor(options?: { recorder?: EngineFlightRecorder; redact?: (key: string, value: any) => any; maxBytes?: number }); create(options?: any): Uint8Array; inspect(data: ArrayBuffer | Uint8Array): { manifest: any; flight: any; entries: any[]; container: UniversalStreamingAssetContainer }; }

export class TokenBucket { constructor(options?: { capacity?: number; refillPerSecond?: number; now?: number }); take(cost?: number, now?: number): boolean; snapshot(): any; }
export class WebSocketMultiplayerTransport { constructor(urlOrSocket: string | any, options?: { maxPacketBytes?: number; protocols?: string | string[]; WebSocketClass?: any }); send(packet: any, peer?: any): boolean; flush(): WebSocketMultiplayerTransport; subscribe(listener: (packet: any, peer: any) => void): () => boolean; close(code?: number, reason?: string): WebSocketMultiplayerTransport; report(): any; dispose(): WebSocketMultiplayerTransport; }
export class SecurePacketChannel { constructor(transport: any, options?: { session?: string; sender?: string; signer?: (canonical: string, packet: any) => string | Promise<string>; verifier?: (canonical: string, signature: any, packet: any, peer: any) => boolean | Promise<boolean>; maxPacketBytes?: number; maxClockSkew?: number; replayWindow?: number; rateLimit?: any }); validate(type: string, validator: (payload: any, packet: any, peer: any) => boolean): SecurePacketChannel; send(type: string, payload: any, peer?: any, time?: number): Promise<any>; receive(input: any, peer?: any, now?: number): Promise<boolean>; subscribe(listener: (payload: any, packet: any, peer: any) => void): () => boolean; report(): any; dispose(): SecurePacketChannel; }
export class SecureMultiplayerTransportAdapter { constructor(channel: SecurePacketChannel, options?: { type?: string }); send(packet: any, peer?: any): boolean; subscribe(listener: (packet: any, peer: any) => void): () => boolean; report(): any; dispose(): SecureMultiplayerTransportAdapter; }
export class MultiplayerAuthorityPolicy { constructor(options?: { defaultValidator?: (peer: any, action: any) => boolean }); addPeer(id: string, options?: { roles?: string[]; rateLimit?: any }): MultiplayerAuthorityPolicy; removePeer(id: string): boolean; claim(peerId: string, entityId: string): boolean; release(peerId: string, entityId: string): boolean; authorize(peerId: string, action?: { entity?: string; role?: string; cost?: number }, now?: number): boolean; report(): any; }
export function createHMACPacketAuth(secret: string | Uint8Array | ArrayBuffer, options?: { crypto?: Crypto }): Promise<{ signer(canonical: string): Promise<string>; verifier(canonical: string, signature: any): Promise<boolean> }>;
export function timingSafeEqual(a: string, b: string): boolean;

export class IsolatedModInstance { constructor(endpoint: any, manifest: any, options?: { capabilities?: Record<string, (...args: any[]) => any>; maxMessages?: number; maxPacketBytes?: number; timeout?: number }); readonly id: string; readonly state: string; activate(): Promise<any>; call(method: string, args?: any[]): Promise<any>; receive(input: any): Promise<boolean>; onEvent(listener: (type: string, payload: any, instance: IsolatedModInstance) => void): () => boolean; report(): any; dispose(): Promise<void>; terminate(reason?: string): void; }
export class WorkerModSandbox { constructor(options?: { WorkerClass?: any; workerOptions?: any; capabilities?: Record<string, (...args: any[]) => any>; maxMods?: number; maxMessages?: number; maxPacketBytes?: number; timeout?: number }); load(manifest: any, url: string | URL, options?: any): Promise<{ instance: IsolatedModInstance; result: any }>; get(id: string): IsolatedModInstance | null; unload(id: string): Promise<boolean>; report(): any; dispose(): Promise<void>; }
export class SandboxedIframeModSandbox { constructor(options?: { document?: Document; capabilities?: Record<string, (...args: any[]) => any>; timeout?: number; maxMessages?: number; maxPacketBytes?: number }); load(manifest: any, url: string | URL, options?: any): Promise<{ instance: IsolatedModInstance; result: any; iframe: HTMLIFrameElement }>; unload(id: string): Promise<boolean>; report(): any; dispose(): Promise<void>; }

export class UncertainValue<T = any> { constructor(mean: T, variance?: T | number, metadata?: any); mean: T; variance: T | number; metadata: any; fuse(other: UncertainValue<T> | T): UncertainValue<T>; confidence(sigma?: number): { minimum: T; maximum: T }; toJSON(): any; }
export class RealityTransaction { readonly actor: string; command(type: string, payload?: any): RealityTransaction; create(id: string, state?: any, options?: any): RealityTransaction; remove(id: string): RealityTransaction; set(id: string, path: string | string[], value: any): RealityTransaction; delete(id: string, path: string | string[]): RealityTransaction; event(type: string, data?: any, parents?: string[]): RealityTransaction; level(id: string, level: number, context?: any): RealityTransaction; commit(): any; rollback(): false; }
export class RealityKernel { constructor(options?: { id?: string; seed?: number; tick?: number }); readonly entities: Map<string, any>; readonly events: any[]; transaction(actor?: string, options?: any): RealityTransaction; create(id: string, state?: any, options?: any): any; entity(id: string): any; registerConstraint(name: string, evaluate: (entities: Map<string, any>, context: any) => true | string | void, options?: any): RealityKernel; registerConservation(name: string, measure: (entities: Map<string, any>, kernel: RealityKernel) => number, options?: { tolerance?: number; allow?: (delta: number, transaction: RealityTransaction, entities: Map<string, any>, kernel: RealityKernel) => boolean }): RealityKernel; registerRepresentation(level: number, adapter?: any): RealityKernel; observer(id: string, options?: any): RealityKernel; view(id: string, context?: any): any; observe(entityId: string, path: string | string[], evidence: UncertainValue | any): UncertainValue; advance(steps?: number): RealityKernel; stateHash(): string; snapshot(): any; restore(snapshot: any): RealityKernel; checkpoint(name?: string): any; fork(id?: string): RealityKernel; merge(branch: RealityKernel, options?: any): RealityKernel; counterfactual(variants: any[], simulate: (branch: RealityKernel, variant: any, index: number) => any, score?: (branch: RealityKernel, output: any, variant: any, index: number) => number | Promise<number>): Promise<any[]>; compress(checkpoint?: string | null): any; report(): any; }
export function realityHash(value: any): string;

export class ProofCarryingAsset { readonly record: any; verify(options: { graph: ContentAddressedAssetGraph; verifySignature?: (proofHash: string, signature: any, record: any) => boolean | Promise<boolean> }): Promise<{ valid: boolean; violations: string[]; contentHash: string; proofHash: string }>; data(): Uint8Array; manifest(): any; }
export class ContentAddressedAssetGraph { constructor(options?: { crypto?: Crypto; maxBytes?: number }); readonly assets: Map<string, ProofCarryingAsset>; readonly names: Map<string, string>; readonly transforms: Map<string, any>; readonly claims: Map<string, Function>; readonly stats: any; bytes: number; maxBytes: number; digest(value: any): Promise<string>; registerTransform(name: string, definition: { version?: string | number; run: (inputs: Uint8Array[], context: any) => any; validate?: (data: Uint8Array, context: any) => boolean | Promise<boolean>; maxOutputBytes?: number; contentType?: string }): this; registerClaim(name: string, verify: (asset: ProofCarryingAsset, claim: any, options: any) => boolean | Promise<boolean>): this; source(name: string, value: any, options?: any): Promise<ProofCarryingAsset>; resolve(reference: string | ProofCarryingAsset): ProofCarryingAsset; build(name: string, transform: string, dependencies: Array<string | ProofCarryingAsset>, options?: any): Promise<ProofCarryingAsset>; verify(reference: string | ProofCarryingAsset, options?: any): Promise<any>; provenance(reference: string | ProofCarryingAsset): { root: string; nodes: any[] }; evict(reference: string | ProofCarryingAsset): boolean; manifest(): any; report(): any; }

export class GeometryCRDT {
  constructor(options?: { actor?: string; clock?: number }); actor: string; clock: number; vertices: Map<string, any>; faces: Map<string, any>; operations: Map<string, any>; stats: any;
  setVertex(id: string, position: ArrayLike<number>, attributes?: any): any; deleteVertex(id: string, options?: { cascade?: boolean }): any[];
  setFace(id: string, vertices: string[], material?: any, attributes?: any): any; deleteFace(id: string): any;
  splitEdge(a: string, b: string, newId: string, position?: number[]): any[]; extrudeFace(faceId: string, distance: number, newPrefix?: string): any[];
  vertex(id: string): any; face(id: string): any; liveVertices(): any[]; liveFaces(): any[];
  apply(operation: any, local?: boolean): boolean; merge(other: GeometryCRDT | any[]): this; validate(): { valid: boolean; errors: string[]; vertices: number; faces: number };
  compact(watermark: { counter: number; actor: string }): this; snapshot(): any; restore(snapshot: any): this; report(): any;
}

export class MaterialPointMethod3D {
  constructor(options?: { cellSize?: number; gravity?: number[]; young?: number; poisson?: number; bounds?: [number[], number[]]; boundary?: number });
  cellSize: number; inverseCellSize: number; gravity: number[]; young: number; poisson: number; mu: number; lambda: number; bounds: [number[], number[]]; particles: any[]; grid: Map<string, any>; stats: any;
  addParticle(options?: { position?: number[]; velocity?: number[]; mass?: number; volume?: number; deformation?: number[]; affine?: number[]; material?: number }): any;
  step(dt: number, substeps?: number): this; substep(dt: number): void; totalMomentum(): number[]; packParticles(): Float32Array; report(): any;
}

export class SemanticSceneGraph {
  types: Map<string, any>; nodes: Map<string, any>; edges: Map<string, any>; version: number; stats: any;
  defineType(name: string, schema?: any): this; schema(type: string): any; create(id: string, type: string, properties?: any): any; set(id: string, name: string, value: any): any; position(id: string, value: number[]): any; relate(from: string, predicate: string, to: string, properties?: any): any; remove(id: string): boolean; query(options?: { type?: string; where?: any; near?: { position: number[]; radius: number } }): any[]; snapshot(): any; restore(snapshot: any): this;
}
export class ConstrainedSceneCompiler { constructor(graph: SemanticSceneGraph, options?: { maximumCommands?: number }); graph: SemanticSceneGraph; stats: any; compile(text: string, options?: { atomic?: boolean }): { ok: boolean; outputs: any[]; diagnostics: Array<{ line: number; source: string; message: string }>; version: number; hash: string }; }

export class FLIPFluidSimulation2D {
  constructor(options?: { width?: number; height?: number; cellSize?: number; density?: number; gravity?: number[]; flipRatio?: number; pressureIterations?: number });
  width: number; height: number; cellSize: number; density: number; gravity: number[]; flipRatio: number; pressureIterations: number; particles: any[]; u: Float64Array; v: Float64Array; pressure: Float64Array; divergence: Float64Array; fluid: Uint8Array; solid: Uint8Array; stats: any;
  setSolid(x: number, y: number, value?: boolean): this; addParticle(position: number[], velocity?: number[]): any; particlesToGrid(): void; enforceBoundaries(): void; project(dt: number): void; divergenceNorm(): number; gridToParticles(dt: number): void; step(dt: number, substeps?: number): this; report(): any;
}

export class AutonomousCertification {
  constructor(options?: { name?: string }); name: string; checks: Map<string, any>; runs: any[]; stats: any;
  register(name: string, check: (context: any) => any, options?: { category?: string; severity?: "error" | "warning"; evidence?: string }): this;
  run(context?: any, options?: { checks?: string[] }): Promise<any>; verify(report: any): { valid: boolean; passed: boolean; softwareOnly: boolean }; capture(value: any, metadata?: any): any; compareCaptures(a: any, b: any): any;
  fuzz(options: { seed?: number; iterations?: number; generate: Function; execute: Function; invariant: Function; shrink?: Function }): Promise<any>; bisect<T>(versions: T[], isBad: (version: T) => boolean | Promise<boolean>): Promise<{ firstBad: T; index: number; previous: T | null } | null>; auditScene(scene: any): any; report(): any;
}

export class AgentSensor { constructor(name: string, options: { sample: Function; interval?: number; range?: number }); name: string; interval: number; range: number; sense(agent: HierarchicalAgent, world: any, time: number): any; }
export class HierarchicalAgent {
  constructor(id: string, options?: { state?: any; maximumDepth?: number }); id: string; state: any; beliefs: Map<string, any>; sensors: AgentSensor[]; actions: Map<string, any>; methods: Map<string, any>; plan: any[]; goal: any; status: string; stats: any;
  addSensor(sensor: AgentSensor | string, options?: any): this; addAction(name: string, definition: { preconditions?: any; effects?: any; cost?: number | Function; run: Function }): this; addMethod(task: string, definition: { condition?: any; subtasks: any[] | Function; cost?: number }): this; observe(world: any, time: number): this; makePlan(goal: string | any): any; tick(world: any, time: number, dt: number): Promise<string>; snapshot(): any;
}
export class HierarchicalAgentRuntime { constructor(options?: { fixedDelta?: number; maximumActions?: number }); agents: Map<string, HierarchicalAgent>; time: number; stats: any; add(agent: HierarchicalAgent): this; tick(world: any, dt?: number): Promise<this>; report(): any; }

export class PredictiveStateChannel {
  constructor(options: { simulate: (state: any, input: any, tick: number) => any; initialState?: any; tick?: number; maximumHistory?: number; genesisProof?: string }); state: any; tick: number; inputs: any[]; snapshots: Map<number, any>; proofs: Map<number, string>; headProof: string; remote: any[]; stats: any;
  input(command: any): any; authoritative(update: { tick: number; state: any; stateHash?: string; proof?: string }): any; packet(baseTick?: number, targetTick?: number): any; receive(packet: any, baseState?: any): any; sampleRemote(tick: number): any; report(): any;
}

export class ReducedFEMModel { constructor(restPositions: number[][], modes: ArrayLike<number>[]); q: Float64Array; velocity: Float64Array; projectForces(forces: ArrayLike<number>): Float64Array; step(forces: ArrayLike<number>, dt: number, damping?: number): Float64Array; positions(): Float64Array; }
export class TetrahedralFEMFracture {
  constructor(options?: { young?: number; poisson?: number; damping?: number; fractureThreshold?: number; gravity?: number[] }); nodes: any[]; tets: any[]; constraints: Set<number>; fractures: any[]; stats: any;
  addNode(position: number[], mass?: number): number; constrain(index: number, value?: boolean): this; addTetrahedron(indices: number[]): number; forces(): void; step(dt: number, substeps?: number): this; totalEnergy(): { kinetic: number; elastic: number; total: number }; report(): any;
}

export class WebGPUMaterialPointMethod {
  constructor(deviceOrRenderer: any, model: MaterialPointMethod3D, options?: { particleCapacity?: number; gridCapacity?: number; maxProbe?: number; fixedScale?: number }); device: any; model: MaterialPointMethod3D; particleCapacity: number; gridCapacity: number; maxProbe: number; fixedScale: number; buffers: any; stats: any;
  upload(): this; encode(encoder: any, dt: number, substeps?: number): this; bindings(): { particles: any; grid: any; particleCount: number; particleStride: number; gridStride: number }; report(): any; dispose(): this;
}
export const webgpuMPMWGSL: string;

export class WebGPUGeometryCRDTAdapter {
  constructor(deviceOrRenderer: any, graph: GeometryCRDT, options?: { fixedScale?: number }); graph: GeometryCRDT; vertexCount: number; indexCount: number; triangleCount: number; buffers: any; stats: any;
  rebuild(): this; update(): this; encodeNormals(encoder: any): this; bindings(): { positions: any; normals: any; indices: any; materials: any; indirect: any; vertexCount: number; indexCount: number; positionStride: number; normalStride: number; indexFormat: string }; report(): any; dispose(): this;
}
export const geometryCRDTNormalsWGSL: string;

export class WebGPUFLIPFluidSimulation2D {
  constructor(deviceOrRenderer: any, model: FLIPFluidSimulation2D, options?: { capacity?: number; fixedScale?: number }); device: any; model: FLIPFluidSimulation2D; capacity: number; buffers: any; stats: any;
  upload(): this; encode(encoder: any, dt: number, substeps?: number): this; bindings(): { particles: any; u: any; v: any; pressure: any; fluid: any; particleCount: number; particleStride: number }; report(): any; dispose(): this;
}
export const webgpuFLIPWGSL: string;

export class WebGPUTetrahedralFEM {
  constructor(deviceOrRenderer: any, model: TetrahedralFEMFracture, options?: { nodeCapacity?: number; tetCapacity?: number; fractureCapacity?: number; fixedScale?: number }); device: any; model: TetrahedralFEMFracture; nodeCapacity: number; tetCapacity: number; fractureCapacity: number; buffers: any; stats: any;
  upload(): this; encode(encoder: any, dt: number, substeps?: number): this; bindings(): { nodes: any; tetrahedra: any; forces: any; fractures: any; nodeCount: number; tetrahedronCount: number; nodeStride: number; tetrahedronStride: number }; report(): any; dispose(): this;
}
export const webgpuFEMWGSL: string;

export class WebGPUMultiphysicsCoupler {
  constructor(deviceOrRenderer: any, options?: { radius?: number; strength?: number; fluidPlane?: number; fixedScale?: number; maxNodes?: number }); radius: number; strength: number; fluidPlane: number; maxNodes: number; buffers: any; stats: any;
  encode(encoder: any, systems: { mpm?: WebGPUMaterialPointMethod; flip?: WebGPUFLIPFluidSimulation2D; fem: WebGPUTetrahedralFEM }): this; bindings(): { impulses: any; capacity: number; stride: number }; report(): any; dispose(): this;
}
export const multiphysicsCouplingWGSL: string;

export class RealitySubsystemAdapterSet {
  constructor(options?: { defaults?: boolean; levels?: Record<string, number>; render?: any; physics?: any; network?: any; simulation?: any }); adapters: Map<string, any>; levels: Record<string, number>; stats: any;
  register(name: string, adapter: any): this; install(kernel: RealityKernel, levels?: Record<string, number>): this; project(entity: any, subsystem: string): any; synchronize(kernel: RealityKernel, subsystem: string, sink: Function, context?: any): any[]; validate(payload: any, truth: any, context?: any): boolean; report(): any;
}
export function installRealitySubsystemAdapters(kernel: RealityKernel, options?: any): RealitySubsystemAdapterSet;
export function createRealityRenderAdapter(options?: any): any;
export function createRealityPhysicsAdapter(options?: any): any;
export function createRealityNetworkAdapter(options?: any): any;
export function createRealitySimulationAdapter(options?: any): any;

export class SemanticLanguageProposalAdapter {
  constructor(compiler: ConstrainedSceneCompiler, provider: Function, options?: { maximumCommands?: number; maximumInputLength?: number; allowedCommands?: string[] }); compiler: ConstrainedSceneCompiler; provider: Function; stats: any;
  propose(text: string, context?: any, options?: { dryRun?: boolean }): Promise<any>; report(): any;
}
export class BoundedAgentPolicyAdapter {
  constructor(provider: Function, options?: { timeout?: number; maximumCandidates?: number; minimumConfidence?: number }); provider: Function; timeout: number; maximumCandidates: number; minimumConfidence: number; stats: any;
  select(agent: HierarchicalAgent, candidates: any[], context?: any): Promise<any>; chooseGoal(agent: HierarchicalAgent, candidates: any[], context?: any): Promise<{ selected: any; plan: any }>; report(): any;
}
export class RPCSchema { constructor(fields?:Record<string,any>); validate(input:any):any; describe():any; }
export class HeadlessRPCPeer { constructor(options?:any); connect(transport:any):this; register(name:string,options:{schema?:RPCSchema|Record<string,any>;execute:Function;authorize?:Function}):this; call(method:string,params?:any,options?:{timeout?:number}):Promise<any>; receive(packet:any,context?:any):Promise<boolean>; describe():any[]; report():any; dispose():this; }
export class GameplayRuntime { constructor(options?:any); createEntity(id:string,components?:any):string; component(id:string,name:string,value?:any):any; addSystem(id:string,system:any,priority?:number):this; queueAction(tick:number,action:any):this; emit(type:string,payload?:any):this; step():any; snapshot():any; restore(state:any):this; report():any }
export class AbilityQuestSystem { constructor(options?:any); defineAbility(id:string,definition?:any):this; activate(id:string,context?:any):any; defineQuest(id:string,definition?:any):this; signal(id:string,signal:string,context?:any):boolean; step(context?:any):void; snapshot():any; restore(state:any):this; report():any }
export class SymbolicCrowdStoryDirector { constructor(options?:any); fact(name:string,value?:any):any; addRule(id:string,rule?:any):this; addAgent(id:string,descriptor?:any):this; evaluate(context?:any):any[]; updateCrowd(observer:number[],options?:any):any; beat(type:string,payload?:any):any; snapshot():any; restore(state:any):this; report():any }
export class LocalizationCatalog { constructor(options?:any); add(locale:string,messages:any):this; format(id:string,variables?:any,locale?:string):string; report():any }
export class SpatialUIModel { constructor(options?:any); register(id:string,descriptor?:any):this; focus(id:string):boolean; move(direction:number[]):string|null; activate():boolean; accessibleTree(localize?:(value:string)=>string):any; report():any }
