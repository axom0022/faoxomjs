import assert from "node:assert/strict";
import * as FaoxomJS from "../esm/index.js";

assert.equal(typeof FaoxomJS.WebGLRenderer, "function", "WebGLRenderer must be exported from the package root");
assert.equal(typeof FaoxomJS.WebGPURenderer, "function", "WebGPURenderer must be exported from the package root");
assert.equal(typeof FaoxomJS.WebGLRenderTarget, "function", "WebGLRenderTarget must be exported from the package root");

console.log(JSON.stringify({
  format: "faoxom-v10-root-renderer-exports-1",
  WebGLRenderer: true,
  WebGPURenderer: true,
  WebGLRenderTarget: true
}, null, 2));
