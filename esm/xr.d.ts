import { Object3D, Scene } from "./core.js";
import type { WebGLRenderer } from "./renderer-compat.js";
import { DirectionalLight, HemisphereLight } from "./lighting.js";
import { Vector3, Quaternion } from "./math.js";

export interface HandJointPose {
  position: Vector3;
  quaternion: Quaternion;
  radius: number;
}

export class WebXRHandTracker {
  renderer: WebGLRenderer;
  leftHandJoints: HandJointPose[];
  rightHandJoints: HandJointPose[];
  constructor(renderer: WebGLRenderer);
  update(frame: any, referenceSpace: any): void;
  getJointPose(hand: "left" | "right", jointName: string): HandJointPose | null;
  getJoints(hand: "left" | "right"): HandJointPose[];
}

export interface DetectedPlane {
  polygon: Vector3[];
  planeSpace: any;
  orientation: "horizontal" | "vertical";
}

export class WebXRPlaneDetector {
  detectedPlanes: Map<any, DetectedPlane>;
  constructor();
  update(frame: any, referenceSpace: any): DetectedPlane[];
}

export interface RoomMeshRecord { id: string; label: string; object: any; geometry: any; worldBounds: any; vertices: number; triangles: number; lastChangedTime: number; }
export class WebXRRoomMesh {
  root: Object3D;
  records: Map<string, RoomMeshRecord>;
  stats: Record<string, number>;
  constructor(options?: { root?: Object3D; name?: string; referenceSpace?: any; materialFactory?: (label: string, source: any) => any });
  update(frame: any, referenceSpace?: any): { added: RoomMeshRecord[]; updated: RoomMeshRecord[]; removed: RoomMeshRecord[] };
  getMeshes(): RoomMeshRecord[];
  getByLabel(label: string): RoomMeshRecord[];
  nearest(point: Vector3 | { x: number; y: number; z: number }, label?: string): { record: RoomMeshRecord; distance: number } | null;
  createOcclusionMaterial(factory?: (record: RoomMeshRecord) => any): this;
  report(): any;
  clear(): this;
  dispose(): this;
}

export class WebXRLightEstimator {
  renderer: WebGLRenderer;
  directionalLight: DirectionalLight;
  hemisphereLight: HemisphereLight;
  sphericalHarmonics: Float32Array;
  constructor(renderer: WebGLRenderer, scene?: Scene);
  update(frame: any, referenceSpace: any): void;
}

export class WebXRHaptics {
  static pulse(source: any, intensity?: number, durationMs?: number): Promise<boolean>;
}

export interface WebXRHitResult {
  position: Vector3;
  orientation: Quaternion;
  distance?: number;
  anchorSupported: boolean;
}

export interface WebXRAnchorEntry {
  anchor: any;
  position: Vector3;
  orientation: Quaternion;
}

export class WebXRAR {
  options: Record<string, any>;
  session: any | null;
  enabled: boolean;
  hitTestEnabled: boolean;
  anchorsSupported: boolean;
  hits: WebXRHitResult[];
  constructor(options?: Record<string, any>);
  supportsSession(mode?: string, features?: string[]): Promise<any>;
  start(mode?: string): Promise<any>;
  attachTo(manager: any): this;
  enableHitTest(): this;
  disableHitTest(): this;
  update(frame: any, referenceSpace: any): void;
  createAnchorFromHit(hit: WebXRHitResult): Promise<any>;
  removeAnchor(anchor: any): this;
  getAnchors(): WebXRAnchorEntry[];
  getPlanes(): any[];
  getMeshes(): any[];
  setFoveation(level: number): this;
  getFoveation(): number;
  requestPassthrough(): any | null;
  end(): Promise<any>;
}

export class WebXRDepthSensing {
  smoothing: number; bias: number; width: number; height: number; meters: Float32Array | null; texture: any; stats: Record<string, number>;
  constructor(options?: { smoothing?: number; bias?: number });
  update(frame: any, view: any): boolean;
  samplePixel(x: number, y: number): number | null;
  sample(u: number, v: number): number | null;
  isOccluded(u: number, v: number, virtualDepth: number, bias?: number): boolean;
  createOcclusionMask(virtualDepths: ArrayLike<number>, options?: { bias?: number }): Uint8Array;
  toPointCloud(options?: { step?: number; fx?: number; fy?: number; cx?: number; cy?: number }): Float32Array;
  copyDepth(): Float32Array | null;
  report(): any;
  clear(): this;
}
export interface WebXRStoredAnchor { id: string; anchor: any; virtual: boolean; label: string; metadata: any; position: Vector3; quaternion: Quaternion; matrix: number[] | null; tracked: boolean; lastChangedTime: number; }
export class WebXRAnchorStore {
  referenceSpace: any; records: Map<string, WebXRStoredAnchor>; stats: Record<string, number>;
  constructor(options?: { referenceSpace?: any });
  add(anchor: any, options?: any): WebXRStoredAnchor;
  createFromHit(hit: any, options?: any): Promise<WebXRStoredAnchor>;
  create(frame: any, transform: any, space: any, options?: any): Promise<WebXRStoredAnchor>;
  update(frame: any, referenceSpace?: any): WebXRStoredAnchor[];
  remove(idOrRecord: string | WebXRStoredAnchor, options?: { deletePlatform?: boolean }): boolean;
  get(id: string): WebXRStoredAnchor | null;
  list(label?: string): WebXRStoredAnchor[];
  nearest(point: any, label?: string): { record: WebXRStoredAnchor; distance: number } | null;
  serialize(): any;
  restore(data: any): this;
  report(): any;
  clear(options?: { deletePlatform?: boolean }): this;
}

export class XRPermissionPolicy { constructor(options?:any); consent(feature:string,granted?:boolean):this; negotiate(request?:any):any; report():any }
export class SpatialInputNormalizer { constructor(options?:any); connect(kind:string,index:number,profile?:any):any; disconnect(kind:string,index:number):boolean; sampleGamepad(index:number,gamepad?:any):any; hid(index:number,report?:any):any; midi(index:number,message?:any):any; drain():any[]; report():any }
export class HandIntentFilter { constructor(options?:any); update(hand:string,joints?:any):any; lose(hand:string):this; report():any }
export class XRFramePolicy { constructor(options?:any); plan(frame:number,time?:any):any; record(sample?:any):any; report():any }
