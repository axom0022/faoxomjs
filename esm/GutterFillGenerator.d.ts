export interface GutterFillResult<T extends ArrayBufferView = ArrayBufferView> {
    data: T;
    mask: Uint8Array;
    width: number;
    height: number;
    channels: number;
}
export class GutterFillGenerator {
    constructor(options?: { radius?: number; diagonal?: boolean });
    radius: number;
    diagonal: boolean;
    generate<T extends ArrayBufferView & ArrayLike<number>>(source: T, width: number, height: number, options?: { channels?: number; radius?: number; diagonal?: boolean; mask?: ArrayLike<number> }): GutterFillResult<T>;
}
