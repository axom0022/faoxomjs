import { Vector2, Vector3, Quaternion, Euler, Matrix4, Box3, Sphere, Ray, Color } from "./math.js";
import { BufferGeometry } from "./geometry.js";
import { Material } from "./materials.js";
import type { AdvancedLightingPipeline } from "./compute.js";

export class BufferAttribute<TArray extends ArrayLike<number> = ArrayLike<number>> {
  array: TArray;
  itemSize: number;
  count: number;
  normalized: boolean;
  needsUpdate: boolean;
  version: number;
  constructor(array: TArray, itemSize: number, normalized?: boolean);
  setUsage(value: number): this;
  setX(index: number, value: number): this;
  setY(index: number, value: number): this;
  setZ(index: number, value: number): this;
  setW(index: number, value: number): this;
  setXY(index: number, x: number, y: number): this;
  setXYZ(index: number, x: number, y: number, z: number): this;
}

export class Float32BufferAtt extends BufferAttribute<Float32Array> {
  constructor(array: ArrayLike<number> | Float32Array, itemSize: number, normalized?: boolean);
}

export class InstancedBufferAtt extends BufferAttribute<Float32Array> {
  isInstancedBufferAtt: boolean;
  constructor(array: Float32Array, itemSize: number, normalized?: boolean);
}

export class InstancedBufferAttribute<TArray extends ArrayLike<number> = ArrayLike<number>> extends BufferAttribute<TArray> {
  readonly isInstancedBufferAttribute: true;
  readonly isInstancedBufferAtt: true;
  meshPerAttribute: number;
  constructor(array: TArray, itemSize: number, normalized?: boolean, meshPerAttribute?: number);
  clone(): InstancedBufferAttribute<TArray>;
}

export class InterleavedBuffer<TArray extends ArrayBufferView = Float32Array> {
  array: TArray;
  stride: number;
  count: number;
  usage: number;
  needsUpdate: boolean;
  version: number;
  updateRanges: Array<{ start: number; count: number }>;
  readonly isInterleavedBuffer: true;
  constructor(array: TArray, stride: number);
  setUsage(usage: number): this;
  set(values: ArrayLike<number>, offset?: number): this;
  addUpdateRange(start: number, count: number): this;
  clearUpdateRanges(): this;
  copy(source: InterleavedBuffer<TArray>): this;
  clone(): InterleavedBuffer<TArray>;
  onUpload(callback: () => void): this;
}

export class InstancedInterleavedBuffer<TArray extends ArrayBufferView = Float32Array> extends InterleavedBuffer<TArray> {
  meshPerAttribute: number;
  readonly isInstancedInterleavedBuffer: true;
  constructor(array: TArray, stride: number, meshPerAttribute?: number);
}

export class InterleavedBufferAttribute<TArray extends ArrayBufferView = Float32Array> {
  data: InterleavedBuffer<TArray>;
  itemSize: number;
  offset: number;
  normalized: boolean;
  readonly isInterleavedBufferAttribute: true;
  readonly array: TArray;
  readonly count: number;
  needsUpdate: boolean;
  readonly version: number;
  constructor(data: InterleavedBuffer<TArray>, itemSize: number, offset: number, normalized?: boolean);
  getX(index: number): number;
  getY(index: number): number;
  getZ(index: number): number;
  getW(index: number): number;
  setX(index: number, x: number): this;
  setY(index: number, y: number): this;
  setZ(index: number, z: number): this;
  setW(index: number, w: number): this;
  setXY(index: number, x: number, y: number): this;
  setXYZ(index: number, x: number, y: number, z: number): this;
  setXYZW(index: number, x: number, y: number, z: number, w: number): this;
  clone(data?: InterleavedBuffer<TArray>): InterleavedBufferAttribute<TArray>;
}

export class EventDispatcher {
  addEventListener(type: string, listener: (event: any) => void): void;
  hasEventListener(type: string, listener: (event: any) => void): boolean;
  removeEventListener(type: string, listener: (event: any) => void): void;
  dispatchEvent(event: { type: string; [key: string]: any }): void;
}

