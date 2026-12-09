# v9 shader customization compatibility

FaoxomJS v9 exposes Three.js-style material compilation hooks for the WebGL renderer while keeping the core dependency-free.

## Material hooks

Every `Material` and subclass exposes:

```js
material.onBeforeCompile = (shader, renderer, object) => {
  shader.uniforms.bend = { value: 0.25 };
  shader.vertexShader = `uniform float bend;\n${shader.vertexShader}`;
  shader.vertexShader = shader.vertexShader.replace(
    "#include <begin_vertex>",
    "transformed.y += bend;"
  );
};

material.customProgramCacheKey = () => "bend-v1";
```

The hook receives mutable `vertexShader`, `fragmentShader`, and `uniforms` properties. Hook-added uniforms are discovered, cached with the program, and uploaded during rendering. Each material retains its own uniform values even when programs are shared.

`customProgramCacheKey()` must change whenever external state changes generated shader source. Uniform-value-only changes do not require a different key.

## Shader chunks

`ShaderChunk` is a mutable public chunk registry. `resolveShaderIncludes(source, chunks)` recursively expands lines of the form:

```glsl
#include <chunk_name>
```

Unknown chunks and circular includes throw descriptive errors rather than silently emitting invalid GLSL.

The built-in WebGL material shaders expose stable compatibility points including:

- `common`
- `uv_pars_vertex`, `uv_pars_fragment`
- `color_pars_vertex`, `color_pars_fragment`
- `map_pars_fragment`
- `begin_vertex`
- `color_fragment`
- `map_fragment`
- `tonemapping_fragment`
- `colorspace_fragment`
- `output_fragment`

Additional registered chunks can be used directly by `ShaderMaterial`.

## Platform limits

- These hooks customize GLSL programs in `WebGLRenderer`, including WebGL 1 and WebGL 2 shader paths.
- `WebGPURenderer` uses WGSL and its node/material pipeline. GLSL `onBeforeCompile` transformations are not translated to WGSL. WebGPU customization must use the WebGPU/node shader APIs.
- Compatibility chunk names are stable API points, but FaoxomJS shader internals and local variable names are not guaranteed to match every Three.js release.
- A hook cannot change vertex buffer layouts. Use geometry attributes and renderer-supported instancing/interleaving APIs for layout changes.
- Built-in materials reserve texture units 0–15 for material, shadow, environment, displacement, parallax, and area-light resources. Hook-added sampler uniforms therefore require a device exposing more than 16 fragment texture units; otherwise rendering throws a descriptive limit error. `ShaderMaterial` custom samplers allocate from unit 0.

## Validation

The milestone includes:

- Recursive, missing, and circular chunk tests.
- Hook mutation and uniform retention tests.
- Program cache-key tests.
- Mock WebGL compilation tests for built-in materials and `ShaderMaterial`.
- Headless Chromium WebGL 2 compilation of both paths.
