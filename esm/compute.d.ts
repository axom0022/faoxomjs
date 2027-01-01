import { Camera, Scene, ParticleFlowMap } from "./core.js";
import type { WebGPURenderer } from "./renderer-compat.js";
import type { SynchronizedFrameTimeline } from "./SynchronizedFrameTimeline.js";
import { BufferGeometry } from "./geometry.js";

export class FrameProfiler {
  renderer: any; history: any[]; stats: any; lastReadback: Promise<any> | null;
  constructor(renderer?: any, options?: { enabled?: boolean; overlay?: boolean; history?: number; maxPasses?: number; gpuTimestamps?: boolean; timestampPeriod?: number; timeline?: SynchronizedFrameTimeline });
  beginFrame(): this;
  passDescriptor(name: string, descriptor?: any): any;
  resolve(encoder: any): this | undefined;
  endFrame(renderer?: any): this;
  frameSnapshot(): any;
  exportTrace(): any;
  dispose(): this;
}

export class GPUFrameBudgetController {
  targetFps: number; frameBudgetMs: number; level: number; manual: boolean; stats: any;
  constructor(options?: { targetFps?: number; levels?: any[]; minLevel?: number; maxLevel?: number; level?: number; degradeThreshold?: number; upgradeThreshold?: number; degradeFrames?: number; upgradeFrames?: number; cooldownFrames?: number; alpha?: number; passBudgets?: Record<string, number>; sampleCount?: number; profiler?: FrameProfiler; manual?: boolean; onChange?: Function });
  current(): any;
  registerTarget(name: string, target: any, apply?: Function): this;
  unregisterTarget(name: string): this;
  setProfiler(profiler: FrameProfiler | null): this;
  setPassBudget(name: string, milliseconds: number | null): this;
  sample(metrics?: { frameMs?: number; cpuMs?: number; gpuMs?: number; passes?: any[] }): this;
  sampleProfiler(profiler?: FrameProfiler): this;
  setLevel(level: number, reason?: string): this;
  forceLevel(level: number): this;
  releaseAuto(): this;
  reset(): this;
  serialize(): any;
  restore(state?: any): this;
  report(): any;
  dispose(): this;
}

export const DEFAULT_GPU_QUALITY_LEVELS: any[];

export class GPUComputePass {
  device: any;
  shaderCode: string;
  pipeline: any;
  constructor(device: any, shaderCode: string);
  dispatch(workgroupsX?: number, workgroupsY?: number, workgroupsZ?: number): void;
}

export class GPUCullingPipeline {
  device: any;
  cullShader: string;
  computePipeline: any;
  constructor(renderer: WebGPURenderer);
  cull(camera: Camera, boundingSpheresBuffer: any, instanceCount: number, outputDrawBuffer: any): void;
}

export class GPUIndirectDrawBuffer {
  device: any;
  buffer: any;
  byteSize: number;
  constructor(device: any, maxDrawCommands?: number);
  writeCommand(index: number, vertexCount: number, instanceCount: number, firstVertex?: number, firstInstance?: number): void;
}

export class GPUCloudVolume {
  width: number; height: number; depth: number; texture: any; view: any; stats: any;
  constructor(deviceOrRenderer: any, options?: { width?: number; height?: number; depth?: number; baseScale?: number; detailScale?: number; density?: number; erosion?: number; seed?: number; temporalWeight?: number });
  update(weather?: any, options?: { position?: any; time?: number; encoder?: any; sunDirection?: ArrayLike<number> | { x: number; y: number; z: number }; sunColor?: ArrayLike<number> | { r: number; g: number; b: number }; sunIntensity?: number; lightStep?: number; extinction?: number; powder?: number }): this;
  samplingWGSL(group?: number, binding?: number, name?: string): string;
  weatherSamplingWGSL(group?: number, firstBinding?: number, name?: string): string;
  bindings(): { texture: any; lighting: any; shadow: any; precipitation: any; dimensions: number[]; format: string; lightingFormat: string; weatherFormat: string };
  readDensity(x: number, y: number, z: number): Promise<number>;
  report(): any;
  dispose(): this;
}
export const gpuCloudLightingWGSL: string;
export const gpuCloudVolumeWGSL: string;

export class GPUFluidSimulation {
  count: number; maxParticles: number; stateIndex: number; stats: any;
  constructor(deviceOrRenderer: any, options?: { maxParticles?: number; smoothingRadius?: number; restDensity?: number; stiffness?: number; viscosity?: number; gravity?: number[]; boundsMin?: number[]; boundsMax?: number[]; maxGridCells?: number });
  setParticles(positions: ArrayLike<number>, velocities?: ArrayLike<number>): this;
  encode(encoder: any, delta?: number): this;
  execute(delta?: number): this;
  bindings(): { particles: { buffer: any }; densities: { buffer: any }; cellHeads: { buffer: any }; nextParticles: { buffer: any }; gridDimensions: number[]; count: number; stride: number };
  readParticles(): Promise<Float32Array>;
  report(): any;
  dispose(): this;
}

export class GPUSoftBodySimulation {
  count: number; edgeCount: number; stateIndex: number; stats: any;
  constructor(deviceOrRenderer: any, options?: { maxParticles?: number; maxEdges?: number; damping?: number; gravity?: number[]; ground?: number; restitution?: number; compliance?: number; iterations?: number });
  setMesh(positions: ArrayLike<number>, edges: Array<ArrayLike<number> | { a: number; b: number; restLength?: number; stiffness?: number }>, options?: { invMasses?: ArrayLike<number>; stiffness?: number }): this;
  encode(encoder: any, delta?: number): this;
  execute(delta?: number): this;
  bindings(): { particles: { buffer: any }; edges: { buffer: any }; adjacencyOffsets: { buffer: any }; adjacencyEdges: { buffer: any }; count: number; edgeCount: number; stride: number };
  readParticles(): Promise<Float32Array>;
  report(): any;
  dispose(): this;
}

export const gpuFluidHashWGSL: string;
export const gpuFluidDensityWGSL: string;
export const gpuFluidIntegrateWGSL: string;
export const gpuSoftBodyWGSL: string;

export class GPUWorldClipmap {
  levelCount: number; resolution: number; baseSpacing: number; texture: any; view: any; levelBuffer: any; levels: any[]; stats: any;
  constructor(deviceOrRenderer: any, provider: ((x: number, z: number, level?: number) => number) | { heightAt(x: number, z: number, level?: number): number; loadTile?(request: any, signal?: AbortSignal): Promise<any> }, options?: { levels?: number; resolution?: number; baseSpacing?: number; maxUpdatesPerFrame?: number });
  setProvider(provider: ((x: number, z: number, level?: number) => number) | { heightAt(x: number, z: number, level?: number): number; loadTile?(request: any, signal?: AbortSignal): Promise<any> }): this;
  heightAt(x: number, z: number, level?: number): number;
  setEdit(id: any, edit: { x: number; z: number; radius?: number; delta?: number; falloff?: number }): this;
  removeEdit(id: any): boolean;
  clearEdits(): this;
  snapshotEdits(): any[];
  restoreEdits(edits: any[]): this;
  stream(center: { x: number; z: number } | { position: { x: number; z: number } }, options?: { maximumConcurrency?: number; signal?: AbortSignal }): Promise<string[]>;
  extent(level: number): number;
  update(center: { x: number; z: number } | { position: { x: number; z: number } }): { updated: number[]; pending: number };
  sampleWGSL(group?: number, firstBinding?: number, name?: string): string;
  generatePatch(level?: number, options?: { resolution?: number }): { positions: Float32Array; normals: Float32Array; indices: Uint32Array; level: number; spacing: number };
  bindings(): any;
  readHeight(level: number, x: number, y: number): Promise<number>;
  report(): any;
  dispose(): this;
}

export class GPUParticleComputeSystem {
  device: any; maxParticles: number; particleCount: number; particleBuffer: any; paramsBuffer: any; pipeline: any; bindGroup: any; computeShader: string;
  flowMap: ParticleFlowMap | null; flowMode: "acceleration" | "velocity" | "blend"; flowTexture: any; flowParamsBuffer: any;
  constructor(device: any, maxParticles?: number);
  setFlowMap(flowMap: ParticleFlowMap | null, options?: { mode?: "acceleration" | "velocity" | "blend" }): this;
  init(): this;
  seed(count?: number, particles?: any[]): this;
  update(dt: number, options?: { gravity?: number; respawnLife?: number }): this;
  readParticles(): Promise<ArrayBuffer>;
  getPositions(): Promise<Float32Array>;
  applyToAttribute(attribute: any): Promise<any>;
  dispose(): this;
}

export class GPUDrivenPipeline {
  renderer: any;
  stats: any;
  constructor(renderer: any, options?: any);
  register(objects: any, options?: any): any;
  update(camera: any): any;
  dispose(): void;
}

export class HiZBuffer {
  renderer: any;
  stats: any;
  constructor(renderer: any, options?: any);
  build(camera: any): any;
  dispose(): void;
}

export class GPURayQuery {
  renderer: any;
  stats: any;
  constructor(renderer: any);
  build(objects: any): any;
  trace(origins: ArrayLike<number>, directions: ArrayLike<number>, count?: number): Promise<Float32Array>;
  dispose(): void;
}

export class GPURTShadows {
  texture: any;
  stats: any;
  constructor(renderer: any, rayQuery: any);
  resize(width: number, height: number): any;
  render(camera: any, light: any, depthView?: any): any;
  dispose(): void;
}

export class GPURTReflections {
  texture: any;
  stats: any;
  constructor(renderer: any, rayQuery: any);
  resize(width: number, height: number): any;
  render(camera: any, depthView?: any, options?: any): any;
  dispose(): void;
}

export class GPUMeshletCuller {
  stats: any;
  constructor(renderer: any, meshletSet: any);
  cull(camera: any): any;
  readback(): Promise<Uint32Array>;
  dispose(): void;
}

export class VirtualGeometryVisibilityPipeline {
  device: any;
  geometry: any;
  candidateCount: number;
  commandBuffer: any;
  metadataBuffer: any;
  counterBuffer: any;
  visibilityTexture: any;
  visibilityView: any;
  depthTexture: any;
  depthView: any;
  stats: any;
  constructor(deviceOrRenderer: any, options?: { geometry?: any; maxCandidates?: number; colorFormat?: string; depthFormat?: string; reverseDepth?: boolean; width?: number; height?: number; hiz?: any });
  setGeometry(geometry: any): VirtualGeometryVisibilityPipeline;
  setHiZ(hiz: any): VirtualGeometryVisibilityPipeline;
  setGPUHierarchy(selector: VirtualGeometryGPUHierarchy | null): VirtualGeometryVisibilityPipeline;
  enableGPUHierarchy(options?: any): VirtualGeometryGPUHierarchy;
  uploadCandidates(resultOrSelected: any, geometry?: any): VirtualGeometryVisibilityPipeline;
  encodeCull(encoder: any, camera: any, options?: { viewportWidth?: number; viewportHeight?: number; useCone?: boolean; occlusion?: boolean; occlusionBias?: number; reverseDepth?: boolean }): VirtualGeometryVisibilityPipeline;
  encodeVisibility(encoder: any, options?: { visibilityView?: any; depthView?: any; loadOp?: string; depthLoadOp?: string; reverseDepth?: boolean }): VirtualGeometryVisibilityPipeline;
  encodeGPUHierarchy(encoder: any, camera: any, options?: any): VirtualGeometryVisibilityPipeline;
  executeGPUHierarchy(camera: any, options?: any): VirtualGeometryVisibilityPipeline;
  execute(camera: any, options?: any): VirtualGeometryVisibilityPipeline;
  resize(width: number, height: number): VirtualGeometryVisibilityPipeline;
  readStats(): Promise<any>;
  report(): any;
  dispose(): VirtualGeometryVisibilityPipeline;
}

export const virtualGeometryCullWGSL: string;
export const virtualGeometryVisibilityWGSL: string;

export class VirtualGeometryGPUHierarchy {
  device: any;
  visibility: VirtualGeometryVisibilityPipeline;
  geometry: any;
  nodeCount: number;
  instanceCount: number;
  pageIds: string[];
  stats: any;
  constructor(deviceOrRenderer: any, visibility: VirtualGeometryVisibilityPipeline, options?: { geometry?: any });
  setGeometry(geometry: any): VirtualGeometryGPUHierarchy;
  setVisibility(visibility: VirtualGeometryVisibilityPipeline): VirtualGeometryGPUHierarchy;
  sync(): VirtualGeometryGPUHierarchy;
  encode(encoder: any, camera: any, options?: { pixelError?: number; viewportWidth?: number; viewportHeight?: number; useCone?: boolean; occlusion?: boolean; occlusionBias?: number; reverseDepth?: boolean; triangleBudget?: number; drawCallBudget?: number; hysteresis?: number }): VirtualGeometryGPUHierarchy;
  readRequests(): Promise<string[]>;
  requestPages(context?: any): Promise<string[]>;
  report(): any;
  dispose(): VirtualGeometryGPUHierarchy;
}

export const virtualGeometryHierarchyWGSL: string;

