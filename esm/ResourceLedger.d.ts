export class ResourceLedger {
    static formatBytesPerPixel(zatsc: any): any;
    static isBlockCompressed(zatsa: any): boolean;
    static textureByteSize(zatsa: any): number;
    constructor(zatsa: any);
    label: any;
    enabled: boolean;
    captureCreators: boolean;
    budgets: Record<string, number>;
    _resources: Map<any, any>;
    _live: {
        buffer: number;
        texture: number;
        shaderModule: number;
        renderPipeline: number;
        computePipeline: number;
        bindGroup: number;
        sampler: number;
    };
    _liveBytes: {
        buffer: number;
        texture: number;
        shaderModule: number;
        renderPipeline: number;
        computePipeline: number;
        bindGroup: number;
        sampler: number;
    };
    _created: {
        buffer: number;
        texture: number;
        shaderModule: number;
        renderPipeline: number;
        computePipeline: number;
        bindGroup: number;
        sampler: number;
    };
    _destroyed: {
        buffer: number;
        texture: number;
        shaderModule: number;
        renderPipeline: number;
        computePipeline: number;
        bindGroup: number;
        sampler: number;
    };
    _deviceProxy: any;
    _disposed: boolean;
    stats: {
        created: number;
        destroyed: number;
        leaked: number;
        totalBytesCreated: number;
    };
    track(zatsa: any, zatsb: any, zatsc: any): any;
    _watchDestroy(zatsa: any): void;
    forget(zatsa: any): boolean;
    attach(zatsa: any): any;
    attachRenderer(zatsa: any): this;
    setBudget(type: string, bytes: number | null): this;
    creatorReport(): Array<{ creator: string; count: number; bytes: number; types: Record<string, number> }>;
    budgetWarnings(): Array<{ type: string; used: number; budget: number; over: number; ratio: number }>;
    snapshot(): {
        live: {};
        bytes: {};
        totalBytes: number;
        created: {
            buffer: number;
            texture: number;
            shaderModule: number;
            renderPipeline: number;
            computePipeline: number;
            bindGroup: number;
            sampler: number;
        };
        destroyed: {
            buffer: number;
            texture: number;
            shaderModule: number;
            renderPipeline: number;
            computePipeline: number;
            bindGroup: number;
            sampler: number;
        };
        tracked: number;
        stats: {
            created: number;
            destroyed: number;
            totalBytesCreated: number;
        };
    };
    leakReport(): {
        count: number;
        bytes: number;
        leaks: any[];
    };
    dispose(): {
        count: number;
        bytes: number;
        leaks: any[];
    };
}
