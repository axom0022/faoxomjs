export class ProductionWorkerPool {
  constructor(options?: any);
  readonly size: number;
  integratePhysics(state: Float32Array, delta: number, gravity?: ArrayLike<number>): Promise<any>;
  sampleAnimation(values: Float32Array, output: Float32Array, alpha: number): Promise<any>;
  scoreImportance(positions: Float32Array, observer: ArrayLike<number>, scores: Float32Array, radius?: number): Promise<any>;
  sortPairs(keys: Uint32Array, values: Uint32Array): Promise<{ keys: Uint32Array; values: Uint32Array }>;
  terminate(): void;
}
