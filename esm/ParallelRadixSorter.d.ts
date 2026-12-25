export class ParallelRadixSorter {
  constructor(options?: { pool?: any; workers?: number; minimumParallel?: number });
  sort(keys: Uint32Array, values?: Uint32Array): Promise<{ keys: Uint32Array; values: Uint32Array }>;
  sortRecords<T>(records: T[], key: (record: T, index: number) => number): Promise<T[]>;
  dispose(): this;
  report(): any;
}
