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
