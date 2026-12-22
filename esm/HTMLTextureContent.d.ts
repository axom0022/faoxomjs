export class HTMLTextureContent {
    constructor(options?: { width?: number; height?: number; pixelRatio?: number; background?: string; canvas?: HTMLCanvasElement | OffscreenCanvas });
    width: number;
    height: number;
    pixelRatio: number;
    version: number;
    setSize(width: number, height: number, pixelRatio?: number): this;
    serialize(html: string, css?: string): string;
    update(html: string, css?: string): Promise<any>;
}
