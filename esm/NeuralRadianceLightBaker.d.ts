import { ProbeGridBaker } from "./ProbeGridBaker.js";
import { ProbeVolume } from "./ProbeVolume.js";

export class NeuralRadianceLightBaker {
    constructor(options?: { hiddenSize?: number; learningRate?: number; epochs?: number; seed?: number; probeBaker?: ProbeGridBaker; raysPerProbe?: number; maximumBounces?: number; batchSize?: number });
    hiddenSize: number;
    learningRate: number;
    epochs: number;
    probeBaker: ProbeGridBaker;
    volume: ProbeVolume | null;
    network: any;
    bounds: any;
    stats: any;
    initializeNetwork(): any;
    features(position: ArrayLike<number>, normal: ArrayLike<number>): Float32Array;
    train(samples: any[], options?: any): { samples: number; epochs: number; loss: number };
    denoise(volume: ProbeVolume, iterations: number): ProbeVolume;
    bake(options: any): Promise<any>;
    predict(position: ArrayLike<number>, normal: ArrayLike<number>, target?: Float32Array): Float32Array;
    bakeLightmap(surfels: any[], options?: any): { data: Float32Array; width: number; height: number; channels: number };
    serialize(): any;
    restore(asset: any): this;
}
