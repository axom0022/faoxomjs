export interface WebGLRenderTarget {
  width: number;
  height: number;
  texture: unknown;
  setSize(width: number, height: number): unknown;
  dispose(): void;
}

export interface WebGLRenderer {
  canvas?: HTMLCanvasElement;
  domElement?: HTMLCanvasElement;
  width?: number;
  height?: number;
  setSize(width: number, height: number, updateStyle?: boolean): unknown;
  render(scene: unknown, camera: unknown): unknown;
  setRenderTarget?(target: WebGLRenderTarget | null): unknown;
  dispose(): void;
}

export interface WebGPURenderer {
  canvas?: HTMLCanvasElement;
  domElement?: HTMLCanvasElement;
  device?: unknown;
  init(): Promise<unknown>;
  setSize(width: number, height: number, updateStyle?: boolean): unknown;
  render(scene: unknown, camera: unknown): unknown;
  dispose(): void;
}
