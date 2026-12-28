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
export { SafeGPUResourceRegistry } from "../src/renderers/SafeGPUResourceRegistry.js";
export { DirtyFrameScheduler, installDirtyFrameScheduler } from "../src/renderers/DirtyFrameScheduler.js";
export { PerceptualAccessibilityFilter, perceptualmatrices } from "../src/renderers/PerceptualAccessibilityFilter.js";
export { AdaptiveRendererRuntime, installAdaptiveRendererRuntime } from "../src/renderers/AdaptiveRendererRuntime.js";
export { WorldSubmissionExecutor } from "../src/renderers/WorldSubmissionExecutor.js";
export { MobileInstanceBatcher } from "../src/renderers/MobileInstanceBatcher.js";
export { StaticMegaBuffer } from "../src/renderers/StaticMegaBuffer.js";
export { BufferAttribute } from "./core.js";
export { MegaGeometry } from "./geometry.js";
