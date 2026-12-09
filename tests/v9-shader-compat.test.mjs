import assert from "node:assert/strict";
import { Material, ShaderMaterial } from "../src/materials/index.js";
import { ShaderChunk, resolveShaderIncludes, WebGLRenderer } from "../src/renderers/index.js";

ShaderChunk.compat_nested = "float nestedValue = 2.0;";
ShaderChunk.compat_outer = "#include <compat_nested>\nfloat outerValue = nestedValue;";
assert.match(resolveShaderIncludes("#include <compat_outer>"), /outerValue/);
assert.doesNotMatch(resolveShaderIncludes("#include <compat_outer>"), /#include/);
assert.throws(() => resolveShaderIncludes("#include <does_not_exist>"), /Unknown shader chunk/);
ShaderChunk.compat_cycle_a = "#include <compat_cycle_b>";
ShaderChunk.compat_cycle_b = "#include <compat_cycle_a>";
assert.throws(() => resolveShaderIncludes("#include <compat_cycle_a>"), /Circular shader chunk/);
delete ShaderChunk.compat_nested;
delete ShaderChunk.compat_outer;
delete ShaderChunk.compat_cycle_a;
delete ShaderChunk.compat_cycle_b;

const renderer = Object.create(WebGLRenderer.prototype);
const material = new Material();
let hookCalls = 0;
material.onBeforeCompile = shader => {
    hookCalls++;
    shader.vertexShader = "#include <common>\n" + shader.vertexShader.replace("position", "position * bend");
    shader.uniforms.bend = { value: 2 };
};
const prepared = renderer.prepareMaterialShader(material, {
    vertexShader: "void main(){ vec3 p = position; }",
    fragmentShader: "void main(){}",
    uniforms: { base: { value: 1 } }
});
assert.equal(hookCalls, 1);
assert.match(prepared.vertexShader, /position \* bend/);
assert.doesNotMatch(prepared.vertexShader, /#include/);
assert.equal(prepared.uniforms.bend.value, 2);
assert.equal(prepared.uniforms.base.value, 1);
assert.match(material.customProgramCacheKey(), /shader/);
material.customProgramCacheKey = () => "variant-a";
assert.equal(renderer.materialProgramCacheKey(material), "variant-a");

const compiledSources = [];
const gl = {
    VERTEX_SHADER: 35633,
    FRAGMENT_SHADER: 35632,
    COMPILE_STATUS: 35713,
    LINK_STATUS: 35714,
    createShader: type => ({ type }),
    shaderSource: (shader, source) => { shader.source = source; compiledSources.push(source); },
    compileShader: () => {},
    getShaderParameter: () => true,
    deleteShader: () => {},
    createProgram: () => ({}),
    attachShader: () => {},
    bindAttribLocation: () => {},
    linkProgram: () => {},
    getProgramParameter: () => true,
    getUniformLocation: (program, name) => ({ name })
};
renderer.gl = gl;
renderer.isWebGL2 = false;
renderer.programCache = {};
material.needsUpdate = true;
material.onBeforeCompile = shader => {
    shader.vertexShader = "uniform float bend;\n" + shader.vertexShader.replace("#include <begin_vertex>", "transformed.y += bend;");
    shader.uniforms.bend = { value: 3 };
};
material.customProgramCacheKey = () => "bent-v1";
const program = renderer.getProgram(material, {});
assert.ok(program);
assert.ok(program.uniforms.bend);
assert.equal(material._hookUniforms.bend.value, 3);
assert.ok(compiledSources.some(source => source.includes("transformed.y += bend")));
assert.ok(compiledSources.every(source => !source.includes("#include")));
const materialVariant = new Material();
materialVariant.onBeforeCompile = material.onBeforeCompile;
materialVariant.customProgramCacheKey = () => "bent-v2";
const variantProgram = renderer.getProgram(materialVariant, {});
assert.notEqual(variantProgram, program);

const shaderMaterial = new ShaderMaterial({
    vertexShader: "#include <common>\nvoid main(){ gl_Position=vec4(position,1.0); }",
    fragmentShader: "void main(){ gl_FragColor=vec4(tint,1.0); }",
    uniforms: { tint: { value: 0.5 } }
});
shaderMaterial.onBeforeCompile = shader => {
    shader.fragmentShader = "uniform float tint;\n" + shader.fragmentShader;
};
shaderMaterial.customProgramCacheKey = () => "shader-v1";
const customProgram = renderer.getShaderProgram(shaderMaterial, {});
assert.ok(customProgram.uniforms.tint);
assert.equal(shaderMaterial._hookUniforms.tint.value, 0.5);

console.log("v9 shader compatibility: ok");
