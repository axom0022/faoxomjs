export class CompiledWorldRuntime { constructor(renderer: any, options?: any); prepare(scene: any, camera: any): any; attach(): this; detach(): this; invalidate(object?: any): this; report(): any; }
export function installCompiledWorldRuntime(renderer: any, options?: any): CompiledWorldRuntime;