export class VirtualShadowMap {
  device: any;
  pageSize: number;
  pagesPerSide: number;
  clipLevels: number;
  physicalPages: number;
  maxPagesPerFrame: number;
  physicalTexture: any;
  physicalView: any;
  pageTableTexture: any;
  pageTableView: any;
  comparisonSampler: any;
  clipMatrices: any[];
  resident: Map<number, any>;
  stats: any;
  constructor(deviceOrRenderer: any, options?: { pageSize?: number; pagesPerSide?: number; clipLevels?: number; physicalPages?: number; baseExtent?: number; depthRange?: number; maxPagesPerFrame?: number; feedbackStride?: number; reverseDepth?: boolean; pagePool?: VirtualShadowPhysicalPagePool; transmittanceAtlas?: VirtualShadowTransmittanceAtlas; ownsTransmittanceAtlas?: boolean });
  configure(camera: any, light?: any): VirtualShadowMap;
  encodeFeedback(encoder: any, cameraDepthView: any, camera: any, light?: any, options?: { width?: number; height?: number; viewportWidth?: number; viewportHeight?: number; feedbackStride?: number; reverseDepth?: boolean; neighborPages?: boolean }): VirtualShadowMap;
  feedback(cameraDepthView: any, camera: any, light?: any, options?: any): VirtualShadowMap;
  readFeedback(): Promise<Array<{ id: number; level: number; x: number; y: number; weight: number }>>;
  schedule(requests: any[], maxPages?: number): any[];
  renderPages(pages: any[]): VirtualShadowMap;
  updateFromFeedback(maxPages?: number): Promise<{ requests: any[]; pages: any[] }>;
  invalidate(bounds?: { levels?: number[] }): number;
  pin(level: number, x: number, y: number, pinned?: boolean): boolean;
  addCaster(object: any): VirtualShadowMap;
  addFXOMCaster(fxom: any): VirtualShadowMap;
  removeCaster(object: any): VirtualShadowMap;
  addCasterExtension(extension: { encode(pass: any, context: any): any; dispose?(): any }, owned?: boolean): VirtualShadowMap;
  removeCasterExtension(extension: any): boolean;
  bindings(): { pageTable: any; physicalPages: any; sampler: any; clipMatrices: any[]; transmittance: any };
  sampleWGSL(name?: string): string;
  report(): any;
  dispose(): VirtualShadowMap;
}

export const virtualShadowFeedbackWGSL: string;
export const virtualShadowCasterWGSL: string;
export const virtualShadowFXOMWGSL: string;

export class FoveatedQualityRegions {
  device: any;
  width: number;
  height: number;
  texture: any;
  view: any;
  regions: any[];
  stats: any;
  constructor(deviceOrRenderer: any, options?: { maxRegions?: number; mapScale?: number; peripheralQuality?: number; gazeSmoothing?: number; regions?: any[] });
  setGaze(x: number, y: number, delta?: number): FoveatedQualityRegions;
  setRegions(regions: Array<{ center?: number[]; followsGaze?: boolean; innerRadius?: number; outerRadius?: number; innerQuality?: number; outerQuality?: number; falloff?: number; enabled?: boolean }>): FoveatedQualityRegions;
  resize(width: number, height: number): FoveatedQualityRegions;
  encode(encoder: any, outputWidth: number, outputHeight: number): FoveatedQualityRegions;
  report(): any;
  dispose(): FoveatedQualityRegions;
}

export class TemporalSuperResolution {
  device: any;
  outputTexture: any;
  outputView: any;
  inputWidth: number;
  inputHeight: number;
  outputWidth: number;
  outputHeight: number;
  historyValid: boolean;
  foveation: FoveatedQualityRegions | null;
  stats: any;
  constructor(deviceOrRenderer: any, options?: { historyWeight?: number; sharpness?: number; depthThreshold?: number; velocityScale?: number; foveation?: boolean | FoveatedQualityRegions | any });
  resize(inputWidth: number, inputHeight: number, outputWidth: number, outputHeight: number): TemporalSuperResolution;
  nextJitter(): { x: number; y: number; ndcX: number; ndcY: number };
  applyJitter(camera: any): { x: number; y: number; ndcX: number; ndcY: number };
  restoreJitter(camera: any): TemporalSuperResolution;
  reset(): TemporalSuperResolution;
  setGaze(x: number, y: number, delta?: number): TemporalSuperResolution;
  encode(encoder: any, inputs: { colorView: any; depthView: any; velocityView?: any; reactiveView?: any; width: number; height: number; outputWidth?: number; outputHeight?: number }, options?: { inputWidth?: number; inputHeight?: number; outputWidth?: number; outputHeight?: number; sharpness?: number; depthThreshold?: number; velocityScale?: number }): TemporalSuperResolution;
  execute(inputs: any, options?: any): TemporalSuperResolution;
  report(): any;
  dispose(): TemporalSuperResolution;
}

export const foveatedQualityWGSL: string;
export const temporalSuperResolutionWGSL: string;

export class GPUOpticalFlowEstimator {
  width: number; height: number; searchRadius: number; flowTexture: any; flowView: any; stats: Record<string, number>;
  constructor(deviceOrRenderer: any, options?: { searchRadius?: number; errorScale?: number });
  resize(width: number, height: number): this;
  encode(encoder: any, inputs: { previousColorView: any; currentColorView: any; width?: number; height?: number }, options?: { width?: number; height?: number }): this;
  encodeBidirectional(encoder: any, inputs: { previousColorView: any; currentColorView: any; width?: number; height?: number }, options?: { width?: number; height?: number }): this;
  execute(inputs: any, options?: { width?: number; height?: number; bidirectional?: boolean }): this;
  bindings(): { flow: any; flowTexture: any; backwardFlow: any; forwardFlow: any; forwardFlowTexture: any };
  report(): any;
  dispose(): this;
}

export class ArtifactGatedFrameInterpolator {
  width: number; height: number; outputTexture: any; outputView: any; artifactTexture: any; artifactView: any; stats: Record<string, number | boolean>;
  constructor(deviceOrRenderer: any, options?: { confidenceThreshold?: number; differenceThreshold?: number; reactiveThreshold?: number });
  resize(width: number, height: number): this;
  encode(encoder: any, inputs: { previousColorView: any; currentColorView: any; flowView: any; forwardFlowView?: any; reactiveView?: any; width?: number; height?: number }, options?: { width?: number; height?: number; interpolation?: number }): this;
  execute(inputs: any, options?: any): this;
  bindings(): { output: any; outputTexture: any; artifactMap: any; artifactTexture: any };
  report(): any;
  dispose(): this;
}

export class FramePresentationPacer {
  interval: number;
  maximumqueue: number;
  frames: Array<{ frame: any; timestamp: number }>;
  stats: Record<string, number>;
  constructor(options?: { refreshRate?: number; maximumQueue?: number });
  enqueue(frame: any, timestamp: number): this;
  sample(timestamp: number): { previous: any; current: any; interpolation: number; presentationTime: number; sourceStart: number; sourceEnd: number } | null;
  reset(): this;
  report(): any;
}

export const opticalFlowWGSL: string;
export const frameInterpolationWGSL: string;

export class AdaptiveHybridReflections {
  device: any;
  outputTexture: any;
  outputView: any;
  width: number;
  height: number;
  frame: number;
  historyValid: boolean;
  stats: any;
  constructor(deviceOrRenderer: any, options?: { maxSteps?: number; stepSize?: number; thickness?: number; maxMip?: number; roughnessCutoff?: number; historyWeight?: number });
  resize(width: number, height: number): AdaptiveHybridReflections;
  encode(encoder: any, inputs: { colorView: any; depthView: any; normalRoughnessView: any; rayFallbackView?: any; velocityView?: any; qualityView?: any; width: number; height: number }, camera: any, options?: { width?: number; height?: number }): AdaptiveHybridReflections;
  execute(inputs: any, camera: any, options?: any): AdaptiveHybridReflections;
  reset(): AdaptiveHybridReflections;
  report(): any;
  dispose(): AdaptiveHybridReflections;
}

export class ReSTIRDirectLighting {
  device: any;
  outputTexture: any;
  outputView: any;
  width: number;
  height: number;
  frame: number;
  lightCount: number;
  historyValid: boolean;
  stats: any;
  constructor(deviceOrRenderer: any, options?: { maxLights?: number; candidates?: number; spatialSamples?: number; maxHistory?: number; depthThreshold?: number; rayQuery?: any });
  resize(width: number, height: number): ReSTIRDirectLighting;
  uploadLights(lights: any[]): ReSTIRDirectLighting;
  encode(encoder: any, inputs: { depthView: any; normalView: any; velocityView?: any; shadowView?: any; rayQuery?: any; width: number; height: number }, camera: any, options?: { width?: number; height?: number; lights?: any[]; rayQuery?: any }): ReSTIRDirectLighting;
  execute(inputs: any, camera: any, options?: any): ReSTIRDirectLighting;
  reset(): ReSTIRDirectLighting;
  report(): any;
  dispose(): ReSTIRDirectLighting;
}

export const hybridReflectionsWGSL: string;
export const restirCandidateWGSL: string;
export const restirSpatialWGSL: string;

export class HybridDiffuseGI {
  device: any;
  outputTexture: any;
  outputView: any;
  width: number;
  height: number;
  frame: number;
  stats: any;
  constructor(deviceOrRenderer: any, options?: { samples?: number; maxSteps?: number; stepSize?: number; thickness?: number; intensity?: number; maxDistance?: number; checkerboard?: boolean });
  resize(width: number, height: number): HybridDiffuseGI;
  encode(encoder: any, inputs: { colorView: any; depthView: any; normalView: any; albedoView?: any; rayFallbackView?: any; qualityView?: any; width: number; height: number }, camera: any, options?: { width?: number; height?: number }): HybridDiffuseGI;
  execute(inputs: any, camera: any, options?: any): HybridDiffuseGI;
  reset(): HybridDiffuseGI;
  report(): any;
  dispose(): HybridDiffuseGI;
}

export class SpatiotemporalGIDenoiser {
  device: any;
  outputTexture: any;
  outputView: any;
  width: number;
  height: number;
  frame: number;
  historyValid: boolean;
  stats: any;
  constructor(deviceOrRenderer: any, options?: { historyWeight?: number; depthThreshold?: number; normalThreshold?: number; iterations?: number; phiDepth?: number; phiNormal?: number; phiLuminance?: number });
  resize(width: number, height: number): SpatiotemporalGIDenoiser;
  encode(encoder: any, inputs: { noisyView: any; depthView: any; normalView: any; velocityView?: any; width: number; height: number }, options?: { width?: number; height?: number }): SpatiotemporalGIDenoiser;
  execute(inputs: any, options?: any): SpatiotemporalGIDenoiser;
  reset(): SpatiotemporalGIDenoiser;
  report(): any;
  dispose(): SpatiotemporalGIDenoiser;
}

export const hybridDiffuseGIWGSL: string;
export const giTemporalDenoiseWGSL: string;
export const giAtrousDenoiseWGSL: string;

export class RayQueryLightingBridge {
  device: any;
  rayQuery: any;
  reflectionTexture: any;
  reflectionView: any;
  giTexture: any;
  giView: any;
  width: number;
  height: number;
  frame: number;
  stats: any;
  constructor(deviceOrRenderer: any, rayQuery: any, options?: { maxMaterials?: number; maxLights?: number; normalBias?: number; reflectionIntensity?: number; giIntensity?: number; environment?: number[]; environmentIntensity?: number; checkerboard?: boolean });
  uploadMaterials(materials: any[]): RayQueryLightingBridge;
  uploadLights(lights: any[]): RayQueryLightingBridge;
  resize(width: number, height: number): RayQueryLightingBridge;
  encode(encoder: any, inputs: { depthView: any; normalRoughnessView: any; qualityView?: any; width: number; height: number }, camera: any, options?: { width?: number; height?: number; maxDistance?: number; materials?: any[]; lights?: any[] }): RayQueryLightingBridge;
  execute(inputs: any, camera: any, options?: any): RayQueryLightingBridge;
  reset(): RayQueryLightingBridge;
  report(): any;
  dispose(): RayQueryLightingBridge;
}

export const rayQueryLightingWGSL: string;

export interface AdvancedLightingQualityLevel {
  name: string;
  resolutionScale: number;
  candidates: number;
  spatialSamples: number;
  maxHistory: number;
  giSamples: number;
  giSteps: number;
  denoiseIterations: number;
  reflectionSteps: number;
  roughnessCutoff: number;
  checkerboard: boolean;
  peripheralQuality: number;
  qualityMapScale: number;
}

export class AdvancedLightingQualityController {
  pipeline: AdvancedLightingPipeline | null;
  level: number;
  levels: AdvancedLightingQualityLevel[];
  manual: boolean;
  stats: any;
  constructor(pipeline: AdvancedLightingPipeline, options?: { targetFps?: number; levels?: AdvancedLightingQualityLevel[]; level?: number; minLevel?: number; maxLevel?: number; alpha?: number; degradeThreshold?: number; upgradeThreshold?: number; degradeFrames?: number; upgradeFrames?: number; cooldownFrames?: number; sampleCount?: number; contract?: any; onChange?: Function; onResolutionScale?: Function });
  current(): AdvancedLightingQualityLevel;
  sample(metrics: { frameMs?: number; cpuMs?: number; gpuMs?: number; memoryPressure?: number; gpuMemoryMb?: number }): AdvancedLightingQualityController;
  setLevel(level: number, reason?: string): AdvancedLightingQualityController;
  forceLevel(level: number): AdvancedLightingQualityController;
  releaseAuto(): AdvancedLightingQualityController;
  serialize(): any;
  restore(state: any): AdvancedLightingQualityController;
  reset(): AdvancedLightingQualityController;
  report(): any;
  dispose(): AdvancedLightingQualityController;
}

export const DEFAULT_LIGHTING_LEVELS: AdvancedLightingQualityLevel[];

export class AdvancedLightingFrameGraph {
  device: any;
  pipeline: AdvancedLightingPipeline;
  graph: CausalFrameGraph | null;
  outputTexture: any;
  outputView: any;
  stats: any;
  constructor(deviceOrRenderer: any, options?: { pipeline?: AdvancedLightingPipeline; pipelineOptions?: any; prefix?: string });
  register(graph: FrameGraph, resources: { color: string; depth: string; normal: string; normalRoughness?: string; albedo?: string; velocity?: string; shadow?: string; quality?: string; giRayFallback?: string; reflectionRayFallback?: string; output?: string; width: number; height: number }, camera: any, options?: any): string;
  build(inputs: { colorTexture: any; depthTexture: any; normalTexture: any; normalRoughnessTexture?: any; albedoTexture?: any; velocityTexture?: any; shadowTexture?: any; qualityTexture?: any; giRayFallbackTexture?: any; reflectionRayFallbackTexture?: any; presentTexture?: any; width: number; height: number }, camera: any, options?: any): AdvancedLightingFrameGraph;
  execute(inputs: any, camera: any, options?: any): AdvancedLightingFrameGraph;
  reset(): AdvancedLightingFrameGraph;
  report(): any;
  dispose(): AdvancedLightingFrameGraph;
}

