export class ProbeVolume {
    constructor(options?: { origin?: number[]; spacing?: number[]; dimensions?: number[]; probes?: any[] });
    origin: number[];
    spacing: number[];
    dimensions: number[];
    probes: any[];
    version: number;
    setBakedData(data: any): this;
    index(x: number, y: number, z: number): number;
    pack(): any;
    sample(position: ArrayLike<number>, normal: ArrayLike<number>, target?: number[]): number[];
    static wgsl(): string;
}
