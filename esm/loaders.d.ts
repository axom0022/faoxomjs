import { Group, Scene, Object3D, Mesh } from "./core.js";
import { BufferGeometry } from "./geometry.js";
import { Matrix4 } from "./math.js";

export interface StreamedAssetLevel { id?: string | number; quality?: number; url?: string; bytes?: number; range?: [number, number]; decode?: (buffer: ArrayBuffer, context: any) => any | Promise<any>; metadata?: any; }
export class AssetStreamManager {
  maxConcurrent: number; byteBudget: number; residentBytes: number; stats: Record<string, number>;
  constructor(options?: { maxConcurrent?: number; byteBudget?: number; retryCount?: number; loader?: (asset: any, level: StreamedAssetLevel, context: any) => any | Promise<any>; onProgress?: (progress: any) => void });
  register(specification: { id: string | number; type?: string; url?: string; bytes?: number; dependencies?: Array<string | number | { id: string | number; quality?: number }>; levels?: StreamedAssetLevel[]; metadata?: any; decode?: Function; dispose?: Function }): any;
  unregister(id: string | number): boolean;
  request<T = any>(id: string | number, options?: { quality?: number; priority?: number; retain?: boolean; signal?: AbortSignal }): Promise<T>;
  release(id: string | number, quality?: number): boolean;
  pin(id: string | number, pinned?: boolean, quality?: number): boolean;
  cancel(id: string | number): boolean;
  evict(id: string | number, quality?: number): boolean;
  enforceBudget(): this;
  flush(): Promise<this>;
  clear(force?: boolean): this;
  report(): any;
}

export class LoadingManager {
  onStart?: (url: string, loaded: number, total: number) => void;
  onLoad?: () => void;
  onProgress?: (url: string, loaded: number, total: number) => void;
  onError?: (url: string) => void;
  constructor(onLoad?: () => void, onProgress?: (url: string, loaded: number, total: number) => void, onError?: (url: string) => void);
  itemStart(url: string): void;
  itemEnd(url: string): void;
  itemError(url: string): void;
}

export class FileLoader {
  manager: LoadingManager;
  responseType: string;
  path: string;
  constructor(manager?: LoadingManager);
  load(url: string, onLoad: (data: string | ArrayBuffer) => void, onProgress?: (event: ProgressEvent) => void, onError?: (err: any) => void): void;
  setPath(path: string): this;
  setResponseType(responseType: string): this;
}

export class TextureLoader {
  manager: LoadingManager;
  path: string;
  constructor(manager?: LoadingManager);
  load(url: string, onLoad?: (texture: any) => void, onProgress?: (event: ProgressEvent) => void, onError?: (err: any) => void): any;
  setPath(path: string): this;
}

export interface GLTFResult {
  scene: Group | Scene;
  scenes: Array<Group | Scene>;
  animations: any[];
  cameras: any[];
  asset: any;
  userData: any;
}

export class GLTFLoader {
  manager: LoadingManager;
  constructor(manager?: LoadingManager);
  load(url: string, onLoad: (gltf: GLTFResult) => void, onProgress?: (event: ProgressEvent) => void, onError?: (err: any) => void): void;
  parse(data: ArrayBuffer | string, path: string, onLoad: (gltf: GLTFResult) => void, onError?: (err: any) => void): void;
}

export class GLTFExporter {
  parse(input: Object3D, onDone: (gltf: any) => void, onError?: (err: any) => void, options?: { binary?: boolean; trs?: boolean; onlyVisible?: boolean; truncateDrawRange?: boolean }): void;
}

export class OBJLoader {
  manager: LoadingManager;
  constructor(manager?: LoadingManager);
  load(url: string, onLoad: (group: Group) => void, onProgress?: (event: ProgressEvent) => void, onError?: (err: any) => void): void;
  parse(text: string): Group;
}

export class OBJExporter {
  parse(object: Object3D): string;
}

export class STLLoader {
  manager: LoadingManager;
  constructor(manager?: LoadingManager);
  load(url: string, onLoad: (geometry: BufferGeometry) => void, onProgress?: (event: ProgressEvent) => void, onError?: (err: any) => void): void;
  parse(data: ArrayBuffer | string): BufferGeometry;
}

