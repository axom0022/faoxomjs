export class LODStreamingController {
    constructor(graph: any, options?: { loader?: (selection: any, regionId: string) => any; unloader?: (payload: any, entry: any) => any; maximumResident?: number });
    update(regionId: string, projectedPixels: number, frame?: number): Promise<any>;
    trim(): Promise<this>;
    invalidate(regionId?: string): this;
    report(): any;
}
