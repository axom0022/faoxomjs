export class FrameUpdateController {
    constructor(options?: { frameAutoUpdate?: boolean; maximumDelta?: number });
    frameAutoUpdate: boolean;
    frame: number;
    time: number;
    delta: number;
    add(system: any, priority?: number): this;
    remove(system: any): this;
    updateFrame(timestamp?: number, context?: unknown): any;
    beforeRender(timestamp?: number, context?: unknown): any;
    reset(timestamp?: number): this;
}
