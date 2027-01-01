export class ShapeKeySet { geometry:any; base:Float32Array; keys:Map<string,any>; weights:Map<string,number>; constructor(input:any,options?:Record<string,any>); add(name:string,positions:ArrayLike<number>|{array:ArrayLike<number>},options?:Record<string,any>):this; setWeight(name:string,weight:number):this; apply(target?:any):any; toJSON():any; report():any; static fromJSON(input:any,data:any):ShapeKeySet; }
export class AnimationLayerStack { length:number; layers:any[]; constructor(length:number,options?:Record<string,any>); add(id:string,pose:ArrayLike<number>|((time:number,layer:any)=>ArrayLike<number>),options?:Record<string,any>):this; setWeight(id:string,weight:number):this; evaluate(base:ArrayLike<number>,time?:number,target?:Float32Array):Float32Array; toJSON():any; report():any; static fromJSON(data:any):AnimationLayerStack; }
export class TransformConstraintStack { constraints:any[]; constructor(options?:Record<string,any>); add(id:string,type:"copy-location"|"copy-rotation"|"limit-location"|"limit-rotation"|"distance",subject:string,options?:Record<string,any>):this; evaluate(subjects:Map<string,any>|Record<string,any>):any; toJSON():any; report():any; static fromJSON(data:any):TransformConstraintStack; }
export class EditableRig { root:any; bones:any[]; mode:string; constructor(root:any); refresh():this; setMode(mode:"OBJECT"|"EDIT"|"POSE"):this; bone(name:string):any; add(bone:any,parent?:string):this; remove(name:string,options?:any):this; reparent(name:string,parent?:string):this; rename(name:string,next:string):this; capture():any[]; apply(records?:any[],weight?:number):this; setRestPose():this; toJSON():any; report():any; static fromJSON(root:any,data:any):EditableRig; }
export class IKFKChain { mode:string; blend:number; constructor(root:any,middle:any,end:any,target:any,options?:any); capture():number[][]; setFK(rotations:ArrayLike<number>[]):this; solve(target:any,pole?:any):this; switch(mode:"IK"|"FK",blend?:number):this; apply(blend?:number):this; toJSON():any; report():any; }
export class AnimationFCurve { path:string; keys:any[]; constructor(path:string,options?:any); insert(time:number,value:number,options?:any):this; remove(time:number):boolean; evaluate(time:number):number; toJSON():any; static fromJSON(data:any):AnimationFCurve; }
export class AnimationDopeSheet { curves:Map<string,AnimationFCurve>; markers:any[]; constructor(options?:{maximumKeys?:number}); curve(path:string,create?:boolean):AnimationFCurve|null; insert(path:string,time:number,value:number,options?:any):this; marker(name:string,time:number):this; evaluate(time:number):Record<string,number>; keys(options?:any):any[]; retime(options?:any):this; keyCount():number; toJSON():any; report():any; static fromJSON(data:any):AnimationDopeSheet; }
export class AnimationDriverGraph { drivers:Map<string,any>; constructor(options?:Record<string,any>); add(id:string,output:{source:string;path:string},expression:Array<string|number>,variables?:Record<string,{source:string;path?:string}>):this; order():any[]; evaluate(sources:Map<string,any>|Record<string,any>):Record<string,number>; toJSON():any; report():any; static fromJSON(data:any):AnimationDriverGraph; }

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
export const ARKIT_CHANNELS: readonly string[];
export class SplineIKSolver { constructor(chain:any[],options?:any); solve(controlPoints:number[][]):any; report():any }
export class FullBodyContactIK { constructor(options?:any); addEffector(id:string,descriptor?:any):this; solve(pose?:any,context?:any):any; report():any }
export class MotionSynthesisController { constructor(options?:any); addFrame(frame:any):this; query(features:number[],options?:any):Promise<any>; serialize():any; report():any; static fromJSON(data:any):MotionSynthesisController }
export class ActiveRagdollController { constructor(joints?:any[],options?:any); setTargets(targets:Record<string,number>):this; step(delta:number,context?:any):any; serialize():any; report():any; static fromJSON(data:any):ActiveRagdollController }
export class FacialMuscleSystem { constructor(options?:any); set(name:string,value:number):this; addViseme(name:string,weights:Record<string,number>):this; alignAudio(events:any[]):this; update(delta:number,audioTime?:number):any; outputs():any; serialize():any; report():any; static fromJSON(data:any):FacialMuscleSystem }
export class SecondaryMotionSystem { constructor(options?:any); addChain(id:string,points:number[][],options?:any):this; step(delta:number,colliders?:any[]):any; output():any; serialize():any; report():any; static fromJSON(data:any):SecondaryMotionSystem }
