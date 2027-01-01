export declare const VERSION: "v10";

export * from "./math.js";
export * from "./core.js";
export * from "./geometry.js";
export * from "./materials.js";
export * from "./material-graph.js";
export * from "./modeling.js";
export * from "./textures.js";
export * from "./lighting.js";
export * from "./physics.js";
export * from "./loaders.js";
export * from "./audio.js";
export * from "./animation.js";
export * from "./xr.js";
export * from "./react.js";
export * from "./controls.js";
export * from "./runtime.js";
export * from "./world.js";
export { DynamicResolutionScaler, ExecutionCostModel, HardwareTierProfiler } from "./renderer-compat.js";
export {
  FaoxomRenderer, RendererPluginRegistry, defineRendererPlugin,
  WebGLRenderer, WebGLRenderTarget, ShaderChunk, resolveShaderIncludes,
  ACESFilmicToneMapping, AdditiveBlending, BackSide, BasicMaterial, Bone,
  BoxGeometry, Camera, Color, CubeTexture, DepthTexture, DirectionalLight,
  DoubleSide, FrontSide, Group, InstancedMesh, Light, Line, LineBasicMaterial,
  LineLoop, LineMaterial, LineSegments, LOD, Material, Matrix3, Matrix4, Mesh,
  MultiplyBlending, NormalBlending, Object3D, OrthographicCamera,
  PerspectiveCamera, Points, PointsMaterial, Quaternion, Raycaster,
  ReinhardToneMapping, Scene, ShaderMaterial, Sprite, SRGBColorSpace,
  SubtractiveBlending, Texture, Vector2, Vector3, Vector4
} from "faoxomjs-renderer";
export { WebGPURenderer } from "faoxomjs-renderer/webgpu";
export { SafeGPUResourceRegistry } from "./SafeGPUResourceRegistry.js";
export type { SafeGPUResourceHandle, SafeGPUResourceRegistryOptions } from "./SafeGPUResourceRegistry.js";
export { DirtyFrameScheduler, installDirtyFrameScheduler } from "./DirtyFrameScheduler.js";
export type { DirtyFrameSchedulerOptions } from "./DirtyFrameScheduler.js";
export { PerceptualAccessibilityFilter, perceptualmatrices } from "./PerceptualAccessibilityFilter.js";
export type { PerceptualAccessibilityMode } from "./PerceptualAccessibilityFilter.js";
export { AdaptiveRendererRuntime, installAdaptiveRendererRuntime } from "./AdaptiveRendererRuntime.js";
export type { AdaptiveRendererPolicy, AdaptiveRendererQuality } from "./AdaptiveRendererRuntime.js";
export { WorldSubmissionExecutor } from "./WorldSubmissionExecutor.js";
export { MobileInstanceBatcher } from "./mobile.js";
export type { WorldSubmissionExecutorOptions } from "./WorldSubmissionExecutor.js";
export { StaticMegaBuffer } from "./StaticMegaBuffer.js";
export type { StaticMegaBufferHandle, StaticMegaBufferRange } from "./StaticMegaBuffer.js";

export { BufferAttribute } from "./core.js";
export { MegaGeometry } from "./geometry.js";
export * from "./kernel.js";
export * from "./BackendFeatureFactory.js";
export * from "./DynamicWorkloadCoordinator.js";
export * from "./RawGLBCompiler.js";
