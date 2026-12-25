import { WorldExecutionPlan } from "./WorldExecutionPlan.js";
export interface WorldSubmissionExecutorOptions {
  renderer?: any;
  device?: any;
  gl?: any;
  backend?: "cpu" | "webgl2" | "webgpu";
  sorter?: { sort(keys: Uint32Array, values: Uint32Array): Promise<{ keys: Uint32Array; values: Uint32Array }> };
  resolve?: (record: any, executor: WorldSubmissionExecutor) => any;
  draw?: (record: any, resolved: any, context: any, executor: WorldSubmissionExecutor) => void;
  visibleOnly?: boolean;
}
export class WorldSubmissionExecutor {
  constructor(options?: WorldSubmissionExecutorOptions);
  backend: "cpu" | "webgl2" | "webgpu";
  build(plan: WorldExecutionPlan): Promise<this>;
  execute(context?: any): number;
  report(): any;
  dispose(): this;
}
