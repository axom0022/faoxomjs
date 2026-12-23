export class InfiniteWorldRadianceStreaming {
    constructor(options?: { loader?: Function; unloader?: Function; maximumResidentRegions?: number; maximumResidentBytes?: number; loadRadius?: number; prefetchRadius?: number });
    loader: Function | null;
    unloader: Function | null;
    regions: Map<any, any>;
    resident: Map<any, any>;
    pending: Map<any, any>;
    defineRegion(id: any, descriptor: any): this;
    desired(position: ArrayLike<number>, radius?: number): any[];
    load(id: any, options?: any): Promise<any>;
    cancel(id: any): boolean;
    unload(id: any): Promise<boolean>;
    residentBytes(): number;
    trim(protectedIds?: Set<any>): Promise<this>;
    update(position: ArrayLike<number>, options?: any): Promise<any>;
    sample(position: ArrayLike<number>, normal: ArrayLike<number>, target?: number[]): number[];
    manifest(): any;
    restoreManifest(manifest: any): this;
    report(): any;
}
