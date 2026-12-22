export interface SeamStitchResult {
    groups: number[][];
    pairs: [number, number][];
    vertices: number;
}
export class SeamStitchGenerator {
    constructor(options?: { positionTolerance?: number; uvTolerance?: number });
    positionTolerance: number;
    uvTolerance: number;
    generate(geometry: any, options?: { positionTolerance?: number; uvTolerance?: number }): SeamStitchResult;
    stitchAttribute<T>(attribute: T, seams: SeamStitchResult | number[][]): T;
}
