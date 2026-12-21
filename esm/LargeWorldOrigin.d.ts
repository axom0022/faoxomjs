export interface LargeWorldVector { x: number; y: number; z: number }
export class LargeWorldOrigin {
  origin: Float64Array;
  threshold: number;
  granularity: number;
  shifts: number;
  constructor(options?: { origin?: LargeWorldVector | ArrayLike<number>; threshold?: number; granularity?: number });
  setOrigin(value: LargeWorldVector | ArrayLike<number>): this;
  register(target: any): this;
  unregister(target: any): this;
  onShift(listener: (offset: LargeWorldVector, origin: Float64Array, manager: LargeWorldOrigin) => void): this;
  offShift(listener: Function): this;
  globalToLocal(value: LargeWorldVector | ArrayLike<number>, target?: LargeWorldVector): LargeWorldVector;
  localToGlobal(value: LargeWorldVector | ArrayLike<number>, target?: LargeWorldVector): LargeWorldVector;
  split(value: LargeWorldVector | ArrayLike<number>): { high: Float32Array; low: Float32Array };
  update(position: LargeWorldVector | ArrayLike<number>): false | LargeWorldVector;
  shift(offset: LargeWorldVector | ArrayLike<number>): this;
  snapshot(): any;
  restore(state: any): this;
}
