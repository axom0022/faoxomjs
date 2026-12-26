export class WebGLRenderTarget {
  width: number;
  height: number;
  texture: unknown;
  constructor(width?: number, height?: number, options?: Record<string, unknown>);
  setSize(width: number, height: number): this;
  dispose(): void;
}

export class WebGLRenderer {
  compiledWorldRuntime: any;
  canvas: HTMLCanvasElement;
  domElement: HTMLCanvasElement;
  width: number;
  height: number;
  constructor(options?: {
    canvas?: HTMLCanvasElement;
    antialias?: boolean;
    alpha?: boolean;
    depth?: boolean;
    stencil?: boolean;
    preserveDrawingBuffer?: boolean;
    powerPreference?: WebGLPowerPreference;
    maxShaderDiagnostics?: number;
    onShaderDiagnostic?: (diagnostic: { phase: string; type: string; log: string; source: string; frame: number }, renderer: WebGLRenderer) => void;
    [key: string]: unknown;
  });
  setSize(width: number, height: number, updateStyle?: boolean): this;
  frameAutoUpdate: boolean;
  highPrecisionWorld: boolean;
  shaderDiagnostics: Array<{ phase: string; type: string; log: string; source: string; frame: number }>;
  updateFrame(timestamp?: number, context?: unknown): unknown;
  render(scene: unknown, camera: unknown): unknown;
  setRenderTarget(target: WebGLRenderTarget | null): this;
  dispose(): void;
}

export class WebGPURenderer {
  compiledWorldRuntime: any;
  canvas: HTMLCanvasElement;
  domElement: HTMLCanvasElement;
  device?: unknown;
  constructor(options?: {
    canvas?: HTMLCanvasElement;
    antialias?: boolean;
    alpha?: boolean;
    powerPreference?: "low-power" | "high-performance";
    [key: string]: unknown;
  });
  init(): Promise<this>;
  setSize(width: number, height: number, updateStyle?: boolean): this;
  frameAutoUpdate: boolean;
  highPrecisionWorld: boolean;
  probeVolume: unknown;
  setProbeVolume(volume: unknown): this;
  updateFrame(timestamp?: number, context?: unknown): unknown;
  getVertexFormat(attribute: unknown): string;
  getVertexBufferLayout(attribute: any, shaderLocation?: number, stepMode?: "vertex" | "instance"): unknown;
  render(scene: unknown, camera: unknown): unknown;
  dispose(): void;
}

export class ExecutionCostModel {
  constructor(options?: { capacity?: number; sampleRate?: number; alpha?: number; measurementBudgetMs?: number; hysteresis?: number; confidenceSamples?: number; metrics?: string[] });
  register(name: string): number;
  beginFrame(frame?: number): boolean;
  endFrame(work?: number, saved?: number): number;
  begin(): number;
  end(name: string, start: number, work?: number, saved?: number): number;
  observe(name: string, value: number, work?: number, saved?: number): number;
  counter(name: string, work?: number, saved?: number): this;
  predict(name: string, units?: number): number;
  confidence(name: string): number;
  choose(lanes: Array<{ name: string; cost: number; confidence?: number }>, fallback?: string): string;
  metric(name: string, target?: any): any;
  reset(): this;
  report(): any;
}

export class HardwareTierProfiler {
  constructor(options?: { frames?: number; lowThreshold?: number; highThreshold?: number });
  profile(renderer: any, benchmark?: (renderer: any, frame: number) => void | Promise<void>): Promise<{ tier: "low" | "mid" | "high"; score: number; benchmarkMs: number; samples: number[]; capabilities: any }>;
  report(): any;
}
export class DynamicResolutionScaler {
  constructor(renderer?: any, options?: { targetFps?: number; minimum?: number; maximum?: number; scale?: number; kp?: number; ki?: number; kd?: number; alpha?: number; deadband?: number; maximumStep?: number; integralLimit?: number; interval?: number; enabled?: boolean; onChange?: (scale: number, reason: string, controller: DynamicResolutionScaler) => void });
  sample(frameMs: number, gpuMs?: number): number;
  setScale(scale: number, reason?: string): this;
  setEnabled(enabled: boolean): this;
  reset(): this;
  report(): any;
}
