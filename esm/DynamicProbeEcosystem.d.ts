import { ProbeVolume } from "./ProbeVolume.js";

export class DynamicProbeEcosystem {
    constructor(options?: { maximumProbes?: number; minimumSpacing?: number });
    maximumProbes: number;
    minimumSpacing: number;
    volumes: Map<any, any>;
    dirtyRegions: Set<any>;
    stats: any;
    addRegion(id: any, volume: ProbeVolume | any, options?: any): ProbeVolume;
    removeRegion(id: any): boolean;
    totalProbes(): number;
    spawn(regionId: any, probe: any): number;
    classify(regionId: any, options?: any): ProbeVolume;
    relocate(regionId: any, resolver: Function, options?: any): ProbeVolume;
    split(regionId: any, index: number, options?: any): number[];
    merge(regionId: any, indices: number[]): number;
    update(position: ArrayLike<number>, options?: any): any;
    trim(required?: number): this;
    consumeDirty(): any[];
    serialize(): any;
    restore(asset: any): this;
    report(): any;
}