export class OfflineArchiveExporter {
  constructor(options?: { maximumBytes?: number; maximumContextTokens?: number; collector?: PrintMeshExporter; contextCompiler?: any });
  export(scene: any, options?: { title?: string; createdAt?: number; sourceUnit?: "millimeter" | "centimeter" | "meter" | "inch"; maximumContextTokens?: number; background?: string; foreground?: string }): { format: "html"; html: string; bytes: Uint8Array; hash: string; payloadHash: string; vertices: number; triangles: number; context: any };
  report(): any;
}
export function offlinearchivehash(bytes: Uint8Array): string;

export class BlueprintExporter {
  constructor(options?: { tolerance?: number; collector?: PrintMeshExporter });
  export(scene: any, options?: { sourceUnit?: "millimeter" | "centimeter" | "meter" | "inch"; view?: "front" | "top" | "side" | "isometric" | [number, number, number]; creaseAngle?: number; width?: number; height?: number; padding?: number; title?: string; background?: string; stroke?: string; strokeWidth?: number; dimensions?: boolean }): { format: "svg"; svg: string; bytes: Uint8Array; edges: number; width: number; height: number; bounds: number[] };
  report(): any;
}

export interface PrintMeshValidationReport { manifold: boolean; vertices: number; triangles: number; degenerateTriangles: number[]; boundaryEdges: number; nonManifoldEdges: number; inconsistentEdges: number; }
export class PrintMeshExporter {
  constructor(options?: { tolerance?: number });
  collect(scene: any, options?: { sourceUnit?: "millimeter" | "centimeter" | "meter" | "inch" }): { vertices: Float64Array; triangles: Uint32Array; unit: "millimeter" };
  validate(mesh: { vertices: Float64Array; triangles: Uint32Array }): PrintMeshValidationReport;
  stl(mesh: { vertices: Float64Array; triangles: Uint32Array }, options?: any): ArrayBuffer;
  threemf(mesh: { vertices: Float64Array; triangles: Uint32Array }, options?: { name?: string }): Uint8Array;
  export(scene: any, options?: { format?: "stl" | "3mf"; name?: string; sourceUnit?: "millimeter" | "centimeter" | "meter" | "inch"; requireManifold?: boolean }): { format: "stl" | "3mf"; bytes: Uint8Array; report: PrintMeshValidationReport; mesh: any };
  report(): any;
}

export class STLExporter {
  parse(scene: Object3D, options?: { binary?: boolean }): string | DataView;
}

export class PLYLoader {
  manager: LoadingManager;
  constructor(manager?: LoadingManager);
  load(url: string, onLoad: (geometry: BufferGeometry) => void, onProgress?: (event: ProgressEvent) => void, onError?: (err: any) => void): void;
  parse(data: ArrayBuffer | string): BufferGeometry;
}

export class PLYExporter {
  parse(object: Object3D, onDone?: (res: any) => void, options?: { binary?: boolean; excludeAttributes?: string[] }): any;
}

export class SVGLoader {
  manager: LoadingManager;
  constructor(manager?: LoadingManager);
  load(url: string, onLoad: (data: { paths: any[]; xml: any }) => void, onProgress?: (event: ProgressEvent) => void, onError?: (err: any) => void): void;
  parse(text: string): { paths: any[]; xml: any };
}

export class FBXLoader {
  manager: LoadingManager;
  constructor(manager?: LoadingManager);
  load(url: string, onLoad: (group: Group) => void, onProgress?: (event: ProgressEvent) => void, onError?: (err: any) => void): void;
  parse(buffer: ArrayBuffer | string, path?: string): Group;
}

export interface PakArchiveEntryOptions { mime?: string; encoding?: string; priority?: number; group?: string; metadata?: any; }
export class PakArchiveBuilder {
  constructor(options?: { maximumBytes?: number });
  add(path: string, data: string | Uint8Array | ArrayBuffer | ArrayBufferView, options?: PakArchiveEntryOptions): this;
  addEncrypted(path: string, data: string | Uint8Array | ArrayBuffer | ArrayBufferView, key: CryptoKey, options?: PakArchiveEntryOptions & { keyId?: string; crypto?: Crypto; iv?: Uint8Array }): Promise<this>;
  remove(path: string): boolean;
  build(): Uint8Array;
  buildSigned(privateKey: CryptoKey, options?: { keyId?: string; crypto?: Crypto }): Promise<Uint8Array>;
  report(): any;
}
export class PakArchiveReader {
  constructor(source: Uint8Array | ArrayBuffer | ((start: number, end: number) => Promise<Uint8Array | ArrayBuffer>), options?: { size?: number; verify?: boolean; maximumConcurrency?: number; maximumCacheBytes?: number; publicKey?: CryptoKey; requireSignature?: boolean; crypto?: Crypto; decryptionKeys?: CryptoKey | Map<string | null, CryptoKey> | Record<string, CryptoKey> | ((keyId: string | null, entry: any) => CryptoKey | Promise<CryptoKey>) });
  open(): Promise<this>;
  entry(path: string): any;
  read(path: string, options?: { verify?: boolean; cache?: boolean; decryptionKeys?: any; crypto?: Crypto }): Promise<Uint8Array>;
  readText(path: string, options?: { verify?: boolean; cache?: boolean; decryptionKeys?: any; crypto?: Crypto }): Promise<string>;
  readGroup(group: string, options?: { verify?: boolean; cache?: boolean }): Promise<Record<string, Uint8Array>>;
  clearCache(): this;
  report(): any;
}
export function pakhash(bytes: Uint8Array): number;
export function pakpath(path: string): string;

