import { Object3D } from "./core.js";

export class AudioListener extends Object3D {
  type: "AudioListener";
  context: AudioContext;
  gain: GainNode;
  constructor();
  getInput(): GainNode;
  removeFilter(): this;
  setFilter(value: any): this;
  getFilter(): any;
  setMasterVolume(value: number): this;
  getMasterVolume(): number;
  updateMatrixWorld(force?: boolean): void;
}

export class PositionalAudio extends Object3D {
  type: "PositionalAudio";
  panner: PannerNode;
  context: AudioContext;
  source: AudioBufferSourceNode | null;
  gain: GainNode;
  isPlaying: boolean;
  hasPlaybackControl: boolean;
  playbackRate: number;
  constructor(listener: AudioListener);
  setBuffer(audioBuffer: AudioBuffer): this;
  play(delay?: number): this;
  pause(): this;
  stop(): this;
  setRefDistance(value: number): this;
  getRefDistance(): number;
  setRolloffFactor(value: number): this;
  getRolloffFactor(): number;
  setMaxDistance(value: number): this;
  getMaxDistance(): number;
  setDistanceModel(value: DistanceModelType): this;
  getDistanceModel(): DistanceModelType;
  setCone(innerAngle: number, outerAngle: number, outerGain: number): this;
  updateMatrixWorld(force?: boolean): void;
}

export interface AudioBus { name: string; gain: GainNode; muted: boolean; volume: number; }
export interface AudioStream {
  element: HTMLMediaElement;
  node: MediaElementAudioSourceNode;
  disposed: boolean;
  play(): Promise<AudioStream>;
  pause(): AudioStream;
  seek(time: number): AudioStream;
  dispose(): AudioStream;
}
export class AudioEngine {
  context: BaseAudioContext;
  output: AudioNode;
  master: GainNode;
  buses: Map<string, AudioBus>;
  buffers: Map<string, AudioBuffer>;
  spatialSystems: Set<any>;
  streams: Set<AudioStream>;
  worklets: Set<AudioNode>;
  disposed: boolean;
  constructor(options?: { context?: BaseAudioContext; contextOptions?: AudioContextOptions; output?: AudioNode; volume?: number; mediaElementFactory?: (source: string) => HTMLMediaElement; workletNodeFactory?: (context: BaseAudioContext, name: string, options?: AudioWorkletNodeOptions) => AudioWorkletNode });
  createBus(name: string, options?: { volume?: number; output?: AudioNode }): AudioBus;
  getBus(name: string): AudioBus | null;
  setBusVolume(name: string, volume: number): this;
  muteBus(name: string, muted?: boolean): this;
  removeBus(name: string): boolean;
  setMasterVolume(volume: number): this;
  resume(): Promise<this>;
  suspend(): Promise<this>;
  decode(data: ArrayBuffer | ArrayBufferView, key?: string): Promise<AudioBuffer>;
  load(url: string, options?: { signal?: AbortSignal; credentials?: RequestCredentials; key?: string }): Promise<AudioBuffer>;
  createStream(source: string | HTMLMediaElement, options?: { bus?: string; crossOrigin?: string | null; loop?: boolean; preload?: string }): AudioStream;
  loadWorklet(url: string, options?: WorkletOptions): Promise<this>;
  createWorklet(name: string, options?: { bus?: string; output?: AudioNode; nodeOptions?: AudioWorkletNodeOptions }): AudioWorkletNode;
  removeWorklet(node: AudioNode): boolean;
  createSpatialSystem(options?: any): any;
  dispose(): this;
}

export class AudioEnvironment {
  listener: AudioListener;
  reverbNode: ConvolverNode;
  constructor(listener: AudioListener);
  createReverb(impulseResponseBuffer: AudioBuffer): void;
  setObstruction(audioSource: PositionalAudio, obstructionAmount: number): void;
}

export class AcousticMaterial {
  name: string;
  absorption: Float32Array;
  transmission: Float32Array;
  scattering: number;
  constructor(options?: { name?: string; absorption?: number | ArrayLike<number>; transmission?: number | ArrayLike<number>; scattering?: number }, bandCount?: number);
  clone(): AcousticMaterial;
  toJSON(): { name: string; absorption: number[]; transmission: number[]; scattering: number };
}

export interface AcousticArrival {
  time: number;
  distance: number;
  bounce: number;
  energy: Float32Array;
  phase: Float32Array;
  direction: import("./math.js").Vector3;
  occluded: boolean;
}

