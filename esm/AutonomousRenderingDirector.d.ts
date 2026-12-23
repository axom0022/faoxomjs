export class AutonomousRenderingDirector {
    constructor(options?: any);
    register(name: string, system: any): this;
    unregister(name: string): boolean;
    update(metrics: any, context?: any): any;
    connectRenderer(renderer: any): this;
    setQuality(quality: number, context?: any): any;
    snapshot(): any;
    restore(snapshot: any, context?: any): this;
    report(): any;
}
