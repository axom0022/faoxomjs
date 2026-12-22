export class ProbeGridBaker {
    constructor(options?: { raysPerProbe?: number; maximumBounces?: number; seed?: number });
    raysPerProbe: number;
    maximumBounces: number;
    directions(count?: number): Float32Array;
    bake(probes: any[], trace: (position: any, direction: number[], context: any) => any | Promise<any>, options?: { raysPerProbe?: number }): Promise<any>;
}
