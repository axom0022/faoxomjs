export class Texture {
  needsUpdate: boolean; colorSpace: string; flipY: boolean;
  dispose(): void;
}
export class DataTexture extends Texture {
  data: ArrayBufferView | null; width: number; height: number;
  constructor(data: ArrayBufferView | null, width: number, height: number, options?: any);
  setData(data: ArrayBufferView): this;
  setSize(width: number, height: number): this;
}
export class UVTexturePainter {
  width: number; height: number; data: Uint8ClampedArray; mask: Uint8Array; stats: Record<string, number>;
  constructor(width?: number, height?: number, options?: { wrap?: boolean; flipY?: boolean; background?: ArrayLike<number> | any });
  clear(color?: ArrayLike<number> | any, covered?: boolean): this;
  setImage(data: ArrayLike<number>, mask?: ArrayLike<number>): this;
  paintPoint(u: number, v: number, color: ArrayLike<number> | any, options?: { radius?: number; hardness?: number; opacity?: number }): this;
  paintStroke(points: Array<ArrayLike<number> | { u: number; v: number }>, color: ArrayLike<number> | any, options?: { radius?: number; hardness?: number; opacity?: number; spacing?: number }): this;
  rasterizeTriangle(uv0: any, uv1: any, uv2: any, color0: any, color1?: any, color2?: any): this;
  rasterizeGeometry(geometry: any, options?: { color?: any }): this;
  inpaint(iterations?: number, options?: { diagonal?: boolean }): this;
  dilate(iterations?: number, options?: { diagonal?: boolean }): this;
  sample(u: number, v: number, target?: number[]): number[];
  toTexture(options?: any): DataTexture;
  snapshot(): any;
  report(): any;
}
