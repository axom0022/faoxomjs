export function stableRealityValue(value: any): string;
export function realityCompilerHash(value: any): string;
export class RealityCompiler {
    constructor(options?: any);
    register(name: string, definition: any): this;
    unregister(name: string): boolean;
    order(requested: string[]): any[];
    compile(world: any, options?: any): Promise<any>;
    installProductionStages(adapters?: any): this;
    compileWorldExecutionPlan(world: any, plan: any, options?: any): Promise<any>;
    invalidate(stageName?: string): this;
    manifest(artifact: any): any;
    report(): any;
}