export class KTX2Loader {
  manager: LoadingManager | AssetLoader;
  constructor(manager?: LoadingManager | AssetLoader, renderer?: any);
  setTranscoderPath(path: string): this;
  detectSupport(renderer: any): this;
  load(url: string, onLoad: (texture: any) => void, onProgress?: (event: ProgressEvent) => void, onError?: (err: any) => void): void;
}

export interface AssetLoaderOptions {
  cache?: boolean;
  onProgress?: ((event: any) => void) | null;
  onError?: ((error: any) => void) | null;
  decoderPaths?: {
    meshopt: string;
    draco: string;
    dracoWasm: string;
    basis: string;
    basisWasm: string;
  };
  allowRemoteDecoders?: boolean;
  trustedDecoderOrigins?: string[];
}

export class AssetLoader {
  constructor(options?: AssetLoaderOptions);
  readonly allowRemoteDecoders: boolean;
  readonly trustedDecoderOrigins: string[];
  decoderResourceURL(url: string): string;
  mountPak(name: string, reader: PakArchiveReader): Promise<this>;
  unmountPak(name: string): boolean;
  retainPakObjectURL(mount: string, url: string, owner?: any): string;
  releasePakObjectURL(mount: string, url: string): boolean;
  disposePakAssets(mount?: string): this;
  dispose(): this;
  pakReference(url: string): { mount: string; path: string } | null;
  loadPak(url: string, type?: string, options?: any): Promise<any>;
  pakReport(): any;
  load(url: string, type?: string | any, options?: any): Promise<any>;
  loadModel(url: string, options?: any): Promise<any>;
  loadTexture(url: string, options?: any): Promise<any>;
  loadBinary(url: string): Promise<ArrayBuffer>;
  static loadGLTF(url: string): Promise<GLTFResult>;
  static loadOBJ(url: string): Promise<Group>;
  static loadFBX(url: string): Promise<Group>;
  static loadTexture(url: string): Promise<any>;
}

export class FaoxWriter {
  static hashBytes(bytes: Uint8Array): number;
  static fileHash(bytes: Uint8Array): string;
  static write(head: any, payloads: { fourcc: string; nameId?: number; bytes: Uint8Array }[]): { bytes: Uint8Array; hash: string; chunkCount: number; byteLength: number };
  static read(source: ArrayBuffer | Uint8Array): { head: any; chunks: any[]; hash: string; byteLength: number };
}

export class FaoxPacker {
  pack(scene: any, options?: { clips?: any[] }): { bytes: Uint8Array; hash: string; chunkCount: number; byteLength: number; head: any };
}

export class FaoxLoader {
  parse(source: ArrayBuffer | Uint8Array): { scene: any; clips: any[]; hash: string; head: any; byteLength: number };
  load(url: string): Promise<{ scene: any; clips: any[]; hash: string; head: any; byteLength: number }>;
}

export const FBX_ROTATION_ORDERS: readonly string[];
export function fbxRotationOrder(node: any): string;
export function fbxLocalTransform(node: any, target?: import("./math.js").Matrix4): import("./math.js").Matrix4;
export function fbxGeometricTransform(node: any, target?: import("./math.js").Matrix4): import("./math.js").Matrix4;
export function applyFBXTransform(node: any, object: Object3D): Object3D;

