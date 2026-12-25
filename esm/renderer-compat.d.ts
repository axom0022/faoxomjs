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
    [key: string]: unknown;
  });
  setSize(width: number, height: number, updateStyle?: boolean): this;
  frameAutoUpdate: boolean;
  highPrecisionWorld: boolean;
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