export class Object3D extends EventDispatcher {
  id: number;
  uuid: string;
  name: string;
  type: string;
  parent: Object3D | null;
  children: Object3D[];
  up: Vector3;
  position: Vector3;
  rotation: Euler;
  quaternion: Quaternion;
  scale: Vector3;
  matrix: Matrix4;
  matrixWorld: Matrix4;
  matrixAutoUpdate: boolean;
  matrixWorldNeedsUpdate: boolean;
  visible: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  frustumCulled: boolean;
  renderOrder: number;
  userData: { [key: string]: any };
  isObject3D: boolean;

  constructor();
  applyMatrix4(matrix: Matrix4): this;
  applyQuaternion(q: Quaternion): this;
  setRotationFromAxisAngle(axis: Vector3, angle: number): void;
  setRotationFromEuler(euler: Euler): void;
  setRotationFromMatrix(m: Matrix4): void;
  setRotationFromQuaternion(q: Quaternion): void;
  rotateOnAxis(axis: Vector3, angle: number): this;
  rotateOnWorldAxis(axis: Vector3, angle: number): this;
  rotateX(angle: number): this;
  rotateY(angle: number): this;
  rotateZ(angle: number): this;
  translateOnAxis(axis: Vector3, distance: number): this;
  translateX(distance: number): this;
  translateY(distance: number): this;
  translateZ(distance: number): this;
  localToWorld(vector: Vector3): Vector3;
  worldToLocal(vector: Vector3): Vector3;
  lookAt(vector: Vector3 | number, y?: number, z?: number): void;
  add(...object: Object3D[]): this;
  remove(...object: Object3D[]): this;
  removeFromParent(): this;
  clear(): this;
  getObjectById(id: number): Object3D | undefined;
  getObjectByName(name: string): Object3D | undefined;
  getWorldPosition(target: Vector3): Vector3;
  getWorldQuaternion(target: Quaternion): Quaternion;
  getWorldScale(target: Vector3): Vector3;
  getWorldDirection(target: Vector3): Vector3;
  raycast(raycaster: Raycaster, intersects: any[]): void;
  traverse(callback: (object: Object3D) => void): void;
  traverseVisible(callback: (object: Object3D) => void): void;
  traverseAncestors(callback: (object: Object3D) => void): void;
  updateMatrix(): void;
  updateMatrixWorld(force?: boolean): void;
  updateWorldMatrix(updateParents: boolean, updateChildren: boolean): void;
  clone(recursive?: boolean): this;
  copy(source: this, recursive?: boolean): this;
}

export class Scene extends Object3D {
  override type: string;
  background: Color | null;
  environment: any;
  fog: any;
  isScene: boolean;
  constructor();
}

export class Camera extends Object3D {
  override type: string;
  matrixWorldInverse: Matrix4;
  projectionMatrix: Matrix4;
  projectionMatrixInverse: Matrix4;
  isCamera: boolean;
  constructor();
  getWorldDirection(target: Vector3): Vector3;
  updateMatrixWorld(force?: boolean): void;
  updateWorldMatrix(updateParents: boolean, updateChildren: boolean): void;
}

export class PerspectiveCamera extends Camera {
  override type: string;
  fov: number;
  zoom: number;
  near: number;
  far: number;
  focus: number;
  aspect: number;
  view: any;
  filmGauge: number;
  filmOffset: number;
  isPerspectiveCamera: boolean;
  constructor(fov?: number, aspect?: number, near?: number, far?: number);
  setFocalLength(focalLength: number): void;
  getFocalLength(): number;
  getEffectiveFOV(): number;
  getFilmWidth(): number;
  getFilmHeight(): number;
  updateProjectionMatrix(): void;
  setViewOffset(fullWidth: number, fullHeight: number, x: number, y: number, width: number, height: number): void;
  clearViewOffset(): void;
}

