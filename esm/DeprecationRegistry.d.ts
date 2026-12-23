export class DeprecationRegistry {
    constructor(options?: { version?: string; maximumEvents?: number; oncePerCallsite?: boolean; captureStack?: boolean });
    version: string;
    register(name: string, options?: { replacement?: string; since?: string; removeIn?: string; message?: string }): this;
    use(name: string, data?: unknown): unknown;
    wrap<T extends (...args: any[]) => any>(name: string, replacement: T): T;
    onWarning(listener: (event: any) => void): () => void;
    report(): any;
    clear(): this;
}