export class AdvancedLightingPipeline {
  device: any;
  outputTexture: any;
  outputView: any;
  width: number;
  height: number;
  frame: number;
  directLighting: ReSTIRDirectLighting;
  diffuseGI: HybridDiffuseGI;
  giDenoiser: SpatiotemporalGIDenoiser;
  reflections: AdaptiveHybridReflections;
  foveation: FoveatedQualityRegions | null;
  rayBridge: RayQueryLightingBridge | null;
  qualityController: AdvancedLightingQualityController | null;
  stats: any;
  constructor(deviceOrRenderer: any, options?: { direct?: boolean; gi?: boolean; reflections?: boolean; denoise?: boolean; baseWeight?: number; directWeight?: number; giWeight?: number; reflectionWeight?: number; exposure?: number; preserveAlpha?: boolean; directLighting?: ReSTIRDirectLighting; diffuseGI?: HybridDiffuseGI; giDenoiser?: SpatiotemporalGIDenoiser; reflectionSystem?: AdaptiveHybridReflections; foveation?: boolean | FoveatedQualityRegions | any; rayQuery?: any; rayBridge?: RayQueryLightingBridge; rayBridgeOptions?: any; qualityController?: AdvancedLightingQualityController; restir?: any; giOptions?: any; denoiser?: any; reflectionOptions?: any });
  resize(width: number, height: number): AdvancedLightingPipeline;
  configure(options?: any): AdvancedLightingPipeline;
  setDebugMode(mode?: number | "combined" | "direct" | "gi" | "reflections" | "confidence"): AdvancedLightingPipeline;
  setGaze(x: number, y: number, delta?: number): AdvancedLightingPipeline;
  setQualityController(controller: AdvancedLightingQualityController | null): AdvancedLightingPipeline;
  samplePerformance(metrics: any): AdvancedLightingPipeline;
  encode(encoder: any, inputs: { colorView: any; depthView: any; normalView: any; normalRoughnessView?: any; albedoView?: any; velocityView?: any; shadowView?: any; qualityView?: any; giRayFallbackView?: any; reflectionRayFallbackView?: any; rayQuery?: any; materials?: any[]; lights?: any[]; width: number; height: number }, camera: any, options?: { width?: number; height?: number; materials?: any[]; lights?: any[]; exposure?: number; debugMode?: number }): AdvancedLightingPipeline;
  execute(inputs: any, camera: any, options?: any): AdvancedLightingPipeline;
  reset(): AdvancedLightingPipeline;
  report(): any;
  dispose(): AdvancedLightingPipeline;
}

export const advancedLightingCompositeWGSL: string;

export class ClusteredLighting {
  stats: any;
  constructor(renderer: any);
  configure(camera: any, options?: any): any;
  update(lights: any): any;
  readback(): Promise<Uint32Array>;
  clusterOf(cameraPoint: number[]): number;
  dispose(): void;
}

export class FrameGraph {
  stats: { compiles: number; executes: number; passesExecuted: number; texturesCreated: number; buffersCreated: number; slotReused: number };
  constructor(renderer: any);
  addTexture(name: string, options?: { format?: string; width?: number; height?: number; usage?: number; mipLevelCount?: number; sampleCount?: number }): FrameGraph;
  addBuffer(name: string, options?: { size?: number; usage?: number }): FrameGraph;
  importTexture(name: string, gpuTexture: any): FrameGraph;
  importBuffer(name: string, gpuBuffer: any): FrameGraph;
  addPass(name: string, options?: { type?: string; reads?: string[]; writes?: string[]; sideEffect?: boolean; async?: boolean; execute?: (ctx: any) => void }): FrameGraph;
  compile(): FrameGraph;
  execute(): FrameGraph;
  clear(): FrameGraph;
  dispose(): FrameGraph;
  texture(name: string): any;
  view(name: string): any;
  buffer(name: string): any;
  compiledOrder(): string[];
  culledPasses(): string[];
  barriers(): { resource: string; producer: string; consumer: string; kind: string; fromLayer: number; toLayer: number }[];
  aliasMap(): Record<string, number>;
  lifetimes(): Record<string, { first: number; last: number; slot: number }>;
  layerTracks(): string[];
  slotCounts(): { textures: number; buffers: number };
}

export class FXOMDGIAR {
  renderer: any;
  rayQuery: any;
  stats: any;
  constructor(renderer: any, rayQuery: any);
  configure(options?: any): any;
  setAlbedo(objects: any): any;
  update(lights: any): any;
  readback(): Promise<Float32Array>;
  dispose(): void;
}

export class PersistentGPUScene {
  capacity: number;
  count: number;
  aliveCount: number;
  stats: Record<string, number>;
  constructor(device?: any, options?: { capacity?: number });
  create(values?: any): number;
  valid(id: number, generation?: number): boolean;
  handle(id: number): { id: number; generation: number } | null;
  remove(id: number): boolean;
  setTransform(id: number, matrix: any, initialize?: boolean): this;
  setBounds(id: number, bounds: any): this;
  setResources(id: number, geometry: number, material: number, texture?: number, animation?: number): this;
  setFlags(id: number, flags: number, cell?: number, lod?: number): this;
  setImportance(id: number, value: number): this;
  upload(): number;
  applyVisibility(ids: ArrayLike<number>, frame?: number): this;
  visibleRecently(id: number, frames?: number): boolean;
  report(): any;
  dispose(): this;
}

export class QuantizedVertexCodec {
  positionBits: number;
  normalBits: number;
  uvBits: number;
  stride: number;
  constructor(options?: { clampUV?: boolean });
  encode(attributes: { positions: ArrayLike<number>; position?: ArrayLike<number>; normals?: ArrayLike<number>; normal?: ArrayLike<number>; uvs?: ArrayLike<number>; uv?: ArrayLike<number> }): { bytes: Uint8Array; vertexCount: number; stride: number; format: string; offset: number[]; scale: number[]; bounds: { minimum: number[]; maximum: number[] }; sourceBytes: number; encodedBytes: number };
  decode(encoded: any): { positions: Float32Array; normals: Float32Array; uvs: Float32Array };
}

export const QUANTIZED_VERTEX_FORMAT: "quantized-v1";
export const QUANTIZED_VERTEX_STRIDE: 20;
export const QUANTIZED_GEOMETRY_FLAG: 1;
export const quantizedVertexDecodeWGSL: string;

export class GPUBufferArena {
  device: any;
  vertexStride: number;
  vertexCount: number;
  indexCount: number;
  vertexFormat: string;
  records: Array<{ id: number; indexCount: number; firstIndex: number; baseVertex: number; flags: number; nextLOD: number; lodThreshold: number; subpixelThreshold: number; meshletGroup: number; quantOffset: number[]; quantScale: number[] }>;
  constructor(device?: any, options?: { vertexFormat?: "float32-position" | "quantized-v1"; vertexStride?: number; vertexCapacity?: number; indexCapacity?: number; quantizedCodec?: QuantizedVertexCodec });
  addGeometry(vertexBytes: ArrayBufferView | ArrayBuffer, indices: ArrayLike<number>, options?: { flags?: number; nextLOD?: number; lodThreshold?: number; subpixelThreshold?: number; meshletGroup?: number }): number;
  addQuantizedGeometry(attributes: { positions: ArrayLike<number>; normals?: ArrayLike<number>; uvs?: ArrayLike<number> }, indices: ArrayLike<number>, options?: any): number;
  addQuantizedLODChain(levels: any[]): { root: number; levels: number[] };
  setLOD(id: number, nextLOD: number | null, threshold?: number): this;
  addLODChain(levels: Array<{ vertices: ArrayBufferView | ArrayBuffer; indices: ArrayLike<number>; flags?: number; lodThreshold?: number; subpixelThreshold?: number; meshletGroup?: number }>): { root: number; levels: number[] };
  addMeshletSet(meshlets: any[]): Array<{ root: number; levels: number[]; meshletGroup: number }>;
  upload(): number;
  report(): any;
  dispose(): this;
}

export class GPUDrivenWorldPipeline {
  device: any;
  scene: PersistentGPUScene;
  arena: GPUBufferArena;
  commandBuffer: any;
  visibleBuffer: any;
  occlusionHistoryBuffer: any;
  occlusionConfidenceFrames: number;
  cameraCutThreshold: number;
  stats: Record<string, number>;
  hiz: any;
  occlusionBias: number;
  reverseDepth: boolean;
  subpixelThreshold: number;
  maxLODSteps: number;
  constructor(deviceOrRenderer: any, options?: { scene?: PersistentGPUScene; arena?: GPUBufferArena; objectCapacity?: number; vertexFormat?: "float32-position" | "quantized-v1"; vertexStride?: number; vertexCapacity?: number; indexCapacity?: number; occlusionBias?: number; reverseDepth?: boolean; subpixelThreshold?: number; maxLODSteps?: number; occlusionConfidenceFrames?: number; cameraCutThreshold?: number; quantizedCodec?: QuantizedVertexCodec });
  registerGeometry(vertices: ArrayBufferView | ArrayBuffer, indices: ArrayLike<number>, options?: { flags?: number; nextLOD?: number; lodThreshold?: number; subpixelThreshold?: number; meshletGroup?: number }): number;
  registerQuantizedGeometry(attributes: { positions: ArrayLike<number>; normals?: ArrayLike<number>; uvs?: ArrayLike<number> }, indices: ArrayLike<number>, options?: any): number;
  registerQuantizedLODChain(levels: any[]): { root: number; levels: number[] };
  registerLODChain(levels: any[]): { root: number; levels: number[] };
  registerMeshletSet(meshlets: any[]): Array<{ root: number; levels: number[]; meshletGroup: number }>;
  createMeshletInstances(meshletSet: Array<{ root: number }>, values?: any | ((meshlet: any, index: number) => any)): number[];
  createInstance(geometry: number, values?: any): number;
  setHiZ(hiz: any | null, options?: { bias?: number; reverseDepth?: boolean }): this;
  resetOcclusionHistory(): this;
  encodeCull(encoder: any, camera: any): this;
  encodeLateCull(encoder: any, camera: any, hiz?: any, options?: { bias?: number; reverseDepth?: boolean }): this;
  visibilityOutput(): { buffer: any; headerBytes: 256; recordStride: 16; fields: { objectId: 0; geometryId: 4; lodFactor: 8; flags: 12 } };
  recordRenderBundle(descriptor: any, configure?: (encoder: any, pipeline: GPUDrivenWorldPipeline) => void, cacheKey?: string): any;
  executeBundle(pass: any, descriptor: any, configure?: (encoder: any, pipeline: GPUDrivenWorldPipeline) => void, cacheKey?: string): this;
  execute(camera: any, encodeRender?: (encoder: any, pipeline: GPUDrivenWorldPipeline) => void): this;
  readStats(): Promise<Record<string, number>>;
  report(): any;
  dispose(): this;
}

export class LayeredPhysicalMaterialTable {
  maxMaterials: number; maxLayers: number; materials: any[]; stats: Record<string, number>;
  constructor(deviceOrRenderer: any, options?: { maxMaterials?: number; maxLayers?: number });
  setMaterials(materials: any[]): this;
  wgsl(group?: number, firstBinding?: number, name?: string): string;
  bindings(): any; report(): any; dispose(): this;
}

export class SparseVoxelOctreeReflections {
  width: number; height: number; levels: number; nodeCount: number; outputTexture: any; outputView: any; stats: Record<string, number>;
  constructor(deviceOrRenderer: any, options?: { maxNodes?: number; maxSteps?: number; stepSize?: number; stepGrowth?: number; coneSpread?: number; coneRays?: number });
  build(voxels: Array<{ x: number; y: number; z: number; color?: ArrayLike<number> }>, options?: { levels?: number; boundsMin?: ArrayLike<number>; boundsMax?: ArrayLike<number> }): this;
  update(voxels: Array<{ x: number; y: number; z: number; color?: ArrayLike<number> }>, options?: { levels?: number; boundsMin?: ArrayLike<number>; boundsMax?: ArrayLike<number> }): { updated: number; rebuild: boolean; added: number };
  remove(voxels: Array<string | { x: number; y: number; z: number }>, options?: { levels?: number; boundsMin?: ArrayLike<number>; boundsMax?: ArrayLike<number> }): number;
  resize(width: number, height: number): this;
  encode(encoder: any, inputs: { depthView: any; normalRoughnessView: any; width?: number; height?: number }, camera: any, options?: { width?: number; height?: number }): this;
  execute(inputs: any, camera: any, options?: any): this;
  bindings(): any; report(): any; dispose(): this;
}

export const sparseVoxelReflectionWGSL: string;

export class RadianceCascadeGI {
  device: any;
  cascadeCount: number;
  resolution: number;
  baseExtent: number;
  extentScale: number;
  triangleCount: number;
  textures: any[];
  views: any[];
  directionalTextures: any[];
  directionalViews: any[][];
  stats: Record<string, number>;
  constructor(deviceOrRenderer: any, options?: { cascadeCount?: number; resolution?: number; baseExtent?: number; extentScale?: number; maxTriangles?: number; intensity?: number; maxRadiance?: number; minimumDistanceSquared?: number; updateInterval?: number });
  configure(center: ArrayLike<number> | { x: number; y: number; z: number }): this;
  uploadEmissiveMeshes(meshes: Array<{ positions?: ArrayLike<number>; position?: ArrayLike<number>; indices: ArrayLike<number>; emissive?: ArrayLike<number> | any; color?: ArrayLike<number> | any; intensity?: number; twoSided?: boolean; geometry?: any }>): this;
  extent(cascade: number): number;
  encode(encoder: any): this;
  execute(): this;
  sampleWGSL(group?: number, firstBinding?: number, name?: string): string;
  directionalSampleWGSL(group?: number, firstBinding?: number, name?: string): string;
  screenWGSL(): string;
  resizeScreen(width: number, height: number): this;
  encodeScreen(encoder: any, inputs: { depthView: any; width?: number; height?: number }, camera: any, options?: { width?: number; height?: number }): this;
  bindings(): { cascades: any[]; textures: any[]; directionalCascades: any[][]; directionalTextures: any[]; center: number[]; extents: number[] };
  report(): any;
  dispose(): this;
}

