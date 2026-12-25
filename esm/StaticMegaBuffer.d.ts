export interface StaticMegaBufferHandle { slot: number; generation: number; }
export interface StaticMegaBufferRange { id: string; vertexOffset: number; vertexLength: number; indexOffset: number; indexLength: number; metadata: any; }
export class StaticMegaBuffer {
  constructor(options?: { alignment?: number; maximumBytes?: number; vertexBytes?: number; indexBytes?: number });
  add(id: string | number, vertexData: ArrayBuffer | ArrayBufferView, indexData: ArrayBuffer | ArrayBufferView, metadata?: any): StaticMegaBufferHandle;
  get(handle: StaticMegaBufferHandle): StaticMegaBufferRange;
  update(handle: StaticMegaBufferHandle, vertexData: ArrayBuffer | ArrayBufferView, indexData: ArrayBuffer | ArrayBufferView, metadata?: any): StaticMegaBufferHandle;
  remove(handle: StaticMegaBufferHandle): boolean;
  compact(): this;
  usage(): { vertexUsed: number; indexUsed: number; vertexCapacity: number; indexCapacity: number; totalUsed: number; totalCapacity: number; fragmentation: number };
  upload(deviceOrWebGL2Context: any): { vertex: any; index: any };
  report(): any;
  dispose(): this;
}