export interface SPZResult { count: number; positions: Float32Array; scales: Float32Array; rotations: Float32Array; colors: Float32Array; sh: { degree: number; coefficients: Float32Array } | null; version: number; fractionalBits?: number; flags?: number; }
export interface SPZLoaderOptions { maxPoints?: number; gzipDecompress?: (bytes: Uint8Array) => ArrayBuffer | Uint8Array | Promise<ArrayBuffer | Uint8Array>; zstdDecompress?: (bytes: Uint8Array) => ArrayBuffer | Uint8Array | Promise<ArrayBuffer | Uint8Array>; version4Decoder?: (bytes: Uint8Array, context: { magic: number; maxPoints: number }) => SPZResult | Promise<SPZResult>; }
export class SPZLoader {
  manager: any;
  options: SPZLoaderOptions;
  constructor(manager?: any, options?: SPZLoaderOptions);
  setZstdDecompressor(provider: SPZLoaderOptions["zstdDecompress"] | null): this;
  setVersion4Decoder(provider: SPZLoaderOptions["version4Decoder"] | null): this;
  setMaxPoints(maxPoints: number): this;
  load(url: string, onLoad?: (result: SPZResult) => void, onProgress?: (event: any) => void, onError?: (error: any) => void): this;
  parse(data: ArrayBuffer | Uint8Array): Promise<SPZResult>;
}

export interface MSDFGlyph { unicode: number; advance: number; planeBounds?: { left: number; bottom: number; right: number; top: number }; atlasBounds?: { left: number; bottom: number; right: number; top: number }; }
export interface MSDFFontMetadata { atlas: { width: number; height: number; distanceRange?: number; [key: string]: any }; metrics?: { lineHeight?: number; [key: string]: any }; glyphs: MSDFGlyph[]; kerning?: Array<{ unicode1: number; unicode2: number; advance: number }>; }
export class MSDFFont {
  readonly isMSDFFont: true;
  metadata: MSDFFontMetadata; atlas: MSDFFontMetadata["atlas"]; metrics: any; texture: any; glyphs: Map<number, MSDFGlyph>; kernings: Map<string, number>;
  constructor(metadata: MSDFFontMetadata, texture?: any);
  glyph(codePoint: number): MSDFGlyph | null;
  glyphById(glyphId: number): MSDFGlyph | null;
  kerning(left: number, right: number): number;
}
export interface MSDFShapedGlyph { codePoint?: number; unicode?: number; glyphId?: number; glyph?: MSDFGlyph; cluster?: number; advance?: number; xAdvance?: number; xOffset?: number; yOffset?: number; }
export interface MSDFTextShaper { shape(text: string, options: { font: MSDFFont; direction: string; language: string; script: string; features: Record<string, any>; lineIndex: number }): MSDFShapedGlyph[]; }
export class MSDFText extends Mesh {
  readonly isMSDFText: true;
  font: MSDFFont; text: string; fontSize: number; lineHeight: number; letterSpacing: number; align: "left" | "center" | "right"; flipY: boolean;
  shaper: MSDFTextShaper | null; direction: string; language: string; script: string; features: Record<string, any>;
  layout: { lines: number; glyphs: number; width: number; height: number };
  constructor(text: string, options: { font: MSDFFont | MSDFFontMetadata; texture?: any; material?: any; color?: any; opacity?: number; fontSize?: number; lineHeight?: number; letterSpacing?: number; align?: "left" | "center" | "right"; flipY?: boolean; threshold?: number; depthTest?: boolean; depthWrite?: boolean; side?: any; shaper?: MSDFTextShaper; direction?: string; language?: string; script?: string; features?: Record<string, any> });
  measureLines(): Array<{ codes: number[]; width: number }>;
  updateGeometry(): this;
  setText(text: string): this;
  setShaper(shaper: MSDFTextShaper | null, options?: { direction?: string; language?: string; script?: string; features?: Record<string, any> }): this;
  setColor(color: any): this;
  setOpacity(opacity: number): this;
}

export const FAOX_VERSION: number;

export class FBXAxisSystem {
  constructor(globalSettings?: any, options?: { targetMetersPerUnit?: number }); upAxis: number; upSign: number; frontAxis: number; frontSign: number; coordAxis: number; coordSign: number; unitScaleFactor: number; metersPerUnit: number; targetMetersPerUnit: number; scale: number; determinant: number; matrix: Matrix4;
  transformPosition(value: ArrayLike<number>): number[]; apply(root: Object3D): Object3D; report(): any;
}
export function applyFBXAxisSystem(globalSettings: any, root: Object3D, options?: { targetMetersPerUnit?: number }): Object3D;
export { OPFSContentAddressedCache, RawGLBCompiler, compilerhash } from "./RawGLBCompiler.js";
