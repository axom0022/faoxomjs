export interface WebGPUShaderDiagnostic { key: string; type: string; message: string; lineNum: number; linePos: number; offset: number; length: number; }
export class WebGPUCompilationManager {
  maximumEntries: number;
  diagnostics: WebGPUShaderDiagnostic[];
  stats: { requests: number; hits: number; joined: number; compiled: number; failed: number; evicted: number };
  constructor(options?: { maximumEntries?: number; maximumEvents?: number; maximumDiagnostics?: number; persistentCache?: any });
  objectId(value: unknown): string | number;
  onEvent(listener: (event: any) => void): () => void;
  rememberDescriptor(key: unknown, descriptor: any): this;
  descriptor(key: unknown): any;
  compile<T>(key: unknown, factory: () => T | Promise<T>): Promise<T>;
  compileRenderer(renderer: any, scene: any, camera: any): Promise<any>;
  compileCompute(renderer: any, node: any): Promise<any>;
  compileMany(entries: Array<{ key: unknown; factory: () => any }>): Promise<any[]>;
  createShaderModule(device: any, key: unknown, descriptor: { code: string; [key: string]: any }): Promise<any>;
  createRenderPipeline(device: any, key: unknown, descriptor: any): Promise<any>;
  createComputePipeline(device: any, key: unknown, descriptor: any): Promise<any>;
  warmup(entries: Array<{ kind: "shader" | "render" | "compute"; device: any; key: unknown; descriptor: any }>): Promise<any[]>;
  assertReady(keys: unknown[]): true;
  trim(): this;
  invalidate(key?: unknown): this;
  report(): any;
}