export const radianceCascadeInjectWGSL: string;

export class GPUAnimationPipeline {
  device: any;
  maxInstances: number;
  vertexCount: number;
  jointCount: number;
  paletteCount: number;
  instanceCount: number;
  currentPositionBuffer: any;
  previousPositionBuffer: any;
  normalBuffer: any;
  stats: Record<string, number>;
  constructor(deviceOrRenderer: any, options?: { maxInstances?: number });
  setMesh(attributes: { positions: ArrayLike<number>; position?: ArrayLike<number>; normals?: ArrayLike<number>; normal?: ArrayLike<number>; joints: ArrayLike<number>; weights: ArrayLike<number>; morph?: ArrayLike<number>; morphPositions?: ArrayLike<number> }): this;
  setPalettes(palettes: Array<ArrayLike<number> | { matrices: ArrayLike<number> }>): this;
  addInstance(values?: { paletteA?: number; paletteB?: number; blend?: number; morphWeight?: number; previousPaletteA?: number; previousPaletteB?: number; previousBlend?: number; previousMorphWeight?: number }): number;
  addInstances(values: number | Array<{ paletteA?: number; paletteB?: number; blend?: number; morphWeight?: number; previousPaletteA?: number; previousPaletteB?: number; previousBlend?: number; previousMorphWeight?: number }>): { first: number; count: number };
  updateInstance(id: number, values?: any): this;
  encode(encoder: any): this;
  execute(): this;
  readPositions(instance?: number, previous?: boolean): Promise<Float32Array>;
  bindings(): { currentPositions: any; previousPositions: any; normals: any; vertexCount: number; instanceCount: number };
  report(): any;
  dispose(): this;
}

export const gpuAnimationSkinningWGSL: string;

export class GPUDrivenVisibilityBuffer {
  world: GPUDrivenWorldPipeline;
  device: any;
  width: number;
  height: number;
  visibilityTexture: any;
  visibilityView: any;
  depthTexture: any;
  depthView: any;
  outputTexture: any;
  outputView: any;
  materialBuffer: any;
  materialCount: number;
  stats: Record<string, number>;
  constructor(world: GPUDrivenWorldPipeline, options?: { width?: number; height?: number; colorFormat?: string; outputFormat?: string; depthFormat?: string; reverseDepth?: boolean; materials?: Array<{ baseColor?: ArrayLike<number>; color?: ArrayLike<number>; emissive?: ArrayLike<number>; roughness?: number; opacity?: number }> });
  resize(width: number, height: number): this;
  setMaterials(materials: Array<{ baseColor?: ArrayLike<number>; color?: ArrayLike<number>; emissive?: ArrayLike<number>; roughness?: number; opacity?: number }>): this;
  encodeVisibility(encoder: any, options?: { visibilityView?: any; depthView?: any; loadOp?: string; depthLoadOp?: string }): this;
  encodeShade(encoder: any): this;
  execute(camera: any, options?: any): this;
  bindings(): { visibility: any; depth: any; shaded: any; materials: any; compactVisibility: any };
  report(): any;
  dispose(): this;
}

export const gpuDrivenVisibilityWGSL: string;
export const gpuDrivenQuantizedVisibilityWGSL: string;
export const gpuDrivenVisibilityShadeWGSL: string;

export class VirtualTexturePageCodec {
  maxOutputBytes: number;
  constructor(options?: { maxOutputBytes?: number });
  encode(value: ArrayBufferView | ArrayBuffer): Uint8Array;
  decode(value: ArrayBufferView | ArrayBuffer): Uint8Array;
}

export class GPUVirtualTextureResidency {
  device: any;
  virtualTexture: any;
  streamer: any;
  codec: VirtualTexturePageCodec;
  feedbackBuffer: any;
  cacheBudgetBytes: number;
  cacheBytes: number;
  stats: Record<string, number>;
  constructor(deviceOrRenderer: any, options?: { virtualTexture?: any; codec?: VirtualTexturePageCodec; provider?: (page: any) => any | Promise<any>; pageSize?: number; tiles?: number; virtualSize?: number; format?: string; layers?: number; type?: string; residentPages?: number; maxInflight?: number; pinLowMips?: number; cacheBudgetBytes?: number; maxOutputBytes?: number });
  cachePage(page: { mip: number; layer?: number; px: number; py: number }, bytes: ArrayBufferView | ArrayBuffer, options?: { encoded?: boolean; rawBytes?: number; pinned?: boolean }): string;
  requestPage(mip: number, layer: number, px: number, py: number, priority?: number): boolean;
  encodeRequests(encoder: any, pageIds: ArrayLike<number>, options?: { clear?: boolean }): this;
  readFeedback(process?: boolean): Promise<Uint32Array>;
  update(): Promise<this>;
  feedbackWGSL(group?: number, binding?: number, name?: string): string;
  sampleWGSL(options?: { table?: string; atlas?: string; sampler?: string; feedback?: string }): string;
  bindings(): { pageTable: any; atlas: any; tableSampler: any; atlasSampler: any; feedback: any };
  report(): any;
  dispose(): this;
}

export const gpuVirtualTextureFeedbackWGSL: string;

export class TextureHandleHeap {
  pageSize: number;
  maxPages: number;
  constructor(options?: { pageSize?: number; maxPages?: number });
  add(texture: any, sampler?: any): number;
  remove(handle: number): boolean;
  get(handle: number): any;
  page(handle: number): number;
  slot(handle: number): number;
  pages(): any[][];
}

export class BindlessMaterialTable {
  capacity: number;
  count: number;
  textureHeap: TextureHandleHeap;
  stats: Record<string, number>;
  constructor(device?: any, options?: any);
  create(material?: any): number;
  write(id: number, material: any): this;
  remove(id: number): boolean;
  pageForMaterial(id: number): number;
  groups(ids: ArrayLike<number>): Map<string, number[]>;
  upload(): number;
  report(): any;
  dispose(): this;
}

export class CausalFrameGraph extends FrameGraph {
  causalstats: Record<string, number>;
  addCausalPass(name: string, options?: any): this;
  evaluate(name: string, context?: any): boolean;
  setContext(context: any): this;
  addCause(pass: string, cause: string | Record<string, any>): this;
  explain(pass: string): any;
  explainResource(name: string): any;
  decisionLog(clear?: boolean): any[];
  report(): any;
}

export type RenderPathName = "forward" | "forwardPlus" | "deferred" | "visibility" | "hybrid" | string;
export class AutomaticRenderPathCompiler {
  constructor(options?: { paths?: Record<string, any>; preferred?: RenderPathName; memoryBudgetMB?: number; hysteresis?: number });
  compile(scene?: any, capabilities?: { backend?: string; features?: string[] | Set<string>; memoryBudgetMB?: number; maxColorAttachments?: number }, goals?: any): Readonly<{ key: string; path: RenderPathName; score: number; memoryMB: number; profile: any; backend: string; candidates: any[]; features: any; reason: string }>;
  invalidate(): AutomaticRenderPathCompiler;
  report(): any;
}
export class AutomaticMaterialDistiller {
  constructor(options?: { maxTextures?: number; errorThreshold?: number });
  addStrategy(strategy: { match(material: any, context: any): boolean; distill(material: any, context: any, result: any): any }): AutomaticMaterialDistiller;
  distill(material?: any, context?: any): Readonly<any>;
  invalidate(material?: any): AutomaticMaterialDistiller;
  report(): any;
}
export class ShaderHotSwapManager {
  constructor(options?: { retireFrames?: number });
  register(name: string, current: any, compile: (source: any, metadata: any) => any | Promise<any>, dispose?: (value: any) => void): ShaderHotSwapManager;
  request(name: string, source: any, metadata?: any): Promise<{ ok: boolean; pending?: boolean; superseded?: boolean; error?: any; version: number }>;
  beginFrame(): ShaderHotSwapManager;
  current(name: string): any;
  report(): any;
  dispose(): ShaderHotSwapManager;
}
export class SpectralRenderingMode {
  minimum: number; maximum: number; samples: number; wavelengths: Float32Array;
  constructor(options?: { minimum?: number; maximum?: number; samples?: number });
  rgbToSpectrum(rgb: number[] | { r: number; g: number; b: number }): Float32Array;
  blackbody(kelvin: number): Float32Array;
  multiply(a: ArrayLike<number>, b: ArrayLike<number>): Float32Array;
  spectrumToXYZ(spectrum: ArrayLike<number>): { x: number; y: number; z: number };
  spectrumToRGB(spectrum: ArrayLike<number>): { r: number; g: number; b: number };
  report(): any;
}
export class DifferentiableRenderer {
  constructor(provider: { render(parameters: any, context?: any): any | Promise<any>; loss?(image: any, target: any, context?: any): number | Promise<number>; gradient?(parameters: any, target: any, context?: any): any | Promise<any> }, options?: { epsilon?: number; method?: "central" | "forward" });
  loss(parameters: any, target: ArrayLike<number>, context?: any): Promise<number>;
  gradient(parameters: Record<string, number>, target: ArrayLike<number>, context?: any): Promise<Record<string, number>>;
  optimize(initial: Record<string, number>, target: ArrayLike<number>, options?: any): Promise<{ parameters: Record<string, number>; history: any[]; loss: number }>;
  report(): any;
}
export class BrowserPathTracedPhotoMode {
  constructor(provider: { renderSample(scene: any, camera: any, options: any): ArrayLike<number> | Promise<ArrayLike<number>>; reset?(): void }, options?: { maxSamples?: number; timeBudgetMs?: number });
  start(scene: any, camera: any, options?: any): BrowserPathTracedPhotoMode;
  reset(signature?: any): BrowserPathTracedPhotoMode;
  step(options?: any): Promise<BrowserPathTracedPhotoMode>;
  invalidate(signature: any): BrowserPathTracedPhotoMode;
  cancel(): BrowserPathTracedPhotoMode;
  result(): Float32Array | null;
  report(): any;
}
export class SmartQualityGovernor {
  constructor(options?: { targetFrameMs?: number; targetFps?: number; alpha?: number; degradeFrames?: number; upgradeFrames?: number });
  register(name: string, target: any, levels: any[], apply?: (target: any, level: any, reason: string, governor: SmartQualityGovernor) => void): SmartQualityGovernor;
  sample(metrics?: { frameMs?: number; gpuMs?: number; memoryPressure?: number }): SmartQualityGovernor;
  adjust(direction: number, reason: string): SmartQualityGovernor;
  set(name: string, index: number, reason?: string): SmartQualityGovernor;
  report(): any;
}

export class AdaptiveCinematicPipeline {
  constructor(renderer?: any, options?: { device?: any; compiler?: AutomaticRenderPathCompiler; quality?: SmartQualityGovernor; hotSwap?: ShaderHotSwapManager; flightRecorder?: any; virtualGeometry?: any; virtualShadows?: any; radianceCache?: any; glossyRadianceCache?: any; photoMode?: BrowserPathTracedPhotoMode; paths?: Record<string, any>; retireFrames?: number; compilerOptions?: any; qualityOptions?: any; hotSwapOptions?: any });
  registerPath(name: string, adapter: { prepare?(plan: any, context: any): any | Promise<any>; encode?(context: any): any | Promise<any>; render?(context: any): any | Promise<any>; release?(prepared: any, plan: any, pipeline: AdaptiveCinematicPipeline): void }): AdaptiveCinematicPipeline;
  unregisterPath(name: string): boolean;
  configure(scene?: any, capabilities?: any, goals?: any): Promise<any>;
  beginFrame(): any;
  render(frame?: any): Promise<any>;
  report(): any;
  dispose(): AdaptiveCinematicPipeline;
}

export class BrowserPathTracingProvider {
  width: number; height: number; maxBounces: number; samplesPerCall: number;
  constructor(options?: { width?: number; height?: number; maxBounces?: number; seed?: number; samplesPerCall?: number; maximumDisplacedTriangles?: number; environment?: any });
  setSize(width: number, height: number): BrowserPathTracingProvider;
  setScene(scene?: { materials?: any[]; triangles?: any[]; spheres?: any[]; hair?: Array<{id?:string;points:ArrayLike<number>[];radius?:number;material?:number}>; volumes?: any[]; environment?: any; leafSize?: number }): BrowserPathTracingProvider;
  setCamera(camera?: { position?: any; target?: any; up?: any; fov?: number; aperture?: number; focusDistance?: number; shutterOpen?: number; shutterClose?: number }): BrowserPathTracingProvider;
  reset(): BrowserPathTracingProvider;
  renderSample(scene: any, camera: any, options?: { sample?: number; width?: number; height?: number }): Promise<Float32Array>;
  renderAOVSample(scene:any,camera:any,options?:{sample?:number;width?:number;height?:number}):Promise<Record<string,{array:ArrayBufferView;components:number}>>;
  report(): any;
}

export class EdgeAwareDenoiser { constructor(options?:any); denoise(input:ArrayLike<number>|{array:ArrayLike<number>},options:{width:number;height:number;components?:number;normal?:ArrayLike<number>|{array:ArrayLike<number>};depth?:ArrayLike<number>|{array:ArrayLike<number>}}):{array:Float32Array;components:number}; report():any; }
export class CryptomatteBuffer { width:number; height:number; layers:number; constructor(width:number,height:number,options?:{layers?:number;maximumEntries?:number}); add(pixel:number,id:string,coverage?:number):this; resolve():{ids:Uint32Array;coverage:Float32Array;manifest:Record<string,string>}; toJSON():any; report():any; static fromJSON(data:any):CryptomatteBuffer; }
export class OfflineRenderSession { width:number; height:number; tileSize:number; contributions:Map<string,any>; constructor(options?:{width?:number;height?:number;tileSize?:number;maximumSamples?:number;maximumContributions?:number}); jobs(samples:number,options?:{order?:"reverse"}):Array<{sample:number;x:number;y:number;width:number;height:number}>; submit(job:any,channels:Record<string,ArrayLike<number>|{components:number;array:ArrayLike<number>}>):boolean; resolve(name?:string):{array:Float32Array;components:number;count:Uint32Array}; denoise(name:string,adapter:Function,context?:any):Promise<any>; toJSON():any; report():any; static fromJSON(data:any):OfflineRenderSession; }
export function renderHash(value:any):string;

