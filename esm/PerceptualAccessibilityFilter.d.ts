export type PerceptualAccessibilityMode = "normal" | "protanopia" | "deuteranopia" | "tritanopia" | "achromatopsia";
export class PerceptualAccessibilityFilter {
  constructor(options?: { mode?: PerceptualAccessibilityMode; strength?: number; contrast?: number; brightness?: number });
  mode: PerceptualAccessibilityMode;
  matrix: Float32Array;
  setMode(mode: PerceptualAccessibilityMode, strength?: number): this;
  setContrast(contrast: number, brightness?: number): this;
  applyRGB(input: ArrayLike<number> | { r: number; g: number; b: number }, target?: Float32Array): Float32Array;
  applyPixels(input: Uint8Array | Uint8ClampedArray, target?: Uint8Array | Uint8ClampedArray): Uint8Array | Uint8ClampedArray;
  uniforms(): { matrix: Float32Array; contrast: number; brightness: number; enabled: boolean };
  glsl(): string;
  wgsl(): string;
  preferences(): { reducedMotion: boolean; highContrast: boolean };
  report(): any;
}
export const perceptualmatrices: Readonly<Record<PerceptualAccessibilityMode, readonly number[]>>;
