export class SynchronizedFrameTimeline {
    constructor(options?: { maximumFrames?: number });
    gpuOffset: number;
    calibrate(cpuTime: number, gpuTime: number): number;
    beginFrame(frame: number, cpuTime: number): any;
    addEvent(name: string, start: number, end: number, options?: { source?: "cpu" | "gpu"; category?: string; data?: unknown }): any;
    addCompilation(event: any): any;
    endFrame(cpuTime: number): any;
    ingestFrame(frame: number, cpuStart: number, cpuEnd: number, events: any[]): any;
    snapshot(): any;
    toTrace(): { traceEvents: any[]; displayTimeUnit: string };
}
