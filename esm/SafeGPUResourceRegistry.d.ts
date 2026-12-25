export interface SafeGPUResourceHandle {
  readonly index: number;
  readonly generation: number;
  readonly type: "buffer" | "texture" | string;
}

export interface SafeGPUBufferDescriptor {
  size: number;
  usage: number;
  mappedAtCreation?: boolean;
  label?: string;
  [key: string]: unknown;
}

export interface SafeGPUTextureDescriptor {
  size: number | [number, number?, number?] | { width: number; height?: number; depthOrArrayLayers?: number };
  format: string;
  usage: number;
  mipLevelCount?: number;
  sampleCount?: number;
  label?: string;
  [key: string]: unknown;
}

export interface SafeGPUDevice {
  limits?: Record<string, number>;
  createBuffer(descriptor: SafeGPUBufferDescriptor): unknown;
  createTexture(descriptor: SafeGPUTextureDescriptor): unknown;
}

export interface SafeGPUResourceRegistryOptions {
  strict?: boolean;
}

export class SafeGPUResourceRegistry {
  constructor(device: SafeGPUDevice, options?: SafeGPUResourceRegistryOptions);
  readonly device: SafeGPUDevice;
  readonly stats: Record<string, number>;
  validateBufferDescriptor(descriptor: SafeGPUBufferDescriptor): SafeGPUBufferDescriptor;
  validateTextureDescriptor(descriptor: SafeGPUTextureDescriptor): SafeGPUTextureDescriptor;
  createBuffer(descriptor: SafeGPUBufferDescriptor): SafeGPUResourceHandle;
  createTexture(descriptor: SafeGPUTextureDescriptor): SafeGPUResourceHandle;
  resource(handle: SafeGPUResourceHandle, type?: string): unknown;
  descriptor(handle: SafeGPUResourceHandle): SafeGPUBufferDescriptor | SafeGPUTextureDescriptor;
  valid(handle: SafeGPUResourceHandle, type?: string): boolean;
  validateBufferRange(handle: SafeGPUResourceHandle, offset?: number, size?: number, alignment?: number): { start: number; end: number; size: number };
  beginScope(label?: string): this;
  accessBuffer(handle: SafeGPUResourceHandle, mode: "read" | "write" | "readwrite", offset?: number, size?: number, alignment?: number): { start: number; end: number; size: number; mode: string };
  barrier(handle?: SafeGPUResourceHandle): this;
  endScope(): { label: string; resources: number };
  release(handle: SafeGPUResourceHandle): boolean;
  retire(handle: SafeGPUResourceHandle, serial?: number): this;
  complete(serial: number): this;
  dispose(): this;
  report(): { live: number; capacity: number; free: number; retired: number; serial: number; activeScope: string | null; stats: Record<string, number> };
}
