export interface WorldExecutionTypedData {
  transforms: Float32Array;
  bounds: Float32Array;
  importance: Float32Array;
  flags: Uint32Array;
  signatures: Uint32Array;
  lod: Int32Array;
  count: number;
}

export class WorldExecutionPlan {
  constructor(options?: any);
  readonly records: any[];
  compile(world: any): this;
  update(id: any, changes: any): boolean;
  setVisibility(recordOrIndex: any, visible: boolean, lod?: any): any;
  typed(): WorldExecutionTypedData;
  flush(upload: Function): number;
  addDependency(task: string, dependency: string): this;
  executionOrder(tasks?: string[]): string[];
  executeSmall(callback: Function, context?: any): any;
  snapshot(): any;
  report(): any;
}
