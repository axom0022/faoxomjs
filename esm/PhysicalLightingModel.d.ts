export class PhysicalLightingModel {
  static multiBounceAO(visibility: number, albedo: ArrayLike<number> | { r: number; g: number; b: number }, target?: number[]): number[];
  static specularOcclusion(normalView: number, visibility: number, roughness: number): number;
  static energyCompensation(fresnel: ArrayLike<number> | { r: number; g: number; b: number }, roughness: number, target?: number[]): number[];
  static wgsl(): string;
  static glsl(): string;
}
