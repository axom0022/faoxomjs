export class LODStreamingController {
    constructor(graph: any, options?: { loader?: (selection: any, regionId: string) => any; unloader?: (payload: any, entry: any) => any; maximumResident?: number });
    static applyTransition(payload: any, progress: number, direction: number): any;
    update(regionId: string, projectedPixels: number, frame?: number): Promise<{ selection: any; payload: any; previousPayload: any; transition: { incoming: number; outgoing: number }; loaded: boolean }>;
    trim(): Promise<this>;
    invalidate(regionId?: string): this;
    report(): any;
}
