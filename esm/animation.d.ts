export interface NeuralMotionLayer {
  inputSize?: number;
  outputSize: number;
  weights: ArrayLike<number>;
  bias?: ArrayLike<number>;
  activation?: "linear" | "relu" | "tanh" | "sigmoid";
}

export class NeuralMotionModel {
  inputSize: number;
  outputSize: number;
  layers: any[];
  stats: { inferences: number; samples: number; multiplyAdds: number };
  constructor(options: { inputSize: number; outputSize: number; inputMean?: ArrayLike<number>; inputScale?: ArrayLike<number>; outputMean?: ArrayLike<number>; outputScale?: ArrayLike<number>; layers: NeuralMotionLayer[] });
  infer(input: ArrayLike<number>, target?: Float32Array): Float32Array;
  inferBatch(inputs: Float32Array, count?: number, target?: Float32Array): Float32Array;
  toJSON(): any;
  report(): any;
  static fromJSON(data: any): NeuralMotionModel;
}

export class RigDefinition {
  root: any; bones: any[]; parent: Int32Array; restPose: Float32Array; height: number; roles: Map<string, number>;
  constructor(root: any, options?: { includeObjects?: boolean; mapping?: Record<string, string> });
  index(roleOrName: string): number;
  bone(roleOrName: string): any | null;
  capturePose(target?: Float32Array): Float32Array;
  applyPose(pose: ArrayLike<number>, weight?: number): this;
  reset(weight?: number): this;
  report(): any;
}
export class PoseRetargeter {
  source: RigDefinition; target: RigDefinition; positionScale: number; mapping: any[]; stats: Record<string, number>;
  constructor(sourceRig: RigDefinition, targetRig: RigDefinition, options?: { positionScale?: number; rootRole?: string; translateBones?: string[]; preserveScale?: boolean });
  retargetPose(sourcePose: ArrayLike<number>, targetPose?: Float32Array): Float32Array;
  retargetCurrent(options?: { target?: Float32Array; apply?: boolean; weight?: number }): Float32Array;
  report(): any;
}
export const HUMANOID_BONE_ALIASES: Record<string, string[]>;

export class NeuralMotionController {
  model: NeuralMotionModel;
  fixedDelta: number;
  features: Float32Array;
  output: Float32Array;
  position: Float64Array;
  yaw: number;
  time: number;
  stats: Record<string, number>;
  constructor(model: NeuralMotionModel, options?: { fixedDelta?: number; maxSubsteps?: number; halfLife?: number; residual?: boolean; velocityIndices?: number[]; yawIndex?: number });
  setFeatures(features: ArrayLike<number>): this;
  update(features: ArrayLike<number> | null, deltaSeconds: number): { output: Float32Array; position: Float64Array; yaw: number; steps: number; alpha: number };
  predict(features: ArrayLike<number>, target?: Float32Array): Float32Array;
  reset(state?: any): this;
  snapshot(): any;
  restore(snapshot?: any): this;
  report(): any;
}
