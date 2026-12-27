import { Color, Vector2, Vector3, Matrix3, Matrix4 } from "./math.js";

export interface MaterialParameters {
  alphaTest?: number;
  blendDst?: number;
  blendDstAlpha?: number;
  blendEquation?: number;
  blendEquationAlpha?: number;
  blending?: number;
  blendSrc?: number;
  blendSrcAlpha?: number;
  clipIntersection?: boolean;
  clippingPlanes?: any[];
  clipShadows?: boolean;
  colorWrite?: boolean;
  depthFunc?: number;
  depthTest?: boolean;
  depthWrite?: boolean;
  name?: string;
  opacity?: number;
  polygonOffset?: boolean;
  polygonOffsetFactor?: number;
  polygonOffsetUnits?: number;
  precision?: "highp" | "mediump" | "lowp" | null;
  premultipliedAlpha?: boolean;
  dithering?: boolean;
  side?: number;
  shadowSide?: number;
  toneMapped?: boolean;
  transparent?: boolean;
  vertexColors?: boolean;
  visible?: boolean;
  wireframe?: boolean;
  wireframeLinewidth?: number;
  onBeforeCompile?: (shader: { vertexShader: string; fragmentShader: string; uniforms: Record<string, any> }, renderer: any, object?: any) => void;
  customProgramCacheKey?: () => string;
  [key: string]: any;
}

export class Material {
  id: number;
  uuid: string;
  name: string;
  type: string;
  side: number;
  transparent: boolean;
  opacity: number;
  blending: number;
  depthTest: boolean;
  depthWrite: boolean;
  wireframe: boolean;
  needsUpdate: boolean;
  isMaterial: boolean;
  onBeforeCompile(shader: { vertexShader: string; fragmentShader: string; uniforms: Record<string, any> }, renderer: any, object?: any): void;
  customProgramCacheKey(): string;

  constructor(parameters?: MaterialParameters);
  setValues(values?: MaterialParameters): void;
  clone(): this;
  copy(source: Material): this;
  dispose(): void;
}

export class BasicMaterial extends Material {
  color: Color;
  map: any;
  lightMap: any;
  aoMap: any;
  specularMap: any;
  alphaMap: any;
  envMap: any;
  combine: number;
  reflectivity: number;
  refractionRatio: number;
  wireframeLinewidth: number;
  wireframeLinecap: string;
  wireframeLinejoin: string;
  isMeshBasicMaterial: boolean;
  constructor(parameters?: MaterialParameters);
}

export class StandardMaterial extends Material {
  color: Color;
  roughness: number;
  metalness: number;
  map: any;
  lightMap: any;
  aoMap: any;
  emissive: Color;
  emissiveIntensity: number;
  emissiveMap: any;
  bumpMap: any;
  bumpScale: number;
  normalMap: any;
  normalScale: Vector2;
  displacementMap: any;
  displacementScale: number;
  roughnessMap: any;
  metalnessMap: any;
  alphaMap: any;
  envMap: any;
  envMapIntensity: number;
  isMeshStandardMaterial: boolean;
  constructor(parameters?: MaterialParameters);
}

export class PhysicalMaterial extends StandardMaterial {
  clearcoat: number;
  clearcoatRoughness: number;
  coatColor: Color;
  coatDarkening: number;
  clearcoatNormalScale: Vector2;
  clearcoatNormalMap: any;
  ior: number;
  reflectivity: number;
  sheen: number;
  sheenRoughness: number;
  sheenColor: Color;
  transmission: number;
  transmissionMap: any;
  diffuseTransmission: number;
  diffuseTransmissionColor: Color;
  diffuseTransmissionMap: any;
  iblShadowVisibility: number;
  thickness: number;
  thicknessMap: any;
  attenuationDistance: number;
  attenuationColor: Color;
  specularIntensity: number;
  specularColor: Color;
  iridescence: number;
  iridescenceIOR: number;
  iridescenceThicknessRange: [number, number];
  anisotropy: number;
  anisotropyRotation: number;
  dispersion: number;
  subsurface: number;
  subsurfaceColor: Color;
  isMeshPhysicalMaterial: boolean;
  constructor(parameters?: MaterialParameters);
  evalDiffuseTransmission(normal: Vector3, lightDirection: Vector3, thickness?: number): number;
}

