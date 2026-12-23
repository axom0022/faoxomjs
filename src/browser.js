import * as math from "./math/index.js";
import * as core from "./core/index.js";
import * as camera from "./camera/index.js";
import * as scenes from "./scenes/index.js";
import * as objects from "./objects/index.js";
import * as geometries from "./geometries/index.js";
import * as materials from "./materials/index.js";
import * as textures from "./textures/index.js";
import * as lights from "./lights/index.js";
import { WebGLRenderer } from "./renderers/WebGLRenderer.js";
import { WebGPURenderer } from "./renderers/WebGPURenderer.js";
import { WebGLRenderTarget } from "./renderers/WebGLRenderTarget.js";

const FaoxomJs = Object.assign({}, core, math, camera, scenes, objects, geometries, materials, textures, lights, { WebGLRenderer, WebGPURenderer, WebGLRenderTarget });

export * from "./math/index.js";
export * from "./core/index.js";
export * from "./camera/index.js";
export * from "./scenes/index.js";
export * from "./objects/index.js";
export * from "./geometries/index.js";
export * from "./materials/index.js";
export * from "./textures/index.js";
export * from "./lights/index.js";
export { WebGLRenderer, WebGPURenderer, WebGLRenderTarget };
export default FaoxomJs;
