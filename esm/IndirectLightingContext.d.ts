export class IndirectLightingContext {
    constructor(options?: { diffuse?: any; specular?: any; fallback?: ArrayLike<number> });
    version: number;
    setDiffuse(provider: any): this;
    setSpecular(provider: any): this;
    evaluateDiffuse(state?: any, target?: number[]): number[];
    evaluateSpecular(state?: any, target?: number[]): number[];
    static wgslBindings(group?: number, diffuseBinding?: number, specularBinding?: number): string;
}