export class SpectralPathTracingProvider extends BrowserPathTracingProvider {
  minimumWavelength: number; maximumWavelength: number; wavelengthSamples: number; wavelengths: Float32Array;
  constructor(options?: { width?: number; height?: number; maxBounces?: number; seed?: number; samplesPerCall?: number; environment?: any; minimumWavelength?: number; maximumWavelength?: number; wavelengthSamples?: number });
  setScene(scene?: any): SpectralPathTracingProvider;
  renderSample(scene: any, camera: any, options?: { sample?: number; width?: number; height?: number }): Promise<Float32Array>;
  report(): any;
}

export class DirectionalRadianceCache {
  resolution: number; cascadeCount: number; center: number[];
  constructor(options?: { resolution?: number; cascadeCount?: number; baseExtent?: number; extentScale?: number; temporalBlend?: number; propagationDecay?: number; leakThreshold?: number; maxRadiance?: number; barrierProvider?: (start: number[], end: number[], cascade: number, cache: DirectionalRadianceCache) => boolean; uploadProvider?: (payload: any[], cache: DirectionalRadianceCache) => any });
  configure(center: any): DirectionalRadianceCache;
  inject(sample: { position: any; direction?: any; normal?: any; radiance?: any; color?: any; weight?: number; distance?: number; cascade?: number }): boolean;
  resolve(): DirectionalRadianceCache;
  propagate(iterations?: number): DirectionalRadianceCache;
  invalidate(bounds: { min: any; max: any; padding?: number }): number;
  sample(position: any, normal?: any): number[];
  upload(): any;
  snapshot(): any;
  restore(state: any): DirectionalRadianceCache;
  report(): any;
  dispose(): DirectionalRadianceCache;
}

export class VirtualShadowLightManager {
  constructor(deviceOrRenderer?: any, options?: { mapFactory?: (light: any, view: any, options: any) => any; mapOptions?: any; maxPagesPerFrame?: number; maxLights?: number; areaSamples?: number });
  register(id: string, light: any, options?: any): any;
  unregister(id: string): boolean;
  setEnabled(id: string, enabled?: boolean): VirtualShadowLightManager;
  updateMovement(): VirtualShadowLightManager;
  encodeFeedback(encoder: any, depthView: any, camera: any, options?: any): VirtualShadowLightManager;
  processFeedback(options?: { maxPages?: number }): Promise<any[]>;
  invalidate(bounds?: any, id?: string | null): number;
  bindings(id: string): any[] | null;
  pointViews(id: string): any[] | null;
  report(): any;
  dispose(): VirtualShadowLightManager;
}
export const POINT_DIRECTIONS: number[][];

export class VirtualShadowPhysicalPagePool {
  pageSize: number; physicalPages: number; texture: any; view: any; sampler: any;
  constructor(deviceOrRenderer: any, options?: { pageSize?: number; physicalPages?: number });
  allocate(owner: any, page: { id: number; weight?: number; pinned?: boolean }): any;
  touch(owner: any, pageId: number, values?: { weight?: number; pinned?: boolean }): boolean;
  release(owner: any, pageId: number): boolean;
  releaseOwner(owner: any): number;
  pin(owner: any, pageId: number, pinned?: boolean): boolean;
  layer(tile: number): any;
  report(): any;
  dispose(): VirtualShadowPhysicalPagePool;
}

export class VirtualShadowAlphaCasterPipeline {
  constructor(deviceOrRenderer: any, options?: { alphaTest?: number; stochastic?: boolean });
  add(object: any, options?: { alphaView?: any; sampler?: any; alphaTest?: number; opacity?: number; stochastic?: boolean; seed?: number }): VirtualShadowAlphaCasterPipeline;
  remove(object: any): boolean;
  encode(pass: any, context?: { pageUniform?: any; projection?: any; page?: any; frame?: number; map?: VirtualShadowMap }): VirtualShadowAlphaCasterPipeline;
  report(): any;
  dispose(): VirtualShadowAlphaCasterPipeline;
}
export function alphaCoverage(alpha: number, opacity?: number, threshold?: number, stochastic?: boolean, x?: number, y?: number, seed?: number): boolean;
export const virtualShadowAlphaCasterWGSL: string;

export class PointVirtualShadowSeamFilter {
  constructor(options?: { seamWidth?: number; bias?: number; group?: number; firstBinding?: number });
  faceWeights(direction: any, seamWidth?: number): number[];
  sampleCPU(worldPosition: any, lightPosition: any, samplers: Array<(position: any, face: number) => number>, seamWidth?: number): number;
  bindings(views: any[]): { pageTables: any[]; physicalPages: any; sampler: any; clipMatrices: any[]; pagesPerSide: number };
  sampleWGSL(name?: string): string;
  uniformData(position: any, matrices: any[], pagesPerSide: number, seamWidth?: number): ArrayBuffer;
  report(): any;
}

export class DirectionalProbeRayGenerator {
  constructor(options?: { raysPerProbe?: number; maxDistance?: number; seed?: number });
  generate(cache: DirectionalRadianceCache, provider: any, options?: { cascades?: number[]; probeStride?: number; onlyValid?: boolean; maxDistance?: number; normalProvider?: (position: number[], cascade: number, probe: number) => any; environment?: (direction: number[]) => any; environmentColor?: number[] }): Promise<any[]>;
  report(): any;
}
export class GPUDirectionalRadianceCache {
  cache: DirectionalRadianceCache;
  constructor(deviceOrRenderer: any, options?: { cache?: DirectionalRadianceCache; rayGenerator?: DirectionalProbeRayGenerator; rayOptions?: any; resolution?: number; cascadeCount?: number; baseExtent?: number; extentScale?: number; propagationDecay?: number; leakThreshold?: number });
  syncFromCPU(): GPUDirectionalRadianceCache;
  encodePropagation(encoder: any, iterations?: number): GPUDirectionalRadianceCache;
  propagate(iterations?: number): GPUDirectionalRadianceCache;
  updateFromRays(provider: any, options?: any): Promise<any[]>;
  configure(center: any): GPUDirectionalRadianceCache;
  invalidate(bounds: any): number;
  sample(position: any, normal?: any): number[];
  bindings(): any;
  report(): any;
  dispose(): GPUDirectionalRadianceCache;
}
export const gpuDirectionalRadiancePropagationWGSL: string;

export const glossyRadianceEvaluationWGSL: string;
export class GlossyDirectionalRadianceCache {
  readonly resolution: number; readonly cascadeCount: number; readonly lobeCount: number; readonly cascades: any[];
  constructor(options?: { resolution?: number; cascadeCount?: number; baseExtent?: number; extentScale?: number; lobeCount?: number; baseSharpness?: number; temporalBlend?: number; maxRadiance?: number; device?: any; renderer?: any; uploadProvider?: (payload: any[], cache: GlossyDirectionalRadianceCache) => any; rayGenerator?: GlossyProbeRayGenerator });
  configure(center: any): GlossyDirectionalRadianceCache;
  position(cascade: number, x: number, y: number, z: number): number[];
  inject(sample: { position: any; direction: any; radiance?: any; color?: any; cascade?: number; weight?: number; sharpness?: number; distance?: number; mergeThreshold?: number }): boolean;
  sample(position: any, reflectionDirection: any, roughness?: number): number[];
  updateFromRays(provider: any, options?: any): Promise<any[]>;
  invalidate(bounds: { min: any; max: any }): number;
  upload(): any;
  bindings(): { parameters: { buffer: any }; lobes: { buffer: any }; cascadeBytes: number; cascadeCount: number; lobeCount: number } | null;
  snapshot(): any;
  restore(state: any): GlossyDirectionalRadianceCache;
  report(): any;
  dispose(): GlossyDirectionalRadianceCache;
}
export class GlossyProbeRayGenerator {
  constructor(options?: { raysPerProbe?: number; maxDistance?: number; seed?: number });
  generate(cache: GlossyDirectionalRadianceCache, provider: any, options?: { probeStride?: number; cascades?: number[]; maxDistance?: number; environment?: (direction: number[]) => any; environmentColor?: number[]; sharpness?: number }): Promise<any[]>;
  report(): any;
}

export const virtualShadowTransmittanceWGSL: string;
export function beerLambertTransmittance(attenuationColor?: any, attenuationDistance?: number, thickness?: number): number[];
export function materialShadowTransmittance(material?: any, thickness?: number, sampledColor?: any): number[];
export class VirtualShadowTransmittanceAtlas {
  readonly pageSize: number; readonly pageCount: number; readonly layerCount: number;
  constructor(deviceOrRenderer?: any, options?: { pageSize?: number; pageCount?: number; layerCount?: number; mergeEpsilon?: number });
  read(page: number, x: number, y: number): Array<{ depth: number; transmittance: number[] }>;
  insert(page: number, x: number, y: number, depth: number, transmittance: any): boolean;
  insertMaterial(page: number, x: number, y: number, depth: number, material: any, thickness?: number, sampledColor?: any): boolean;
  clearPage(page: number): boolean;
  sample(page: number, u: number, v: number, receiverDepth: number, filter?: boolean): number[];
  upload(pages?: Iterable<number>): number;
  bindings(layout?: any): any;
  report(): any;
  dispose(): VirtualShadowTransmittanceAtlas;
}

export function hashWords(words: ArrayLike<number>, seed?: number): number;
export class VirtualGeometryStressCertification {
  constructor(options?: { gridSize?: number; tileSize?: number; trianglesPerTile?: number; levels?: number; width?: number; height?: number; pixelError?: number; drawBudget?: number; triangleBudget?: number; memoryBudget?: number; loadsPerFrame?: number; pageBytes?: number; fov?: number });
  reset(): VirtualGeometryStressCertification;
  step(camera: { position: number[]; target?: number[] }): any;
  camera(frame: number, total: number): { position: number[]; target: number[] };
  run(options?: { reset?: boolean; frames?: number; minimumCoverage?: number; cameraProvider?: (frame: number, total: number, certification: VirtualGeometryStressCertification) => any }): { passed: boolean; violations: string[]; visualHash: number; frames: any[]; report: any; certification: string };
  report(): any;
}

export const webgpuSpectralPathTracingWGSL: string;
export function buildLinearBVH(triangles: any[], leafSize?: number): { triangles: any[]; nodes: any[]; order: number[] };
export function refitLinearBVH(hierarchy: { triangles: any[]; nodes: any[]; order: number[] }, triangles: any[]): { triangles: any[]; nodes: any[]; order: number[] };
export class WebGPUSpectralPathTracingProvider {
  readonly device: any; width: number; height: number; maxBounces: number;
  constructor(deviceOrRenderer: any, options?: { width?: number; height?: number; maxBounces?: number; seed?: number; textureSize?: number });
  resize(width: number, height: number): WebGPUSpectralPathTracingProvider;
  setScene(scene?: { materials?: any[]; spheres?: any[]; triangles?: any[]; environment?: any }): WebGPUSpectralPathTracingProvider;
  setCamera(camera?: { position?: any; target?: any; up?: any; fov?: number }): WebGPUSpectralPathTracingProvider;
  refitTriangles(triangles: any[]): WebGPUSpectralPathTracingProvider;
  encode(encoder: any, options?: { sample?: number }): WebGPUSpectralPathTracingProvider;
  renderSample(scene?: any, camera?: any, options?: { sample?: number; width?: number; height?: number }): Promise<Float32Array>;
  bindings(): { output: any; width: number; height: number; format: "rgba32float" };
  report(): any;
  dispose(): WebGPUSpectralPathTracingProvider;
}

export const gpuJacobianGradientWGSL: string;
export class AnalyticPBRGradientProvider {
  constructor(samples?: any[], options?: { parameterNames?: string[] });
  setSamples(samples: any[]): AnalyticPBRGradientProvider;
  renderWithJacobians(parameters?: Record<string, number>, context?: { parameters?: string[] }): { image: Float32Array; jacobians: Record<string, Float32Array>; parameters: string[]; normalization: number };
  render(parameters?: Record<string, number>, context?: any): Promise<Float32Array>;
  loss(image: ArrayLike<number>, target: ArrayLike<number>): number;
  gradient(parameters: Record<string, number>, target: ArrayLike<number>, context?: { parameters?: string[] }): Promise<Record<string, number>>;
  report(): any;
}
export class JacobianDifferentiableProvider {
  constructor(provider: { renderWithJacobians(parameters: any, context?: any): any }, options?: { reducer?: GPUJacobianGradientReducer });
  render(parameters: any, context?: any): Promise<Float32Array>;
  loss(image: ArrayLike<number>, target: ArrayLike<number>): number;
  gradient(parameters: any, target: ArrayLike<number>, context?: any): Promise<Record<string, number>>;
  report(): any;
}
export class GPUJacobianGradientReducer {
  constructor(deviceOrRenderer: any);
  reduce(image: Float32Array, target: Float32Array, jacobians: Record<string, Float32Array>, names?: string[], normalization?: number): Promise<Record<string, number>>;
  report(): any;
  dispose(): void;
}

export class VirtualGeometryPathTracingAdapter {
  constructor(deviceOrRenderer: any, source: { snapshot(options?: any): any | Promise<any>; requestPages?(page: any, context?: any): any | Promise<any> }, options?: { providerOptions?: any; providerFactory?: (device: any, options: any) => any; retireFrames?: number });
  capture(options?: any): Promise<any>;
  prepare(options?: { camera?: any; waitForPages?: boolean; providerOptions?: any }): Promise<{ mode: "refit" | "rebuild"; key: string } | null>;
  commit(): any;
  update(options?: any): Promise<any>;
  provider(): any;
  encode(encoder: any, options?: any): any;
  renderSample(scene: any, camera: any, options?: any): Promise<Float32Array>;
  bindings(): any;
  report(): any;
  dispose(): void;
}

