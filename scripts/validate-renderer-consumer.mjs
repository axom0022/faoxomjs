import assert from "node:assert/strict";
const [ engine, renderer, direct, directTarget, rendering ] = await Promise.all([
  import(new URL("../dist/optimized/index.js", import.meta.url)),
  import("faoxomjs-renderer"),
  import("faoxomjs-renderer/WebGLRenderer"),
  import("faoxomjs-renderer/WebGLRenderTarget"),
  import(new URL("../dist/optimized/rendering.js", import.meta.url))
]);
const canonicalNames = Object.keys(renderer).sort();
assert.equal(canonicalNames.length, 52, "canonical focused Renderer root export count changed");
for (const name of canonicalNames) {
  assert.ok(name in engine, `FaoxomJS is missing canonical Renderer ${name}`);
  assert.strictEqual(engine[name], renderer[name], `FaoxomJS must consume canonical Renderer ${name}`);
}
assert.strictEqual(engine.WebGLRenderer, direct.WebGLRenderer);
assert.strictEqual(engine.WebGLRenderTarget, directTarget.WebGLRenderTarget);
assert.strictEqual(rendering.WebGLRenderer, renderer.WebGLRenderer);
const report = { format: "faoxom-renderer-consumer-1", canonicalIdentities: canonicalNames.length, rendererExports: canonicalNames.length, engineExports: Object.keys(engine).length };
console.log(JSON.stringify(report, null, 2));