export interface GeodeticPosition { latitude: number; longitude: number; height: number; }
export const WGS84_A: number;
export const WGS84_F: number;
export const WGS84_E2: number;
export function geodeticToECEF(latitude: number, longitude: number, height?: number, target?: Float64Array): Float64Array;
export function ecefToGeodetic(x: number, y: number, z: number, target?: Partial<GeodeticPosition>): GeodeticPosition;
export class GeospatialCamera extends PerspectiveCamera {
  override type: "GeospatialCamera";
  readonly isGeospatialCamera: true;
  ellipsoid: "WGS84";
  origin: GeodeticPosition;
  originECEF: Float64Array;
  ecef: Float64Array;
  geodetic: GeodeticPosition;
  constructor(options?: { fov?: number; aspect?: number; near?: number; far?: number; latitude?: number; longitude?: number; height?: number; originLatitude?: number; originLongitude?: number; originHeight?: number });
  setOrigin(latitude: number, longitude: number, height?: number, preservePosition?: boolean): this;
  setGeodeticPosition(latitude: number, longitude: number, height?: number): this;
  setECEFPosition(x: number, y: number, z: number): this;
  updateLocalPosition(): this;
  localToECEF(position: Vector3, target?: Float64Array): Float64Array;
  getGeodeticPosition(target?: Partial<GeodeticPosition>): GeodeticPosition;
  getECEFPosition(target?: Float64Array): Float64Array;
  rebaseToCamera(): this;
}

export interface GeospatialTile { x: number; y: number; zoom: number; key: string; }
export function normalizeTile(x: number, y: number, zoom: number): GeospatialTile;
export class MemoryTileCache<T = any> { maxEntries: number; entries: Map<string, T>; constructor(maxEntries?: number); get(key: string): Promise<T | undefined>; set(key: string, value: T): Promise<void>; delete(key: string): Promise<boolean>; clear(): Promise<void>; }
export class GeospatialProviderAdapter<T = any> {
  id: string; type: "imagery" | "terrain"; attribution: string; minZoom: number; maxZoom: number; tileSize: number; cache: any; stats: { requests: number; cacheHits: number; deduplicated: number; failures: number };
  constructor(options: { id?: string; type?: "imagery" | "terrain"; attribution?: string; minZoom?: number; maxZoom?: number; tileSize?: number; maxCacheEntries?: number; cache?: any | false; fetchTile: (tile: GeospatialTile, options: any) => T | Promise<T>; decodeTile?: (value: any, tile: GeospatialTile, options: any) => T | Promise<T> });
  tileKey(x: number, y: number, zoom: number): string;
  requestTile(x: number, y: number, zoom: number, options?: { signal?: AbortSignal; refresh?: boolean; cache?: boolean; [key: string]: any }): Promise<T>;
  invalidateTile(x: number, y: number, zoom: number): Promise<this>;
  clearCache(): Promise<this>;
  getAttribution(): string;
}
export class GeospatialProviderCollection { providers: Map<string, GeospatialProviderAdapter>; register(provider: GeospatialProviderAdapter): this; unregister(id: string): boolean; get(id: string): GeospatialProviderAdapter | null; providersByType(type: "imagery" | "terrain"): GeospatialProviderAdapter[]; attributions(): string[]; request(id: string, x: number, y: number, zoom: number, options?: any): Promise<any>; }