export class ReSTIRReservoir {
  sample: any; weightSum: number; selectedTarget: number; sampleCount: number; age: number; source: string;
  clear(): this;
  update(sample: any, target: number, proposalPdf: number, random: number, multiplicity?: number, source?: string): boolean;
  updateWeighted(sample: any, target: number, weight: number, random: number, multiplicity?: number, source?: string): boolean;
  merge(source: ReSTIRReservoir, targetAtDestination: number, random: number, options?: { jacobian?: number; maxJacobian?: number; maxSampleCount?: number; source?: string }): boolean;
  normalization(): number;
  estimate(contribution: number | ArrayLike<number> | ((sample: any) => number | ArrayLike<number>), visibility?: number): number | number[];
  clone(): ReSTIRReservoir;
}
export class ReSTIRReservoirSampler {
  constructor(options?: { width?: number; height?: number; candidates?: number; spatialRounds?: number; spatialNeighbors?: number; maxTemporalAge?: number; maxHistorySamples?: number; maxSpatialSamples?: number; seed?: number });
  width: number; height: number; candidates: number; spatialRounds: number; spatialNeighbors: number; maxTemporalAge: number; frameIndex: number; stats: any;
  resize(width: number, height: number): this;
  run(surfaces: any[], callbacks: { sample(surface: any, randomA: number, randomB: number, pixel: number, candidate: number): { sample: any; proposalPdf: number; multiplicity?: number } | null; target(sample: any, surface: any, pixel: number): number; contribution?(sample: any, surface: any, pixel: number): number | ArrayLike<number>; reproject?(pixel: number, surface: any, width: number, height: number): number | null; temporalValid?(current: any, history: any, pixel: number, historyPixel: number): boolean; temporalJacobian?(current: any, history: any, sample: any): number; neighbors?(pixel: number, round: number, width: number, height: number): number[]; spatialValid?(current: any, neighbor: any, pixel: number, neighborPixel: number): boolean; spatialJacobian?(current: any, neighbor: any, sample: any): number; visibility?(sample: any, surface: any, pixel: number): boolean }): { reservoirs: ReSTIRReservoir[]; estimates: Array<number | number[]>; frameIndex: number };
  reset(): this;
  report(): any;
}
export const restirDirectLightingWGSL: string;

export class LightAliasTable {
  constructor(weights?: number[]);
  count: number; total: number; probability: Float32Array; alias: Uint32Array; pdf: Float64Array;
  build(weights: number[]): this;
  sample(randomColumn: number, randomThreshold: number): { index: number; pdf: number } | null;
  pack(): { probability: Float32Array; alias: Uint32Array; pdf: Float32Array };
}
export class EmissiveTriangleSampler {
  constructor(triangles?: any[], materials?: any[]);
  triangles: any[]; alias: LightAliasTable;
  set(triangles: any[], materials?: any[]): this;
  sample(randomLight: number, randomA: number, randomB: number): { triangle: number; position: number[]; barycentric: number[]; normal: number[]; emission: number[]; areaPdf: number; selectionPdf: number } | null;
  pack(): { records: Float32Array; indices: Uint32Array; probability: Float32Array; alias: Uint32Array; pdf: Float32Array };
}
export class GPULightTree {
  constructor(lights?: any[], options?: { leafSize?: number; minimumDistance?: number });
  leafSize: number; minimumDistance: number; nodes: any[]; order: number[]; records: any[]; stats: any;
  build(lights?: any[]): this;
  bound(node: any, point: number[]): number;
  sample(point: number[] | any, randomValues?: number[] | (() => number)): { index: number; light: any; pdf: number; bound: number } | null;
  refit(lights: any[]): this;
  pack(): { nodes: ArrayBuffer; order: Uint32Array };
  report(): any;
}

export class WavefrontPathStore {
  constructor(capacity: number);
  capacity: number; origin: Float64Array; direction: Float64Array; throughput: Float64Array; radiance: Float64Array; wavelength: Float64Array; pixel: Uint32Array; depth: Uint16Array; randomState: Uint32Array; flags: Uint8Array;
  set(index: number, state: any): this; get(index: number, target?: any): any; update(index: number, state: any): this; pack(): ArrayBuffer;
}
export class WavefrontQueue {
  constructor(capacity: number);
  capacity: number; indices: Uint32Array; count: number; overflow: number;
  push(index: number): boolean; clear(): this; values(): Uint32Array; pack(): ArrayBuffer;
}
export class WavefrontPathScheduler {
  constructor(options?: { width?: number; height?: number; samplesPerPixel?: number; maxDepth?: number; rouletteDepth?: number; seed?: number });
  width: number; height: number; samplesPerPixel: number; maxDepth: number; rouletteDepth: number; capacity: number; store: WavefrontPathStore; queues: Record<string, WavefrontQueue>; accumulation: Float64Array; stats: any;
  resize(width: number, height: number, samplesPerPixel?: number): this;
  run(callbacks: { generate(pixel: number, sample: number, random: any, width: number, height: number): any; intersect(state: any, index: number, depth: number): any; shade(state: any, hit: any, random: any, index: number, depth: number): any; miss?(state: any, index: number, depth: number): ArrayLike<number>; visibility?(state: any, shadow: any, index: number, depth: number): boolean }, options?: { reset?: boolean }): { pixels: Float32Array; width: number; height: number; stats: any };
  gpuBuffers(): { paths: ArrayBuffer; active: ArrayBuffer; next: ArrayBuffer; shadow: ArrayBuffer; capacity: number; pathStride: number; queueHeaderBytes: number };
  report(): any;
}
export const wavefrontQueueWGSL: string;

export class DirectionalGuidingDistribution {
  constructor(options?: { zBins?: number; phiBins?: number; prior?: number });
  zBins: number; phiBins: number; binCount: number; solidAngle: number; prior: number; training: Float64Array; weights: Float64Array; samples: number; weight: number; alias: LightAliasTable; commits: number;
  index(direction: ArrayLike<number> | any): number;
  record(direction: ArrayLike<number> | any, contribution: number | ArrayLike<number>, samplingPdf?: number): boolean;
  commit(options?: { decay?: number }): this;
  sample(randomBin: number, randomAlias: number, randomA: number, randomB: number): { direction: number[]; pdf: number; bin: number } | null;
  pdf(direction: ArrayLike<number> | any): number;
  entropy(): number; report(): any;
}
export class PathGuidingField {
  constructor(options?: { cellSize?: number; zBins?: number; phiBins?: number; prior?: number; minimumSamples?: number; guidedFraction?: number; maximumCells?: number });
  cellSize: number; minimumSamples: number; guidedFraction: number; maximumCells: number; cells: Map<string, any>; stats: any;
  key(position: ArrayLike<number> | any): string;
  record(position: ArrayLike<number> | any, direction: ArrayLike<number> | any, contribution: number | ArrayLike<number>, samplingPdf?: number): boolean;
  commit(options?: { decay?: number }): this;
  pdf(position: ArrayLike<number> | any, direction: ArrayLike<number> | any, bsdfPdf?: number): number;
  sample(position: ArrayLike<number> | any, randoms: number[] | (() => number), bsdfSample: Function, bsdfPdf: number | ((direction: number[]) => number)): any;
  report(): any;
}

export class HenyeyGreensteinPhase { constructor(anisotropy?: number); anisotropy: number; evaluate(cosine: number): number; sample(outgoing: ArrayLike<number> | any, randomA: number, randomB: number): { direction: number[]; pdf: number; cosine: number }; }
export class DensityGridVolume {
  constructor(options?: { minimum?: ArrayLike<number>; maximum?: ArrayLike<number>; dimensions?: number[]; density?: ArrayLike<number>; uniformDensity?: number; sigmaA?: number; sigmaS?: number; emission?: ArrayLike<number>; phase?: HenyeyGreensteinPhase; anisotropy?: number; majorant?: number });
  minimum: number[]; maximum: number[]; dimensions: number[]; density: Float32Array; sigmaA: number; sigmaS: number; sigmaT: number; emission: number[]; phase: HenyeyGreensteinPhase; maximumDensity: number; majorant: number;
  sampleDensity(position: ArrayLike<number>): number; extinction(position: ArrayLike<number>): number; scattering(position: ArrayLike<number>): number; absorption(position: ArrayLike<number>): number; albedo(position: ArrayLike<number>): number;
}
export class ParticipatingMediaIntegrator {
  constructor(options?: { maximumSteps?: number }); maximumSteps: number; stats: any;
  transmittance(volume: DensityGridVolume, ray: { origin: number[]; direction: number[] }, distance: number, random?: () => number): number;
  sample(volume: DensityGridVolume, ray: { origin: number[]; direction: number[] }, maximumDistance: number, random?: () => number): any;
  report(): any;
}
export const participatingMediaWGSL: string;

export class VCMPathVertex { constructor(options?: any); position: number[]; normal: number[]; incoming: number[]; throughput: number[]; forwardPdf: number; reversePdf: number; pathPdf: number; depth: number; delta: boolean; medium: any; data: any; }
export class VCMVertexMap { constructor(radius?: number); radius: number; cells: Map<string, VCMPathVertex[]>; vertices: VCMPathVertex[]; clear(radius?: number): this; insert(vertex: VCMPathVertex | any): VCMPathVertex; query(position: ArrayLike<number>, radius?: number): Array<{ vertex: VCMPathVertex; distanceSquared: number }>; }
export class BidirectionalVCMIntegrator {
  constructor(options?: { radius?: number; alpha?: number; misPower?: number }); radius: number; initialRadius: number; alpha: number; misPower: number; iteration: number; lightPaths: number; map: VCMVertexMap; stats: any;
  progressiveRadius(iteration?: number): number; buildLightCache(pathCount: number, generateLightPath: Function, random?: () => number): this;
  connect(cameraVertex: VCMPathVertex, lightVertex: VCMPathVertex, evaluate: Function, visible?: Function): number[]; merge(cameraVertex: VCMPathVertex, evaluate: Function): number[];
  render(options: { pixels: number; lightPaths?: number; random?: () => number; generateLightPath: Function; generateCameraPath: Function; evaluate: Function; visible?: Function; connectionCandidates?: Function; connections?: boolean; merging?: boolean }): { pixels: Float32Array; radius: number; iteration: number };
  report(): any;
}
export function vcmBalanceWeight(strategyPdf: number, alternatives?: number[], power?: number): number;

export class NeuralRadianceCache {
  constructor(options?: { frequencies?: number; hidden?: number; replayCapacity?: number; learningRate?: number; beta1?: number; beta2?: number; epsilon?: number });
  frequencies: number; hidden: number; inputSize: number; replayCapacity: number; learningRate: number; layers: any[]; replay: any[]; seen: number; step: number; stats: any;
  encode(sample: { position: ArrayLike<number>; direction: ArrayLike<number>; normal: ArrayLike<number>; roughness?: number }): Float32Array;
  query(sample: any): Float32Array; record(sample: any, target: ArrayLike<number>, weight?: number, random?: () => number): this; trainBatch(count?: number, random?: () => number): number;
  pack(): Float32Array; snapshot(): any; restore(snapshot: any): this; report(): any;
}
export function neuralRadianceCacheWGSL(inputSize: number, hidden: number): string;

export class PortableShaderIR {
  functions: Map<string, any>; stats: any;
  addFunction(name: string, definition: { parameters?: Array<{ name: string; type: string }>; returnType?: string; instructions?: any[]; return?: any }): any;
  validate(fn: any): boolean; optimize(name: string): any; emit(name: string, backend?: "wgsl" | "glsl"): string; report(): any;
}

export class GPUMemoryVirtualizer {
  constructor(adapter: { allocate(size: number, usage: number, label: string): any; free(handle: any): any; upload?(handle: any, offset: number, data: Uint8Array): any; download?(handle: any, offset: number, size: number): any }, options?: { pageSize?: number; budget?: number; keepShadow?: boolean });
  pageSize: number; budget: number; allocations: Map<string, any>; residentBytes: number; deviceGeneration: number; lost: boolean; stats: any;
  create(size: number, options?: { id?: string; usage?: number; label?: string; priority?: number; pinned?: boolean; data?: ArrayBufferView }): string; write(id: string, offset: number, data: ArrayBufferView): this; read(id: string, offset?: number, size?: number): Uint8Array;
  ensureResident(id: string): Promise<any>; evict(id: string): Promise<boolean>; pin(id: string, value?: boolean): this; destroy(id: string): Promise<boolean>; transaction<T>(callback: (memory: GPUMemoryVirtualizer) => T | Promise<T>): Promise<T>; deviceLost(): this; recover(adapter?: any, prewarm?: string[]): Promise<this>; report(): any;
}

export class ReSTIRIndirectLighting {
  constructor(options?: { width?: number; height?: number; candidates?: number; spatialNeighbors?: number; maxHistory?: number; maxAge?: number; mode?: "gi" | "reflection"; seed?: number });
  width: number; height: number; candidates: number; spatialNeighbors: number; maxHistory: number; maxAge: number; mode: string; frame: number; stats: any;
  resize(width: number, height: number): this; jacobian(sourcePrimary: any, destinationPrimary: any, sample: any): number;
  run(primary: any[], callbacks: { trace: Function; target: Function; contribution?: Function; shift?: Function; reproject?: Function; neighbors?: Function; visibility?: Function }, options?: { depthThreshold?: number; normalThreshold?: number }): { reservoirs: ReSTIRReservoir[]; estimates: any[]; frame: number; mode: string };
  reset(): this; report(): any;
}
export const restirIndirectLightingWGSL: string;

export class NeuralMaterialCodec {
  constructor(options?: { features?: number; latent?: number }); features: number; latent: number; mean: Float64Array; decoder: Float64Array[]; trained: boolean; stats: any;
  train(samples: ArrayLike<number>[], options?: { iterations?: number }): this; encode(features: ArrayLike<number>): Float32Array; decode(latent: ArrayLike<number>): Float32Array; quantize(latents: ArrayLike<number>[]): { data: Int8Array; scales: Float32Array; count: number; latent: number }; dequantize(packet: any, index: number): Float32Array; packDecoder(): Float32Array; shader(): string; report(): any;
}

