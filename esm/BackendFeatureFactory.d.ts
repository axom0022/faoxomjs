export interface BackendProfile { backend: "webgpu" | "webgl2" | "webgl" | "cpu"; tier: string; features: Record<string, boolean>; policy: { action: string; disable: string[]; reason?: string }; renderer: unknown; }
export declare const DEFAULT_FEATURE_TIERS: Readonly<Record<string, Readonly<Record<string, boolean>>>>;
export declare class CPURendererFallback { constructor(options?: { canvas?: unknown }); backend: "cpu"; render(scene: unknown, camera: unknown): this; resize(width: number, height: number): this; dispose(): void; }
export declare class BackendFeatureFactory { constructor(options?: Record<string, unknown>); create(options?: Record<string, unknown>): Promise<BackendProfile>; report(): { attempts: Array<Record<string, unknown>>; policyRules: number }; }