export interface MultiScreenDisplay { id: string | number; lowerLeft: Vector3; lowerRight: Vector3; upperLeft: Vector3; viewport: { x: number; y: number; width: number; height: number }; camera: PerspectiveCamera; enabled: boolean; metadata: any; bezel: { left: number; right: number; bottom: number; top: number }; projection: any; }
export class MultiScreenFrustum {
  near: number; far: number; eye: Vector3; displays: Map<string | number, MultiScreenDisplay>; stats: Record<string, number>;
  constructor(options?: { near?: number; far?: number; eye?: Vector3 | ArrayLike<number> | { x: number; y: number; z: number } });
  addDisplay(id: string | number, specification?: any): MultiScreenDisplay;
  removeDisplay(id: string | number): boolean;
  getDisplay(id: string | number): MultiScreenDisplay | null;
  setDisplayEnabled(id: string | number, enabled?: boolean): this;
  setEnabledDisplays(ids: Iterable<string | number>): this;
  setEye(eye: any): this;
  configureWall(options?: { rows?: number; columns?: number; width?: number; height?: number; gap?: number; gapX?: number; gapY?: number; origin?: any; right?: any; up?: any; prefix?: string; bezel?: any; viewportWidth?: number; viewportHeight?: number; pixelWidth?: number; pixelHeight?: number; viewportGapX?: number; viewportGapY?: number; viewportX?: number; viewportY?: number }): this;
  calculate(record: MultiScreenDisplay, eye?: Vector3): any;
  update(eye?: any): MultiScreenDisplay[];
  render(renderer: any, scene: any, eye?: any, options?: { renderView?: (renderer: any, scene: any, camera: PerspectiveCamera, display: MultiScreenDisplay) => void }): MultiScreenDisplay[];
  getViews(): MultiScreenDisplay[];
  calibration(): any;
  restore(calibration: any): this;
  report(): any;
}

export class OrthographicCamera extends Camera {
  override type: string;
  zoom: number;
  near: number;
  far: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  view: any;
  isOrthographicCamera: boolean;
  constructor(left?: number, right?: number, top?: number, bottom?: number, near?: number, far?: number);
  updateProjectionMatrix(): void;
  setViewOffset(fullWidth: number, fullHeight: number, x: number, y: number, width: number, height: number): void;
  clearViewOffset(): void;
}

export class Group extends Object3D {
  override type: string;
  isGroup: boolean;
  constructor();
}

export class Mesh<TGeometry extends BufferGeometry = BufferGeometry, TMaterial extends Material | Material[] = Material> extends Object3D {
  override type: string;
  geometry: TGeometry;
  material: TMaterial;
  morphTargetInfluences?: number[];
  morphTargetDictionary?: { [key: string]: number };
  isMesh: boolean;
  constructor(geometry?: TGeometry, material?: TMaterial);
  raycast(raycaster: Raycaster, intersects: any[]): void;
}

export class ParticleFlowMap {
  readonly isParticleFlowMap: true;
  width: number; height: number; channels: number; data: ArrayLike<number>;
  boundsMin: Vector2; boundsMax: Vector2; strength: number; encoding: string; wrap: string; axis: "xz" | "xy"; verticalChannel: number;
  constructor(options?: { width?: number; height?: number; channels?: number; data?: ArrayLike<number>; texture?: any; boundsMin?: Vector2 | { x: number; y: number }; boundsMax?: Vector2 | { x: number; y: number }; strength?: number; encoding?: "signed" | "unorm"; wrap?: "clamp" | "repeat"; axis?: "xz" | "xy"; verticalChannel?: number });
  sample(position: Vector3, target?: Vector3): Vector3;
  apply(particle: { position: Vector3; velocity: Vector3 }, delta: number, options?: { target?: Vector3; mode?: "acceleration" | "velocity" | "blend"; influence?: number }): any;
}

export class ParticleSystem extends Mesh {
  maxParticles: number; particles: any[]; gravity: Vector3; drag: number; flowMap: ParticleFlowMap | null; flowMode: string; flowInfluence: number;
  constructor(options?: any);
  spawn(options?: any): any;
  update(delta: number, camera?: Camera): this;
  rebuild(): this;
}