export class DeepTransparencyResolver {
  constructor(width: number, height: number, options?: { maxLayers?: number }); width: number; height: number; maxLayers: number; layers: any[][]; overflow: any[]; stats: any;
  clear(): this; insert(pixel: number, fragment: { depth: number; color?: ArrayLike<number>; alpha?: number; absorption?: ArrayLike<number>; thickness?: number; ior?: number; normal?: ArrayLike<number>; refractionScale?: number }): boolean; fragmentTransmittance(fragment: any): number[]; resolvePixel(pixel: number, background?: number[], sampleBackground?: Function | null): { color: number[]; transmittance: number[]; layers: number; overflow: boolean }; resolve(background?: number[], sampleBackground?: Function | null): any[]; report(): any;
}
export const deepTransparencyWGSL: string;

export class StokesVector { constructor(I?: number, Q?: number, U?: number, V?: number); values: Float64Array; readonly I: number; readonly Q: number; readonly U: number; readonly V: number; clamp(): this; degree(): number; linearDegree(): number; angle(): number; clone(): StokesVector; }
export class MuellerMatrix { constructor(values?: ArrayLike<number>); values: Float64Array; apply(stokes: StokesVector | ArrayLike<number>): StokesVector; multiply(other: MuellerMatrix): MuellerMatrix; scale(value: number): MuellerMatrix; static rotation(angle: number): MuellerMatrix; static linearPolarizer(angle?: number, transmission?: number): MuellerMatrix; static dielectricReflection(cosine: number, etaIncident?: number, etaTransmit?: number): MuellerMatrix; }
export class PolarizationSpectrum { constructor(wavelengths?: number[]); wavelengths: Float32Array; stokes: StokesVector[]; apply(matrix: MuellerMatrix | ((wavelength: number, index: number) => MuellerMatrix), referenceAngle?: number): this; intensity(): Float32Array; degree(): Float32Array; report(): any; }
export const polarizationTransportWGSL: string;

export class MicropolygonDisplacementTessellator {
  constructor(options?: { pixelSize?: number; maxLevel?: number; displacementRate?: number }); pixelSize: number; maxLevel: number; displacementRate: number; stats: any;
  level(triangle: any, project: (position: number[]) => number[], options?: { displacementPixels?: number }): number; dice(triangle: { positions: any[]; normals?: any[]; uvs?: number[][] }, project: Function, displace?: Function, options?: { displacementPixels?: number }): any; pack(result: any): { vertices: Float32Array; indices: Uint32Array; vertexStride: number }; report(): any;
}

export class WebGPUNeuralRadianceCache {
  constructor(deviceOrRenderer: any, model: NeuralRadianceCache, options?: { capacity?: number }); device: any; model: NeuralRadianceCache; capacity: number; buffers: any; stats: any;
  ensureCapacity(count: number): this; updateWeights(): this; encode(encoder: any, samples: any[]): { buffer: any; count: number; stride: number }; infer(samples: any[]): Promise<Float32Array>; bindings(): { output: any; capacity: number; stride: number; format: string }; report(): any; dispose(): this;
}
export function neuralCacheInferenceWGSL(inputSize: number, hidden: number): string;

export class WebGPUWavefrontPipeline {
  constructor(deviceOrRenderer: any, options?: { capacity?: number; pathWords?: number; payloadWords?: number; workgroupSize?: number; maximumBounces?: number }); device: any; capacity: number; pathWords: number; payloadWords: number; workgroupSize: number; maximumBounces: number; buffers: any; stages: any[]; roleParity: number; stats: any;
  resize(capacity: number): this; registerStage(name: string, definition: { code: string; prelude?: boolean; entryPoint?: string; input?: string; outputs?: string[]; externalBindGroup?: any }): this; uploadPaths(words: ArrayBufferView, count: number): this; encode(encoder: any, options?: { bounces?: number }): this; activeQueue(): any; bindings(): { paths: any; payloads: any; activeQueue: any; capacity: number; pathStride: number; payloadStride: number }; report(): any; dispose(): this;
}
export const wavefrontQueuePreparationWGSL: string;
export function wavefrontStagePreludeWGSL(pathWords?: number, payloadWords?: number): string;

export class WebGPUReSTIRIndirectLighting {
  constructor(deviceOrRenderer: any, options?: { spatialSamples?: number; maxHistory?: number; maxAge?: number }); device: any; width: number; height: number; spatialSamples: number; maxHistory: number; maxAge: number; frame: number; historyValid: boolean; buffers: any; textures: any; outputTexture: any; outputView: any; stats: any;
  resize(width: number, height: number): this; encode(encoder: any, inputs: { width: number; height: number; depthView: any; normalView: any; velocityView?: any; fallbackVelocityView?: any; visibilityView?: any; fallbackVisibilityView?: any; secondaryPositionView: any; secondaryNormalView: any; radianceView: any; proposalPdfView: any }, camera: any, options?: { width?: number; height?: number; mode?: "gi" | "reflection" }): this; reset(): this; bindings(): { output: any; view: any; width: number; height: number; format: string }; report(): any; dispose(): this;
}
export const restirIndirectCandidateWGSL: string;
export const restirIndirectSpatialWGSL: string;

export class WebGPUPathGuidingField {
  constructor(deviceOrRenderer: any, options?: { capacity?: number; zBins?: number; phiBins?: number; cellSize?: number; fixedPointScale?: number; prior?: number; decay?: number; maxProbe?: number; minimumSamples?: number; recordCapacity?: number }); device: any; capacity: number; zBins: number; phiBins: number; bins: number; cellSize: number; minimumSamples: number; recordCapacity: number; buffers: any; stats: any;
  clear(): this; train(encoder: any, records: Array<{ position: number[]; direction: number[]; contribution: number | number[]; pdf: number }>): this; commit(encoder: any): this; samplingBindGroup(layout: any): any; report(): any; dispose(): this;
}
export const pathGuidingTrainWGSL: string;
export const pathGuidingCommitWGSL: string;
export function pathGuidingSamplingWGSL(group?: number): string;

export class WebGPUDeepTransparency {
  constructor(deviceOrRenderer: any, options?: { maxLayers?: number; fragmentCapacity?: number }); device: any; width: number; height: number; maxLayers: number; fragmentCapacity: number; fragmentCount: number; buffers: any; textures: any; outputTexture: any; outputView: any; stats: any;
  resize(width: number, height: number): this; uploadFragments(fragments: Array<{ pixel: number; depth: number; alpha?: number; ior?: number; color?: number[]; absorption?: number[]; thickness?: number; normal?: number[]; refractionScale?: number }>): this; encode(encoder: any, inputs: { width: number; height: number; backgroundView: any; sampler?: any; fragmentsBuffer?: any }, options?: { width?: number; height?: number; fragmentCount?: number; refractionScale?: number }): this; fragmentBindings(): { buffer: any; capacity: number; stride: number }; bindings(): { output: any; view: any; width: number; height: number; format: string }; report(): any; dispose(): this;
}
export const deepTransparencyClearWGSL: string;
export const deepTransparencyBuildWGSL: string;
export const deepTransparencyResolveWGSL: string;

export class WebGPUMicropolygonDicer {
  constructor(deviceOrRenderer: any, options?: { patchCapacity?: number; edgeCapacity?: number; vertexCapacity?: number; indexCapacity?: number; maxLevel?: number; pixelSize?: number; relaxationPasses?: number }); device: any; patchCapacity: number; edgeCapacity: number; vertexCapacity: number; indexCapacity: number; maxLevel: number; pixelSize: number; relaxationPasses: number; patchCount: number; buffers: any; stats: any;
  uploadPatches(patches: Array<{ positions: number[][]; normals?: number[][]; uvs?: number[][]; edges?: number[]; displacementPixels?: number; displacementScale?: number }>): this; encode(encoder: any, inputs: { width: number; height: number; displacementView: any; sampler?: any }, camera: any, options?: { width?: number; height?: number; pixelSize?: number }): this; bindings(): { vertices: any; indices: any; counters: any; vertexCapacity: number; indexCapacity: number; vertexStride: number; indexFormat: string }; report(): any; dispose(): this;
}
export const micropolygonEdgeWGSL: string;
export const micropolygonRelaxWGSL: string;
export const micropolygonDiceWGSL: string;

export class WebGPUPolarizationTransport {
  constructor(deviceOrRenderer: any, options?: { capacity?: number }); device: any; capacity: number; buffers: any; stage: any; stats: any;
  uploadStates(states: Array<{ stokes?: StokesVector | ArrayLike<number>; basis?: ArrayLike<number>; referenceAngle?: number; wavelength?: number }>, offset?: number): this; uploadEvents(events: Array<{ type?: "reflection" | "polarizer" | "diffuse" | "retarder" | number; normal?: number[]; direction?: number[]; dispersion?: number; etaIncident?: number; etaTransmit?: number; referenceAngle?: number; transmission?: number }>, offset?: number): this; attach(wavefront: WebGPUWavefrontPipeline, options?: { name?: string; input?: string; outputs?: string[] }): this; bindings(): { states: any; events: any; capacity: number; stateStride: number; eventStride: number }; report(): any; dispose(): this;
}
export const polarizationWavefrontStageWGSL: string;

export class WebGPUParticipatingMedia {
  constructor(deviceOrRenderer: any, options?: { capacity?: number; maximumSteps?: number }); device: any; capacity: number; maximumSteps: number; buffers: any; volume: any; stage: any; stats: any;
  uploadStates(states: Array<{ origin?: number[]; direction?: number[]; maximumDistance?: number; wavelength?: number; throughput?: number[]; randomState?: number; flags?: number }>, offset?: number): this; setVolume(options: { densityView: any; sampler?: any; minimum?: number[]; maximum?: number[]; sigmaA?: number; sigmaS?: number; majorant?: number; densityScale?: number; anisotropy?: number; emission?: number[] }): this; resetTelemetry(): this; attach(wavefront: WebGPUWavefrontPipeline, options?: { name?: string; input?: string; outputs?: string[] }): this; bindings(): { states: any; events: any; telemetry: any; capacity: number; stateStride: number; eventStride: number }; report(): any; dispose(): this;
}
export const volumeWavefrontStageWGSL: string;

export class WebGPUHybridRenderScheduler {
  constructor(deviceOrRenderer: any, options?: { tileSize?: number; rasterThreshold?: number; pathThreshold?: number; hysteresis?: number; weights?: number[]; gaze?: number[] }); device: any; tileSize: number; rasterThreshold: number; pathThreshold: number; hysteresis: number; weights: number[]; gaze: number[]; width: number; height: number; tilesX: number; tilesY: number; tileCount: number; buffers: any; stats: any;
  resize(width: number, height: number): this; setGaze(x: number, y: number, inner?: number, outer?: number): this; encode(encoder: any, inputs: { width: number; height: number; depthView: any; normalRoughnessView: any; varianceView: any; velocityView: any }, options?: { width?: number; height?: number; gaze?: number[]; rasterThreshold?: number; pathThreshold?: number; hysteresis?: number; weights?: number[] }): this; queue(type: "raster" | "restir" | "path"): { buffer: any; countOffset: number; indicesOffset: number; capacity: number }; indirect(type: "raster" | "restir" | "path"): { buffer: any; offset: number }; report(): any; dispose(): this;
}
export const hybridSchedulerClassifyWGSL: string;
export const hybridSchedulerFinalizeWGSL: string;

export class WebGPUSpatiotemporalReconstruction {
  constructor(deviceOrRenderer: any, options?: { historyWeight?: number; depthThreshold?: number; normalThreshold?: number; varianceGamma?: number; motionScale?: number; fovealHistory?: number; varianceArtifactScale?: number; gaze?: number[] }); device: any; width: number; height: number; frame: number; historyValid: boolean; historyWeight: number; depthThreshold: number; normalThreshold: number; varianceGamma: number; gaze: number[]; buffers: any; textures: any; outputTexture: any; outputView: any; stats: any;
  resize(width: number, height: number): this; setGaze(x: number, y: number, inner?: number, outer?: number): this; encode(encoder: any, inputs: { width: number; height: number; colorView: any; depthView: any; normalView: any; velocityView: any; reactiveView: any; sampler?: any }, options?: any): this; reset(): this; bindings(): { output: any; view: any; width: number; height: number; format: string; alpha: string }; report(): any; dispose(): this;
}
export const spatiotemporalReconstructionWGSL: string;

export class WebGPUNeuralMaterialDecoder {
  constructor(deviceOrRenderer: any, codec: NeuralMaterialCodec, options?: { capacity?: number }); device: any; codec: NeuralMaterialCodec; capacity: number; words: number; count: number; buffers: any; stats: any;
  ensureCapacity(count: number): this; updateDecoder(): this; upload(packet: { data: Int8Array; scales: Float32Array; count: number; latent: number }): this; encode(encoder: any, count?: number): { buffer: any; count: number; stride: number }; decode(packet: any): Promise<Float32Array>; samplingBindGroup(layout: any): any; bindings(): { latents: any; scales: any; decoder: any; output: any; count: number; latentStride: number; featureStride: number }; report(): any; dispose(): this;
}
export function neuralMaterialDecodeWGSL(features: number, latent: number, words: number): string;
export function neuralMaterialSamplingWGSL(features: number, latent: number, words: number, group?: number): string;

export class WebGPULightTreeSampler {
  constructor(deviceOrRenderer: any, tree?: GPULightTree | null, options?: { capacity?: number; maximumDepth?: number; minimumDistance?: number }); device: any; tree: GPULightTree | null; capacity: number; maximumDepth: number; minimumDistance: number; buffers: any; stats: any;
  ensureCapacity(count: number): this; setTree(tree: GPULightTree): this; encode(encoder: any, positions: Array<ArrayLike<number> | { position: ArrayLike<number>; random?: number }>): { buffer: any; count: number; stride: number }; samplingBindGroup(layout: any): any; bindings(): { nodes: any; order: any; lights: any; settings: any; candidates: any; capacity: number; candidateStride: number }; report(): any; dispose(): this;
}
export function lightTreeSamplingWGSL(group?: number): string;
export function lightTreeCandidateWGSL(): string;