export interface AcousticTraceResult {
  source: import("./math.js").Vector3;
  listener: import("./math.js").Vector3;
  frequencies: Float32Array;
  speedOfSound: number;
  arrivals: AcousticArrival[];
  rays: number;
  maxBounces: number;
  receiverRadius: number;
}

export class AcousticRayTracer {
  frequencies: Float32Array;
  speedOfSound: number;
  airAbsorption: Float32Array;
  materials: Map<string | number, AcousticMaterial>;
  surfaces: any[];
  stats: Record<string, number>;
  constructor(options?: { frequencies?: ArrayLike<number>; speedOfSound?: number; airAbsorption?: number | ArrayLike<number>; defaultMaterial?: any });
  addMaterial(id: string | number, options?: AcousticMaterial | { name?: string; absorption?: number | ArrayLike<number>; transmission?: number | ArrayLike<number>; scattering?: number }): AcousticMaterial;
  removeMaterial(id: string | number): boolean;
  addGeometry(id: string | number, geometryOrMesh: any, options?: { material?: string | number; materials?: ArrayLike<string | number>; matrix?: any }): this;
  removeGeometry(id: string | number): boolean;
  updateGeometry(id: string | number, geometryOrMesh: any, options?: { material?: string | number; materials?: ArrayLike<string | number>; matrix?: any; build?: any }): this;
  clearGeometry(): this;
  build(options?: { maxLeafTris?: number; maxDepth?: number; spatialSplits?: boolean }): this;
  trace(source: any, listener: any, options?: { rays?: number; maxBounces?: number; maxDistance?: number; receiverRadius?: number; energyFloor?: number; seed?: number; diffraction?: boolean; build?: any }): AcousticTraceResult;
  synthesizeImpulseResponse(result: AcousticTraceResult, options?: { sampleRate?: number; duration?: number; binaural?: boolean; phase?: boolean; headRadius?: number; right?: any }): { sampleRate: number; duration: number; frequencies: Float32Array; bands: Float32Array[]; mono: Float32Array; binaural: { left: Float32Array; right: Float32Array; headRadius: number } | null };
  analyze(result: AcousticTraceResult): { arrivals: number; directEnergy: number; reflectedEnergy: number; earlyEnergy: number; lateEnergy: number; clarity80: number; centerTime: number; rt60: number };
  report(): any;
  dispose(): this;
}

export interface FoleyClip { type: string; sampleRate: number; samples: Float32Array; duration: number; peak?: number; }
export const FOLEY_MATERIALS: Readonly<Record<string, { hardness: number; roughness: number; damping: number; resonance: number }>>;
export class ProceduralFoley {
  sampleRate: number; seed: number; materials: Map<string | number, any>; stats: Record<string, number>;
  constructor(options?: { sampleRate?: number; seed?: number });
  addMaterial(id: string | number, profile?: { hardness?: number; roughness?: number; damping?: number; resonance?: number }): this;
  footstep(options?: any): FoleyClip;
  impact(options?: any): FoleyClip;
  scrape(options?: any): FoleyClip;
  roll(options?: any): FoleyClip;
  generate(type: "footstep" | "impact" | "scrape" | "roll", options?: any): FoleyClip;
  mix(events: Array<{ time?: number; clip: FoleyClip; gain?: number }>, options?: { normalize?: boolean }): FoleyClip;
  report(): any;
}
export class SampleAccurateDSPGraph { constructor(options?:any); addNode(id:string,type:string,options?:any):this; schedule(sample:number,node:string,parameter:string,value:number):this; render(frames:number,options?:any):Float32Array; snapshot():any; restore(state:any):this; report():any }
export class PolyphonicSynthesizer { constructor(options?:any); noteOn(note:number,velocity?:number,options?:any):this; noteOff(note:number):this; render(frames:number):Float32Array; report():any }
export class MasteringAnalyzer { static analyze(samples:ArrayLike<number>,options?:any):any; static master(samples:ArrayLike<number>,options?:any):any }
export class GeometryAcousticsModel { constructor(options?:any); addSurface(surface?:any):this; addOccluder(occluder?:any):this; solve(source:number[],listener:number[]):any; impulseResponse(source:number[],listener:number[],options?:any):any; report():any }
export class SharedAudioRingBuffer { constructor(options?:any); write(values:ArrayLike<number>):number; read(frames:number):Float32Array; layout():any; report():any }