export class InstancedMesh<TGeometry extends BufferGeometry = BufferGeometry, TMaterial extends Material | Material[] = Material> extends Mesh<TGeometry, TMaterial> {
  override type: string;
  count: number;
  instanceMatrix: { array: Float32Array; needsUpdate: boolean };
  instanceColor: { array: Float32Array; needsUpdate: boolean } | null;
  isInstancedMesh: boolean;
  constructor(geometry: TGeometry, material: TMaterial, count: number);
  getMatrixAt(index: number, matrix: Matrix4): void;
  setMatrixAt(index: number, matrix: Matrix4): void;
  getColorAt(index: number, color: Color): void;
  setColorAt(index: number, color: Color): void;
}

export class SkinnedMesh<TGeometry extends BufferGeometry = BufferGeometry, TMaterial extends Material | Material[] = Material> extends Mesh<TGeometry, TMaterial> {
  override type: string;
  bindMode: string;
  bindMatrix: Matrix4;
  bindMatrixInverse: Matrix4;
  skeleton: Skeleton;
  isSkinnedMesh: boolean;
  constructor(geometry?: TGeometry, material?: TMaterial, useVertexTexture?: boolean);
  bind(skeleton: Skeleton, bindMatrix?: Matrix4): void;
  pose(): void;
  normalizeSkinWeights(): void;
  updateMatrixWorld(force?: boolean): void;
}

export class Bone extends Object3D {
  override type: string;
  isBone: boolean;
  constructor();
}

export class Skeleton {
  bones: Bone[];
  boneInverses: Matrix4[];
  boneMatrices: Float32Array;
  boneTexture: any;
  boneTextureSize: number;
  constructor(bones?: Bone[], boneInverses?: Matrix4[]);
  init(): void;
  calculateInverses(): void;
  pose(): void;
  update(): void;
  clone(): Skeleton;
  computeBoneTexture(): this;
  getBoneByName(name: string): Bone | undefined;
}

export class Points<TGeometry extends BufferGeometry = BufferGeometry, TMaterial extends Material | Material[] = Material> extends Object3D {
  override type: string;
  geometry: TGeometry;
  material: TMaterial;
  isPoints: boolean;
  constructor(geometry?: TGeometry, material?: TMaterial);
  raycast(raycaster: Raycaster, intersects: any[]): void;
}

export class Line<TGeometry extends BufferGeometry = BufferGeometry, TMaterial extends Material | Material[] = Material> extends Object3D {
  override type: string;
  geometry: TGeometry;
  material: TMaterial;
  isLine: boolean;
  constructor(geometry?: TGeometry, material?: TMaterial);
  raycast(raycaster: Raycaster, intersects: any[]): void;
}

export class LineSegments<TGeometry extends BufferGeometry = BufferGeometry, TMaterial extends Material | Material[] = Material> extends Line<TGeometry, TMaterial> {
  override type: string;
  isLineSegments: boolean;
  constructor(geometry?: TGeometry, material?: TMaterial);
}

export interface WebGLRendererParameters {
  canvas?: HTMLCanvasElement | OffscreenCanvas;
  context?: WebGL2RenderingContext | WebGLRenderingContext;
  alpha?: boolean;
  antialias?: boolean;
  depth?: boolean;
  stencil?: boolean;
  premultipliedAlpha?: boolean;
  preserveDrawingBuffer?: boolean;
  powerPreference?: string;
  failIfMajorPerformanceCaveat?: boolean;
}

export const ShaderChunk: Record<string, string>;
export function resolveShaderIncludes(source: string, chunks?: Record<string, string>): string;

