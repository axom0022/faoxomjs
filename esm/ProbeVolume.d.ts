export interface ProbeVolumeAsset {
    format: "faoxom-probe-volume-1";
    origin: number[];
    spacing: number[];
    dimensions: number[];
    probes: any[];
}

export class ProbeVolume {
    constructor(options?: { origin?: number[]; spacing?: number[]; dimensions?: number[]; probes?: any[]; version?: number });
    origin: number[];
    spacing: number[];
    dimensions: number[];
    probes: any[];
    version: number;
    setBakedData(data: any): this;
    index(x: number, y: number, z: number): number;
    gridPosition(index: number): number[];
    classify(options?: { classifier?: (probe: any, index: number, volume: ProbeVolume) => boolean; minimumHits?: number; minimumMeanDistance?: number }): this;
    relocate(resolver: (position: number[], probe: any, index: number, volume: ProbeVolume) => ArrayLike<number> | { position: ArrayLike<number> } | null | undefined, options?: { maximumOffset?: number }): this;
    pack(): { data: Float32Array; stride: number; dimensions: number[]; origin: number[]; spacing: number[]; version: number };
    sample(position: ArrayLike<number>, normal: ArrayLike<number>, target?: number[]): number[];
    serialize(): ProbeVolumeAsset;
    restore(data: ProbeVolumeAsset): this;
    static fromJSON(data: ProbeVolumeAsset): ProbeVolume;
    static wgsl(): string;
}
