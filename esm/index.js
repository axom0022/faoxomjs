export const VERSION = "v10";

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

export { WebGLRenderer } from "../src/renderers/WebGLRenderer.js";
export { WebGPURenderer } from "../src/renderers/WebGPURenderer.js";
export { WebGLRenderTarget } from "../src/renderers/WebGLRenderTarget.js";
export { SafeGPUResourceRegistry } from "../src/renderers/SafeGPUResourceRegistry.js";
export { DirtyFrameScheduler, installDirtyFrameScheduler } from "../src/renderers/DirtyFrameScheduler.js";
export { PerceptualAccessibilityFilter, perceptualmatrices } from "../src/renderers/PerceptualAccessibilityFilter.js";
export { AdaptiveRendererRuntime, installAdaptiveRendererRuntime } from "../src/renderers/AdaptiveRendererRuntime.js";
export { WorldSubmissionExecutor } from "../src/renderers/WorldSubmissionExecutor.js";
export { StaticMegaBuffer } from "../src/renderers/StaticMegaBuffer.js";
export { BufferAttribute } from "./core.js";
export { MegaGeometry } from "./geometry.js";