export class IBLShadowProbe {
  position: Vector3;
  staticVisibility: Float32Array;
  dynamicVisibility: Float32Array;
  visibility: Float32Array;
  version: number;
  dirty: boolean;
}
export class IBLShadowSystem {
  readonly directionCount: number;
  maxDistance: number;
  bias: number;
  dynamicUpdateBudget: number;
  softness: number;
  temporalBlend: number;
  probes: IBLShadowProbe[];
  stats: { rays: number; staticBakes: number; dynamicUpdates: number };
  constructor(options?: { directionCount?: number; maxDistance?: number; bias?: number; dynamicUpdateBudget?: number; softness?: number; temporalBlend?: number });
  addProbe(position: Vector3): IBLShadowProbe;
  removeProbe(probe: IBLShadowProbe): this;
  setStaticOccluders(objects?: Object3D[]): this;
  setDynamicOccluders(objects?: Object3D[]): this;
  bakeStatic(): this;
  updateDynamic(budget?: number): number;
  updateDynamicGPU(rayQuery: { trace(origins: Float32Array, directions: Float32Array, count: number, options: { near: number; far: number }): Promise<ArrayLike<number>> }, budget?: number): Promise<number>;
  samplePosition(position: Vector3, normal: Vector3, options?: { probeCount?: number; strength?: number; minimum?: number }): number;
  sample(probe: IBLShadowProbe, normal: Vector3, options?: { strength?: number; minimum?: number }): number;
  applyToMaterial(probe: IBLShadowProbe, normal: Vector3, material: any, options?: { strength?: number; minimum?: number }): any;
  invalidateStatic(probe?: IBLShadowProbe | null): this;
  dispose(): this;
}

export class OutlineRenderer {
  renderer: any;
  thresholdAngle: number;
  includeInvisible: boolean;
  deformed: boolean;
  material: Material;
  scene: Scene;
  disposed: boolean;
  stats: { frames: number; objects: number; geometries: number };
  constructor(renderer: any, options?: { thresholdAngle?: number; includeInvisible?: boolean; deformed?: boolean; material?: Material; color?: number | string | Color; opacity?: number; depthTest?: boolean; linewidth?: number });
  geometryFor(geometry: BufferGeometry): BufferGeometry | null;
  collect(objects: Object3D | Object3D[]): Object3D[];
  render(scene: Scene, camera: Camera, objects?: Object3D | Object3D[]): this;
  invalidate(geometry: BufferGeometry): this;
  dispose(): this;
}

export class WebGLRenderer {
  domElement: HTMLCanvasElement;
  autoClear: boolean;
  autoClearColor: boolean;
  autoClearDepth: boolean;
  autoClearStencil: boolean;
  shadowMap: { enabled: boolean; type: number; autoUpdate: boolean; needsUpdate: boolean };
  toneMapping: number;
  toneMappingExposure: number;
  outputEncoding: number;
  info: { render: { calls: number; triangles: number; points: number; lines: number; frame: number }; memory: { geometries: number; textures: number } };

  constructor(parameters?: WebGLRendererParameters);
  getContext(): WebGL2RenderingContext;
  getContextAttributes(): any;
  setPixelRatio(value: number): void;
  getPixelRatio(): number;
  setSize(width: number, height: number, updateStyle?: boolean): void;
  getSize(target: Vector2): Vector2;
  setDrawingBufferSize(width: number, height: number, pixelRatio: number): void;
  getDrawingBufferSize(target: Vector2): Vector2;
  setViewport(x: number, y: number, width: number, height: number): void;
  setScissor(x: number, y: number, width: number, height: number): void;
  setScissorTest(boolean: boolean): void;
  getClearColor(target: Color): Color;
  setClearColor(color: Color | string | number, alpha?: number): void;
  getClearAlpha(): number;
  setClearAlpha(alpha: number): void;
  clear(color?: boolean, depth?: boolean, stencil?: boolean): void;
  clearColor(): void;
  clearDepth(): void;
  clearStencil(): void;
  render(scene: Scene, camera: Camera): void;
  setRenderTarget(renderTarget: WebGLRenderTarget | null): void;
  getRenderTarget(): WebGLRenderTarget | null;
  readRenderTargetPixels(renderTarget: WebGLRenderTarget, x: number, y: number, width: number, height: number, buffer: any): void;
  dispose(): void;
}

