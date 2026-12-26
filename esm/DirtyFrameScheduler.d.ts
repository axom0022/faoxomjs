export interface DirtyFrameSchedulerOptions {
  scene?: unknown;
  camera?: unknown;
  render?: (renderer: any, scene: unknown, camera: unknown, time: number, reasons: number) => void;
  requestFrame?: (callback: (time: number) => void) => any;
  cancelFrame?: (handle: any) => void;
}

export class DirtyFrameScheduler {
  constructor(renderer: { render(scene: unknown, camera: unknown): unknown }, options?: DirtyFrameSchedulerOptions);
  readonly stats: Record<string, number>;
  setScene(scene: unknown, camera: unknown): this;
  setContinuous(enabled: boolean): this;
  start(): this;
  stop(): this;
  markDirty(reason?: number): this;
  schedule(): this;
  tick(time?: number): boolean;
  renderNow(time?: number): boolean;
  dispose(): this;
  report(): any;
}

export function installDirtyFrameScheduler(renderer: { render(scene: unknown, camera: unknown): unknown; [key: string]: any }, options?: DirtyFrameSchedulerOptions): DirtyFrameScheduler;
