export class LargeWorldCoordinator {
    constructor(origin: any, options?: { failFast?: boolean });
    register(name: string, adapter: any): this;
    unregister(name: string): this;
    applyShift(event: any): any;
    report(): any;
    dispose(): this;
}