export interface AdvancedLightingRendererOptions {
  quality?: number | "minimum" | "low" | "medium" | "high" | "ultra";
  adaptiveQuality?: boolean;
  qualityOptions?: any;
  prefix?: string;
  rayQuery?: any;
  rayBridge?: any;
  /** Recreates device-bound ray-query resources after GPU-device recovery. */
  rayQueryFactory?: (renderer: WebGPURenderer) => any;
  [key: string]: any;
}

export class WebGPURenderer {
  device: any;
  domElement: HTMLCanvasElement;
  autoClear: boolean;
  shadowMap: { enabled: boolean; type: number };
  info: { render: { calls: number; triangles: number; frame: number } };

  constructor(parameters?: { canvas?: HTMLCanvasElement; antialias?: boolean; alpha?: boolean });
  init(): Promise<void>;
  setSize(width: number, height: number, updateStyle?: boolean): void;
  setPixelRatio(value: number): void;
  render(scene: Scene, camera: Camera): Promise<void> | void;
  setAnimationLoop(callback: (time: number) => void): void;
  setMegaMaterials(records: any[]): WebGPURenderer;
  megaMaterialCount: number;
  clusteredLighting: any;
  advancedLighting: any;
  advancedLightingFrameGraph: any;
  advancedLightingQuality: any;
  setAdvancedLighting(options?: AdvancedLightingRendererOptions | AdvancedLightingPipeline | false): WebGPURenderer;
  renderAdvancedLighting(inputs: any, camera: any, options?: any): any;
  renderAdvancedLightingFrameGraph(inputs: any, camera: any, options?: any): any;
  setAdvancedLightingQuality(level: number | "minimum" | "low" | "medium" | "high" | "ultra"): WebGPURenderer;
  sampleAdvancedLightingPerformance(metrics: any): WebGPURenderer;
  getAdvancedLightingOutput(): { texture: any; view: any } | null;
  restoreAdvancedLighting(): WebGPURenderer;
  disposeAdvancedLighting(preserveForRecovery?: boolean): WebGPURenderer;
  advancedLightingRecoveryWarning: string | null;
  dispose(): void;
}

export interface RenderTargetOptions {
  wrapS?: number;
  wrapT?: number;
  magFilter?: number;
  minFilter?: number;
  format?: number | string;
  type?: number | string;
  anisotropy?: number;
  depthBuffer?: boolean;
  stencilBuffer?: boolean;
  depthTexture?: any;
  samples?: number;
}

export class WebGLRenderTarget extends EventDispatcher {
  width: number;
  height: number;
  texture: any;
  depthBuffer: boolean;
  stencilBuffer: boolean;
  depthTexture: any;
  samples: number;
  isWebGLRenderTarget: boolean;
  constructor(width: number, height: number, options?: RenderTargetOptions);
  setSize(width: number, height: number): void;
  clone(): WebGLRenderTarget;
  copy(source: WebGLRenderTarget): this;
  dispose(): void;
}

export interface Intersection {
  distance: number;
  point: Vector3;
  face?: { a: number; b: number; c: number; normal: Vector3 };
  faceIndex?: number;
  object: Object3D;
  uv?: Vector2;
  instanceId?: number;
}

export class Raycaster {
  ray: Ray;
  near: number;
  far: number;
  camera: Camera;
  params: any;
  constructor(origin?: Vector3, direction?: Vector3, near?: number, far?: number);
  set(origin: Vector3, direction: Vector3): void;
  setFromCamera(coords: { x: number; y: number }, camera: Camera): void;
  intersectObject(object: Object3D, recursive?: boolean, optionalTarget?: Intersection[]): Intersection[];
  intersectObjects(objects: Object3D[], recursive?: boolean, optionalTarget?: Intersection[]): Intersection[];
}

export class Clock {
  autoStart: boolean;
  startTime: number;
  oldTime: number;
  elapsedTime: number;
  running: boolean;
  constructor(autoStart?: boolean);
  start(): void;
  stop(): void;
  getElapsedTime(): number;
  getDelta(): number;
}

