import assert from "node:assert/strict";
const [ engine, renderer, direct, rendering ] = await Promise.all([
  import(new URL("../dist/optimized/index.js", import.meta.url)),
  import("faoxomjs-renderer"),
  import("faoxomjs-renderer/WebGLRenderer"),
  import(new URL("../dist/optimized/rendering.js", import.meta.url))
]);
for (const name of [ "WebGLRenderer", "Scene", "PerspectiveCamera", "Mesh", "Material", "Texture", "Vector3" ]) {
  assert.strictEqual(engine[name], renderer[name], `FaoxomJS must consume canonical Renderer ${name}`);
}
assert.strictEqual(engine.WebGLRenderer, direct.WebGLRenderer);
assert.strictEqual(rendering.WebGLRenderer, renderer.WebGLRenderer);
const report = { format: "faoxom-renderer-consumer-1", canonicalIdentities: 7, rendererExports: Object.keys(renderer).length, engineExports: Object.keys(engine).length };
console.log(JSON.stringify(report, null, 2));
