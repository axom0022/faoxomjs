export class PersistentPipelineCache {
    constructor(options?: { namespace?: string; version?: number; adapterKey?: string; maximumEntries?: number; storage?: Storage | null });
    load(): this;
    get(key: unknown): any;
    set(key: unknown, descriptor: any): this;
    save(): this;
    invalidate(key?: unknown): this;
    report(): any;
}
