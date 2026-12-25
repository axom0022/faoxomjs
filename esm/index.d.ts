export declare const VERSION: "v10";

export * from "./math.js";
export * from "./core.js";
export * from "./geometry.js";
export * from "./materials.js";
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
export { DynamicResolutionScaler, ExecutionCostModel, HardwareTierProfiler, WebGLRenderer, WebGPURenderer, WebGLRenderTarget } from "./renderer-compat.js";
export { SafeGPUResourceRegistry } from "./SafeGPUResourceRegistry.js";
export type { SafeGPUResourceHandle, SafeGPUResourceRegistryOptions } from "./SafeGPUResourceRegistry.js";
export { DirtyFrameScheduler, installDirtyFrameScheduler } from "./DirtyFrameScheduler.js";
export type { DirtyFrameSchedulerOptions } from "./DirtyFrameScheduler.js";
export { AdaptiveRendererRuntime, installAdaptiveRendererRuntime } from "./AdaptiveRendererRuntime.js";
export type { AdaptiveRendererPolicy, AdaptiveRendererQuality } from "./AdaptiveRendererRuntime.js";
export { WorldSubmissionExecutor } from "./WorldSubmissionExecutor.js";
export type { WorldSubmissionExecutorOptions } from "./WorldSubmissionExecutor.js";

export { BufferAttribute } from "./core.js";
export { MegaGeometry } from "./geometry.js";
