export const PHYSICS_RUNNER_KINDS: readonly ["native", "threaded-wasm", "browser", "node", "correctness", "memory", "endurance"];
export const PHYSICS_ENDURANCE_PROFILES: Readonly<{ oneHour: 3600000; eightHours: 28800000; twentyFourHours: 86400000 }>;
export interface PhysicsRunnerResult { kind: string; name: string; ok: boolean; unavailable?: boolean; reason?: string; durationMs?: number; evidence?: any; error?: string }
export class PhysicsExecutionRunner { kind: string; name: string; available: boolean; constructor(kind: string, options?: { name?: string; available?: boolean; reason?: string; execute?: (context: any, options: any) => any | Promise<any> }); run(context?: any): Promise<PhysicsRunnerResult> }
export class NativePhysicsRunner extends PhysicsExecutionRunner { constructor(options?: any) }
export class ThreadedWasmPhysicsRunner extends PhysicsExecutionRunner { constructor(options?: any) }
export class BrowserPhysicsRunner extends PhysicsExecutionRunner { constructor(options?: any) }
export class NodePhysicsRunner extends PhysicsExecutionRunner { constructor(options?: any) }
export class PhysicsCorrectnessRunner extends PhysicsExecutionRunner { constructor(options?: { name?: string; maximumError?: number; cases?: Array<{ name?: string; maximumError?: number; run(context: any, definition: any): any | Promise<any> }> }); run(context?: any): Promise<any> }
export class PhysicsMemoryRunner extends PhysicsExecutionRunner { constructor(options?: { name?: string; iterations?: number; maximumGrowthBytes?: number; sample?: (context: any) => any | Promise<any>; operation?: (context: any, iteration: number) => any | Promise<any> }); run(context?: any): Promise<any> }
export class PhysicsEnduranceRunner extends PhysicsExecutionRunner { constructor(options?: { name?: string; durationMs?: number; maximumErrors?: number; maximumP99Ms?: number; maximumTimingSamples?: number; sampleEvery?: number; maximumTelemetrySamples?: number; step?: (context: any, step: number) => any | Promise<any>; sample?: (context: any, step: number) => any | Promise<any> }); run(context?: any): Promise<any> }
export class PhysicsExecutionMatrix { constructor(options?: any); add(runner: PhysicsExecutionRunner): this; missing(): string[]; run(context?: any): Promise<Record<string, any> & { version: "v10"; ok: boolean; passed: number; failed: number; unavailable: number }> }
