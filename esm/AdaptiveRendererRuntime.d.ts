export interface AdaptiveRendererPolicy {
  minimum: number;
  maximum: number;
  shadowScale: number;
  lightingScale: number;
  streamingScale: number;
  foveation: number;
}
export interface AdaptiveRendererQuality extends AdaptiveRendererPolicy {
  tier: "low" | "mid" | "high";
  resolutionScale: number;
  protectHighFrequency: true;
  reason: string;
}
export class AdaptiveRendererRuntime {
  constructor(renderer: any, options?: any);
  startup(benchmark?: (renderer: any, frame: number) => any): Promise<any>;
  applyTier(tier: "low" | "mid" | "high", reason?: string): this;
  registerTarget(name: string, target: any, apply?: (target: any, quality: AdaptiveRendererQuality, runtime: AdaptiveRendererRuntime) => void): this;
  unregisterTarget(name: string): boolean;
  registerNativeLayer(layer: any): this;
  unregisterNativeLayer(layer: any): boolean;
  resize(width: number, height: number, nativePixelRatio?: number): this;
  beginFrame(): this;
  endFrame(gpuMs?: number): number;
  sample(cpuMs: number, gpuMs?: number): number;
  attach(): this;
  detach(): this;
  report(): any;
  dispose(): this;
}
export function installAdaptiveRendererRuntime(renderer: any, options?: any): AdaptiveRendererRuntime;