export interface OpenPBRParameters extends MaterialParameters {
  version?: "1.0";
  openPBRVersion?: "1.0";
  base_color?: Color | number | string | ArrayLike<number>;
  base_weight?: number;
  base_metalness?: number;
  base_diffuse_roughness?: number;
  specular_weight?: number;
  specular_color?: Color | number | string | ArrayLike<number>;
  specular_roughness?: number;
  specular_ior?: number;
  coat_weight?: number;
  coat_color?: Color | number | string | ArrayLike<number>;
  coat_roughness?: number;
  coat_ior?: number;
  coat_darkening?: number;
  fuzz_weight?: number;
  fuzz_color?: Color | number | string | ArrayLike<number>;
  fuzz_roughness?: number;
  transmission_weight?: number;
  diffuse_transmission_weight?: number;
  diffuse_transmission_color?: Color | number | string | ArrayLike<number>;
  transmission_color?: Color | number | string | ArrayLike<number>;
  transmission_depth?: number;
  transmission_scatter?: Color | number | string | ArrayLike<number>;
  transmission_scatter_anisotropy?: number;
  subsurface_weight?: number;
  subsurface_color?: Color | number | string | ArrayLike<number>;
  subsurface_radius?: Vector3 | ArrayLike<number>;
  subsurface_radius_scale?: number;
  subsurface_scatter_anisotropy?: number;
  thin_film_weight?: number;
  thin_film_thickness?: number;
  thin_film_ior?: number;
  emission_color?: Color | number | string | ArrayLike<number>;
  emission_luminance?: number;
  textures?: Record<string, any>;
  extras?: Record<string, any>;
}
export const OPENPBR_VERSION: "1.0";
export class OpenPBRMaterial extends PhysicalMaterial {
  isOpenPBRMaterial: true;
  openPBRVersion: "1.0";
  openPBRTextures: Record<string, any>;
  openPBRExtras: Record<string, any>;
  constructor(parameters?: OpenPBRParameters);
  setOpenPBR(parameters?: OpenPBRParameters): this;
  setOpenPBRTexture(channel: string, texture: any): this;
  toOpenPBR(): Record<string, any>;
}

export class PhongMaterial extends Material {
  color: Color;
  specular: Color;
  shininess: number;
  map: any;
  bumpMap: any;
  normalMap: any;
  isMeshPhongMaterial: boolean;
  constructor(parameters?: MaterialParameters);
}

export class LambertMaterial extends Material {
  color: Color;
  map: any;
  isMeshLambertMaterial: boolean;
  constructor(parameters?: MaterialParameters);
}

export class ToonMaterial extends Material {
  color: Color;
  gradientMap: any;
  map: any;
  isMeshToonMaterial: boolean;
  constructor(parameters?: MaterialParameters);
}

export class PointsMaterial extends Material {
  color: Color;
  map: any;
  size: number;
  sizeAttenuation: boolean;
  isPointsMaterial: boolean;
  constructor(parameters?: MaterialParameters);
}

export class LineBasicMaterial extends Material {
  color: Color;
  linewidth: number;
  linecap: string;
  linejoin: string;
  isLineBasicMaterial: boolean;
  constructor(parameters?: MaterialParameters);
}

export class ShaderMaterial extends Material {
  uniforms: { [uniform: string]: { value: any } };
  vertexShader: string;
  fragmentShader: string;
  isShaderMaterial: boolean;
  constructor(parameters?: MaterialParameters & { uniforms?: { [key: string]: { value: any } }; vertexShader?: string; fragmentShader?: string });
}

export class ShaderNode {
  type: string;
  value: any;
  constructor(type: string, value: any);
  add(other: any): ShaderNode;
  sub(other: any): ShaderNode;
  mul(other: any): ShaderNode;
  div(other: any): ShaderNode;
  dot(other: any): ShaderNode;
  cross(other: any): ShaderNode;
  normalize(): ShaderNode;
}

export class MaterialGraphContract { surface:Record<string,any>; volume:Record<string,any>; hair:Record<string,any>; aovs:Record<string,any>; spectral:Record<string,any>|null; colorManagement:Record<string,string>; metadata:Record<string,any>; constructor(options?:Record<string,any>); validate():{valid:boolean,errors:string[],warnings:string[],surfaceOutputs:string[],volumeOutputs:string[],hairOutputs:string[],aovs:string[],spectralSamples:number,colorManagement:Record<string,string>}; toJSON():Record<string,any>; static fromJSON(data:Record<string,any>):MaterialGraphContract; }

export class NodeMaterial extends ShaderMaterial {
  isNodeMaterial: boolean;
  colorNode: any;
  roughnessNode: any;
  metalnessNode: any;
  normalNode: any;
  positionNode: any;
  contract: MaterialGraphContract;
  shaderCache: Map<string, any>;
  constructor(parameters?: MaterialParameters & {contract?:MaterialGraphContract|Record<string,any>});
  compileShader(options?:string|Record<string,any>):any;
  compileGlsl(options?:Record<string,any>):any;
  compileWgsl(options?:Record<string,any>):any;
  invalidateShaders():this;
  backendShaders(out?:{glsl?:any,wgsl?:any}):{glsl:any,wgsl:any};
  build(): void;
}

export class StandardNodeMaterial extends NodeMaterial {
  constructor(parameters?: MaterialParameters);
}