export class FloatingOrigin {
  threshold: number;
  origin: { x: number; y: number; z: number };
  rebaseCount: number;
  onRebase: ((shift: { x: number; y: number; z: number }, origin: FloatingOrigin) => void) | null;
  systems: Set<any>;
  constructor(options?: { threshold?: number; systems?: Iterable<any>; onRebase?: (shift: { x: number; y: number; z: number }, origin: FloatingOrigin) => void });
  registerSystem(system: any): this;
  unregisterSystem(system: any): this;
  worldToLocal(position: Vector3 | { x: number; y: number; z: number }, target?: Vector3): Vector3;
  localToWorld(position: Vector3 | { x: number; y: number; z: number }, target?: Vector3): Vector3;
  rebase(scene: any, camera: any, shift: { x: number; y: number; z: number }, physicsWorld?: any): FloatingOrigin;
  update(scene: any, camera: any, physicsWorld?: any): boolean;
  cameraWorldPosition(camera: any, target?: any): any;
  worldPosition(object: any, target?: any): any;
}

export interface TaskGraph {
  nodes: Array<{
    id: string;
    task: string;
    payload?: any;
    transfer?: Transferable[];
    deps?: string[];
  }>;
  onNode?: (id: string, result: any, progress: number) => void;
}

export class TaskPool {
  size: number;
  engineUrl: string | null;
  workerUrl: string | null;
  stats: { workers: number; dispatched: number; completed: number; failed: number; queued: number };
  constructor(options?: { workers?: number; engineUrl?: string; workerUrl?: string });
  static get supportsSharedArrayBuffer(): boolean;
  get supportsSharedArrayBuffer(): boolean;
  run(task: string, payload?: any, transfer?: Transferable[]): Promise<any>;
  submit(graph: TaskGraph): Promise<Record<string, any>>;
  terminate(): this;
}

export const OFFSCREEN_COMMANDS: Readonly<{ FRAME: 1; RESIZE: 2; CAMERA: 3; POINTER: 4; QUALITY: 5; STOP: 255 }>;

export class SharedCommandChannel {
  buffer: SharedArrayBuffer;
  capacity: number;
  wordsPerSlot: number;
  stats: { sent: number; received: number; dropped: number; acknowledged: number };
  constructor(options?: { buffer?: SharedArrayBuffer; capacity?: number; wordsPerSlot?: number } | SharedArrayBuffer);
  send(opcode: number, values?: ArrayLike<number>, flags?: number): number | false;
  receive(): { opcode: number; sequence: number; flags: number; values: Float32Array } | null;
  drain(handler: (command: { opcode: number; sequence: number; flags: number; values: Float32Array }) => void, limit?: number): number;
  acknowledge(sequence: number): this;
  acknowledged(): number;
  waitForAck(sequence: number, timeout?: number): Promise<boolean>;
  pending(): number;
  close(): this;
  report(): any;
  dispose(): this;
}

export class OffscreenEngine {
  canvas: HTMLCanvasElement | null;
  workerUrl: string | null;
  width: number;
  height: number;
  ready: boolean;
  lastHash: string | null;
  lastDraws: number;
  stats: { renders: number; loaded: number };
  constructor(options?: {
    canvas?: HTMLCanvasElement;
    workerUrl?: string;
    width?: number;
    height?: number;
    background?: number;
    fov?: number;
    sharedCommands?: boolean;
    commandCapacity?: number;
  });
  on(event: string, callback: (payload: any) => void): this;
  init(): Promise<this>;
  load(bytesOrUrl: Uint8Array | string): Promise<any>;
  setCamera(settings?: { fov?: number; position?: number[]; target?: number[] }): this;
  render(): Promise<{ hash: string; draws: number; triangles: number; frames: number }>;
  renderPNG(): Promise<{ hash: string; byteLength: number; draws: number; png?: Uint8Array }>;
  resize(width: number, height: number): this;
  ping(): Promise<number>;
  start(): this;
  stop(): this;
  report(): any;
  terminate(): this;
}
