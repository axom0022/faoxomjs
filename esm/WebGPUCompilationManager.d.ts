export class WebGPUCompilationManager {
  maximumEntries: number;
  stats: { requests: number; hits: number; joined: number; compiled: number; failed: number; evicted: number };
  constructor(options?: { maximumEntries?: number; maximumEvents?: number; persistentCache?: any });
  objectId(value: unknown): string | number;
  onEvent(listener: (event: any) => void): () => void;
  rememberDescriptor(key: unknown, descriptor: any): this;
  descriptor(key: unknown): any;
  compile<T>(key: unknown, factory: () => T | Promise<T>): Promise<T>;
  compileRenderer(renderer: any, scene: any, camera: any): Promise<any>;
  compileCompute(renderer: any, node: any): Promise<any>;
  compileMany(entries: Array<{ key: unknown; factory: () => any }>): Promise<any[]>;
  trim(): this;
  invalidate(key?: unknown): this;
  report(): any;
}
