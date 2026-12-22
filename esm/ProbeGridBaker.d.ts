export interface BakedProbe {
    position: any;
    irradiance: number[];
    sphericalHarmonics: Float32Array;
    visibility: { meanDistance: number; meanSquaredDistance: number; hits: number; rays: number };
    samples: number;
}
export class ProbeGridBaker {
    constructor(options?: { raysPerProbe?: number; maximumBounces?: number; seed?: number; batchSize?: number });
    raysPerProbe: number;
    maximumBounces: number;
    batchSize: number;
    directions(count?: number): Float32Array;
    basis(direction: ArrayLike<number>): number[];
    invalidate(index?: number): this;
    bakeProbe(position: any, probeIndex: number, trace: Function, directions: Float32Array, options: any): Promise<BakedProbe>;
    bake(probes: any[], trace: (position: any, direction: number[], context: any) => any | Promise<any>, options?: { raysPerProbe?: number; start?: number; count?: number; signal?: AbortSignal; onProgress?: Function }): Promise<{ version: 2; raysPerProbe: number; maximumBounces: number; probes: BakedProbe[] }>;
    bakeIncremental(probes: any[], trace: Function, options?: { raysPerProbe?: number; batchSize?: number; signal?: AbortSignal; onProgress?: Function; yield?: Function }): Promise<{ version: 2; raysPerProbe: number; maximumBounces: number; probes: BakedProbe[] }>;
}