export class WebGPUEmissiveTriangleSampler {
  constructor(deviceOrRenderer: any, sampler?: EmissiveTriangleSampler | null, options?: { capacity?: number; frame?: number }); device: any; sampler: EmissiveTriangleSampler | null; capacity: number; frame: number; buffers: any; stats: any;
  ensureCapacity(count: number): this; setSampler(sampler: EmissiveTriangleSampler): this; samplingBindGroup(layout: any, includeCandidates?: boolean): any; encode(encoder: any, count: number, options?: { frame?: number }): { buffer: any; count: number; stride: number }; bindings(): { triangles: any; probability: any; aliases: any; sources: any; settings: any; candidates: any; capacity: number; candidateStride: number }; report(): any; dispose(): this;
}
export function emissiveTriangleSamplingWGSL(group?: number): string;
export function emissiveTriangleCandidateWGSL(): string;

export class WebGPUDirectLightCandidateMixer {
  constructor(deviceOrRenderer: any, lightTreeSampler: WebGPULightTreeSampler, emissiveSampler: WebGPUEmissiveTriangleSampler, options?: { capacity?: number; maximumDepth?: number; minimumDistance?: number }); device: any; lightTreeSampler: WebGPULightTreeSampler; emissiveSampler: WebGPUEmissiveTriangleSampler; capacity: number; maximumDepth: number; minimumDistance: number; frame: number; buffers: any; stats: any;
  ensureCapacity(count: number): void; encode(encoder: any, points: Array<ArrayLike<number> | { position: ArrayLike<number>; random?: number }>, options?: { frame?: number }): { buffer: any; count: number; stride: number }; bindings(): { points: any; candidates: any; settings: any; capacity: number; candidateStride: number }; report(): any; dispose(): this;
}
export const directLightCandidateWGSL: string;

export class WebGPUReSTIRDirectLighting {
  constructor(deviceOrRenderer: any, options?: { candidatesPerPixel?: number; spatialSamples?: number; maxHistory?: number; maxAge?: number; positionThreshold?: number; normalThreshold?: number }); width: number; height: number; frame: number; historyValid: boolean; buffers: any; stats: any;
  resize(width: number, height: number): this; encode(encoder: any, inputs: { candidates: any; surfaces: any; width?: number; height?: number }, options?: { width?: number; height?: number; reprojection?: ArrayLike<number> }): this; reset(): this; bindings(): { reservoirs: any; radiance: any; width: number; height: number; reservoirStride: number; radianceStride: number }; report(): any; dispose(): this;
}
export const restirDirectInitialWGSL: string;
export const restirDirectSpatialWGSL: string;

export class WebGPUVCMVertexMerger {
  constructor(deviceOrRenderer: any, options?: { radius?: number; alpha?: number; normalThreshold?: number; maxChain?: number }); radius: number; alpha: number; iteration: number; buffers: any; stats: any;
  encode(encoder: any, lightVertices: any[], cameraVertices: any[], options?: { radius?: number; origin?: ArrayLike<number>; lightPaths?: number }): { buffer: any; count: number; stride: number; radius: number }; bindings(): { lightVertices: any; cameraVertices: any; radiance: any; lightStride: number; cameraStride: number; radianceStride: number }; report(): any; dispose(): this;
}
export const vcmHashBuildWGSL: string;
export const vcmMergeWGSL: string;

export class WebGPUVCMVertexConnector {
  constructor(deviceOrRenderer: any, options?: { candidates?: number; mergeRadius?: number }); candidates: number; mergeRadius: number; frame: number; buffers: any; stats: any;
  encode(encoder: any, lightVertices: any[], cameraVertices: any[], options?: { visibility?: ArrayLike<number>; frame?: number; mergeRadius?: number; lightPaths?: number }): { buffer: any; count: number; stride: number }; bindings(): { radiance: any; lightVertices: any; cameraVertices: any; radianceStride: number; vertexStride: number }; report(): any; dispose(): this;
}
export const vcmVertexConnectionWGSL: string;

export class WebGPUDirectLightingPipeline {
  constructor(deviceOrRenderer: any, lightTreeSampler: WebGPULightTreeSampler, emissiveSampler: WebGPUEmissiveTriangleSampler, options?: { candidatesPerPixel?: number; [key: string]: any }); candidatesPerPixel: number; mixer: WebGPUDirectLightCandidateMixer; restir: WebGPUReSTIRDirectLighting; frame: number; stats: any;
  encode(encoder: any, inputs: { points: Array<ArrayLike<number> | { position: ArrayLike<number>; random?: number }>; surfaces: any; width: number; height: number }, options?: { width?: number; height?: number; frame?: number; reprojection?: ArrayLike<number> }): any; reset(): this; bindings(): any; report(): any; dispose(): this;
}

export class WebGPUVCMPipeline {
  constructor(deviceOrRenderer: any, options?: { candidates?: number; radius?: number; mergeRadius?: number; alpha?: number; [key: string]: any }); connector: WebGPUVCMVertexConnector; merger: WebGPUVCMVertexMerger; buffers: any; stats: any;
  encode(encoder: any, lightVertices: any[], cameraVertices: any[], options?: { visibility?: ArrayLike<number>; radius?: number; lightPaths?: number; origin?: ArrayLike<number> }): { buffer: any; count: number; stride: number; radius: number }; bindings(): { radiance: any; count: number; stride: number }; report(): any; dispose(): this;
}
export const vcmCompositeWGSL: string;

export class WebGPUReSTIRVisibilityPass {
  constructor(deviceOrRenderer: any, options?: { capacity?: number }); capacity: number; buffers: any; frame: number; stats: any;
  encodeRays(encoder: any, reservoirs: any, surfaces: any, count: number): { buffer: any; count: number; stride: number }; resolve(encoder: any, reservoirs: any, surfaces: any, visibility: any, count: number): { buffer: any; count: number; stride: number }; bindings(): { rays: any; radiance: any; rayStride: number; radianceStride: number; capacity: number }; report(): any; dispose(): this;
}
export const restirShadowRayWGSL: string;
export const restirVisibilityResolveWGSL: string;
export interface WebGPUDirectLightingPipeline {
  visibility: WebGPUReSTIRVisibilityPass;
  encodeShadowRays(encoder: any, surfaces: any): { buffer: any; count: number; stride: number };
  resolveVisibility(encoder: any, surfaces: any, visibilityBuffer: any): { buffer: any; count: number; stride: number };
}

export class WebGPUVirtualMaterialResolver {
  constructor(deviceOrRenderer: any, materialTable: BindlessMaterialTable, residency: any, options?: { capacity?: number; handleCapacity?: number }); materialTable: BindlessMaterialTable; residency: any; capacity: number; handleCapacity: number; buffers: any; stats: any;
  mapTexture(handle: number, layer: number): this; unmapTexture(handle: number): this; encode(encoder: any, queries: Array<{ material: number; uv: ArrayLike<number>; mip?: number; flags?: number; anisotropy?: number }>): { buffer: any; count: number; stride: number }; bindings(): { results: any; queries: any; layers: any; resultStride: number; queryStride: number }; report(): any; dispose(): this;
}
export function virtualMaterialWGSL(config: { mipCount: number; mipBases: number[]; halfTexel: string; maxTexel: string }): string;

export class WebGPUFoveatedShadingMap {
  constructor(deviceOrRenderer: any, options?: { tileSize?: number; innerRadius?: number; middleRadius?: number; motionThreshold?: number; varianceThreshold?: number; saliencyThreshold?: number; lensDistortion?: number }); tileSize: number; width: number; height: number; tilesX: number; tilesY: number; tileCount: number; historyValid: boolean; buffers: any; stats: any;
  resize(width: number, height: number): this; encode(encoder: any, inputs: { metrics?: Float32Array; metricsBuffer?: any; width: number; height: number }, options?: { width?: number; height?: number; gaze?: Array<ArrayLike<number>>; aspect?: number }): any; bindings(): { rates: any; fullQueue: any; halfQueue: any; quarterQueue: any; indirect: any; tilesX: number; tilesY: number; tileSize: number }; report(): any; reset(): this; dispose(): this;
}
export const foveatedClassifyWGSL: string;
export const foveatedFinalizeWGSL: string;

export class WebGPUTextureMemoryAdapter {
  constructor(deviceOrRenderer: any, options?: { width?: number; height?: number; format?: string; bytesPerPixel?: number }); width: number; height: number; format: string; bytesPerPixel: number; byteLength: number; allocationSize: number; stats: any;
  allocate(size: number, usage?: number, label?: string): Promise<any>; upload(handle: any, offset: number, data: ArrayBufferView): Promise<void>; download(handle: any, offset: number, size: number): Promise<Uint8Array>; free(handle: any): Promise<boolean>; createVirtualizer(options?: { budget?: number; residentTiles?: number; keepShadow?: boolean }): GPUMemoryVirtualizer; report(): any; dispose(): Promise<this>;
}

export class PortableShaderProgram {
  constructor(options?: { stage?: "compute" | "vertex" | "fragment"; workgroupSize?: [number, number, number]; entry?: string }); stage: string; resources: any[]; structs: Map<string, any>; entry: any; stats: any;
  addStruct(name: string, fields: Array<{ name: string; type: string }>): this; addResource(name: string, definition: { kind: "uniform" | "storage" | "texture2d" | "storageTexture2d" | "sampler"; type?: string; group?: number; binding: number; access?: string; format?: string }): this; setEntry(definition: { name?: string; parameters?: any[]; returnType?: string; body?: any[] }): this; validate(): true; emit(backend?: "wgsl" | "glsl"): string; report(): any;
}

export class NonlinearNeuralMaterialCodec {
  constructor(options?: { features?: number; hidden?: number; latent?: number }); features: number; hidden: number; latent: number; trained: boolean; parameters: Record<string, Float64Array>; stats: any;
  train(samples: ArrayLike<number>[], options?: { epochs?: number; learningRate?: number }): this; encode(features: ArrayLike<number>): Float32Array; decode(latent: ArrayLike<number>): Float32Array; quantize(latents: ArrayLike<number>[]): { data: Int8Array; scales: Float32Array; count: number; latent: number; nonlinear: boolean }; dequantize(packet: any, index: number): Float32Array; packDecoder(): Float32Array; shader(): string; report(): any;
}
export * from "./LargeWorldOrigin.js";
export * from "./LODRegionGraph.js";
export * from "./WebGPUCompilationManager.js";
export * from "./ResourceLedger.js";
export * from "./SafeGPUResourceRegistry.js";
export * from "./DirtyFrameScheduler.js";
export * from "./AdaptiveRendererRuntime.js";
export * from "./PerceptualAccessibilityFilter.js";
export * from "./PhysicalLightingModel.js";
export * from "./RendererDiagnostics.js";
export * from "./GaussianSplatRenderer.js";
export * from "./GutterFillGenerator.js";

export * from "./SeamStitchGenerator.js";
export * from "./DeprecationRegistry.js";
export * from "./FrameUpdateController.js";
export * from "./SynchronizedFrameTimeline.js";
export * from "./LargeWorldCoordinator.js";
export * from "./IndirectLightingContext.js";
export * from "./ProbeGridBaker.js";
export * from "./NeuralRadianceLightBaker.js";
export * from "./UniversalMaterialBaker.js";
export * from "./AutonomousRenderingDirector.js";
export * from "./RealityCompiler.js";
export * from "./NeuralGeometryCompressor.js";
export * from "./PlanetScalePrecisionSystem.js";
export * from "./TemporalWorldReconstruction.js";
export * from "./HybridRasterPathTracingGraph.js";
export * from "./PhysicsOriginAdapter.js";
export * from "./LegacyMigrationCatalog.js";
export * from "./PersistentPipelineCache.js";
export * from "./LODStreamingController.js";
export * from "./HTMLTextureContent.js";
export * from "./FixedStepScheduler.js";
export * from "./ProbeVolume.js";
export * from "./DynamicProbeEcosystem.js";
export * from "./InfiniteWorldRadianceStreaming.js";
export * from "./HighPrecisionInstances.js";
export * from "./RealTimeDestructionCompiler.js";
export * from "./UnifiedMultiphysicsWorld.js";
export * from "./NeuralCharacterMotionEngine.js";
export * from "./SemanticWorldSystem.js";
export * from "./SelfOptimizingAssetPipeline.js";
export * from "./PersistentSimulationRegions.js";
export * from "./CausalTimeTravel.js";
export * from "./NeuralAudioPropagation.js";
export * from "./ProceduralCivilizationGenerator.js";
export * from "./DeterministicStateSynchronizer.js";
export * from "./LiveSceneCollaboration.js";
export * from "./CollaborationTransport.js";
export * from "./RuntimeContentFabricator.js";
export * from "./AdaptiveNPCMind.js";
export * from "./AutomaticCinematicSystem.js";
export * from "./AutonomousEngineCertificationSuite.js";
export * from "./GPUDrivenEverythingPipeline.js";
export * from "./WorldExecutionPlan.js";
export * from "./WorldSubmissionExecutor.js";
export * from "./StaticMegaBuffer.js";
export * from "./ConservativeVisibilitySystem.js";
export * from "./ParallelWorkerTaskGraph.js";
export * from "./ExactAdaptiveSimulationScheduler.js";
export * from "./IncrementalStateArchive.js";
export * from "./DeterministicIslandScheduler.js";
export * from "./CompiledWorldRuntime.js";
export * from "./VisibilityEvidenceProviders.js";
export * from "./ProductionWorkloadGraph.js";
export * from "./AdaptiveSubsystemOrchestrator.js";
export * from "./RegionSynchronizationSession.js";
export * from "./IncrementalRollbackStore.js";
export * from "./ExecutionOptimizationCertification.js";
export * from "./ProductionWorkerPool.js";
export * from "./ParallelRadixSorter.js";
export class RenderingFallbackPolicy { constructor(options?:any); define(id:string,options?:any):this; eligible(profile?:any):any[]; select(profile?:any,options?:any):any; adapt(metrics?:any,profile?:any):any; plan():any; toJSON():any; report():any; static fromJSON(data:any):RenderingFallbackPolicy; }
export function createStandardRenderingFallbackPolicy(options?:any):RenderingFallbackPolicy;

export * from "./unified-renderer.js";
export * from "./offline-neural.js";