export class BasicNodeMaterial extends NodeMaterial {
  constructor(parameters?: MaterialParameters);
}

export namespace tsl {
  function float(val: number): ShaderNode;
  function vec2(x: any, y?: any): ShaderNode;
  function vec3(x: any, y?: any, z?: any): ShaderNode;
  function vec4(x: any, y?: any, z?: any, w?: any): ShaderNode;
  function color(hexOrR?: any, g?: any, b?: any): ShaderNode;
  function uniform(name: string, type: string, value?: any): ShaderNode;
  function attribute(name: string, type: string): ShaderNode;
  function texture(tex: any, uv?: any): ShaderNode;
  function mix(a: any, b: any, t: any): ShaderNode;
  function clamp(val: any, min: any, max: any): ShaderNode;
  function smoothstep(min: any, max: any, val: any): ShaderNode;
  function dot(a: any, b: any): ShaderNode;
  function cross(a: any, b: any): ShaderNode;
  function normalize(a: any): ShaderNode;
  function length(a: any): ShaderNode;
  function sin(a: any): ShaderNode;
  function cos(a: any): ShaderNode;
  function pow(a: any, b: any): ShaderNode;
}

export class SSSSProfile {
  falloff: Color;
  blurRadius: number;
  maxSubsurfaceRadius: number;
  samples: number;
  weights: Float32Array;
  constructor(options?: { falloff?: Color; blurRadius?: number; maxSubsurfaceRadius?: number; samples?: number });
  calculateGaussianWeights(samples: number): Float32Array;
}

export class TSLBufferPacker {
  static packStd140(structDefinition: Array<{ name: string; type: string; value: any }>): { buffer: ArrayBuffer; size: number; offsets: { [key: string]: number } };
  static packStd430(structDefinition: Array<{ name: string; type: string; value: any }>): { buffer: ArrayBuffer; size: number; offsets: { [key: string]: number } };
}

export class FNNode {
  emit(ctx: any): { expr: string; type: string };
}

export class FNFloat extends FNNode { constructor(value: number); }
export class FNVec2 extends FNNode { constructor(x: any, y: any); }
export class FNVec3 extends FNNode { constructor(x: any, y: any, z: any); }
export class FNVec4 extends FNNode { constructor(x: any, y: any, z: any, w: any); }
export class FNColor extends FNNode { constructor(hex: any); }
export class FNUV extends FNNode { constructor(); }
export class FNSurfaceNormal extends FNNode { constructor(); }
export class FNViewDir extends FNNode { constructor(); }
export class FNVertexColor extends FNNode { constructor(); }
export class FNMaterialColor extends FNNode { constructor(); }
export class FNMaterialAlpha extends FNNode { constructor(); }
export class FNTexture extends FNNode { constructor(uv?: FNNode); }
export class FNMath extends FNNode { constructor(op: string, a: FNNode, b: FNNode); }
export class FNMix extends FNNode { constructor(a: FNNode, b: FNNode, t: FNNode); }
export class FNClamp extends FNNode { constructor(a: FNNode, lo: FNNode, hi: FNNode); }
export class FNSaturate extends FNNode { constructor(a: FNNode); }
export class FNChannel extends FNNode { constructor(node: FNNode, swizzle: string); }
export class FNDot extends FNNode { constructor(a: FNNode, b: FNNode); }
export class FNNormalize extends FNNode { constructor(a: FNNode); }
export class FNFresnel extends FNNode { constructor(power: FNNode); }
export class FNChecker extends FNNode { constructor(uv: FNNode, scale: FNNode); }
export class FNNoise extends FNNode { constructor(uv: FNNode, scale: FNNode); }

export class FNMaterial extends Material {
  isFNMaterial: boolean;
  mode: string;
  nodeVersion: number;
  colorNode: FNNode | null;
  alphaNode: FNNode | null;
  metallicNode: FNNode | null;
  roughnessNode: FNNode | null;
  emissiveNode: FNNode | null;
  constructor(options?: MaterialParameters & { mode?: string });
  setColor(node: any): FNMaterial;
  setAlpha(node: any): FNMaterial;
  setMetallic(node: any): FNMaterial;
  setRoughness(node: any): FNMaterial;
  setEmissive(node: any): FNMaterial;
  buildFragment(engineFrag: string): string;
}

export function cameraExposureEV100(aperture:number,shutterSeconds:number,iso:number):number;
export function exposureMultiplier(ev100:number,compensation?:number):number;
export function acesToneMap(rgb:ArrayLike<number>,exposure?:number,out?:any):any;
export const PHOTOMETRIC_PBR_GLSL:string;
export const PHOTOMETRIC_PBR_WGSL:string;
export class PhotometricCameraSettings { constructor(options?:any); aperture:number; shutterSeconds:number; iso:number; compensation:number; ev100():number; exposure():number; write(out:any,offset?:number):any; }
