export { WebGLRenderer, WebGLRenderTarget, FaoxomRenderer, RendererPluginRegistry, defineRendererPlugin } from "faoxomjs-renderer";
export { WebGPURenderer } from "faoxomjs-renderer/webgpu";
export * from "./BackendFeatureFactory.js";
export * from "./DynamicWorkloadCoordinator.js";
export declare class GPUDrivenWorldPipeline { constructor(deviceOrRenderer: unknown, options?: Record<string, unknown>); motionPadding: number; setMotionPadding(options?: { objectVelocity?: number; maximumObjectVelocity?: number; cameraAngularVelocity?: number; deltaTime?: number; sceneRadius?: number; maximumDistance?: number }): this; resetOcclusionHistory(): this; report(): Record<string, unknown>; dispose(): this; }
