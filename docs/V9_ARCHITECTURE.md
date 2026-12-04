# FaoxomJS v9 architecture

Status: alpha development line

FaoxomJS v9 is a dual-API engine. Existing Scene, Mesh, Vector, material, loader, and renderer APIs remain available for productivity and migration. New handle-based data-oriented systems provide the high-throughput path underneath and can be used directly when full control is required.

## Program principles

1. Every automatic system is observable, configurable, and disableable.
2. Performance claims require versioned workloads, visual equivalence, repeated trials, and named hardware.
3. Physical limits and unavailable web-platform capabilities are documented rather than hidden.
4. Neural systems use a provider interface. Local WebGPU or WASM models and user-configured cloud providers can coexist. No cloud dependency is required by the core engine.
5. WebGL remains supported while WebGPU-only features expose explicit fallbacks.
6. v8 remains stable. v9 development occurs on its own branch until release gates pass.

## Milestone 1: GPU-driven world foundation

The initial v9 implementation adds:

- `GPUBufferArena`, a contiguous vertex and index mega-buffer with stable geometry handles, growth, dirty ranges, and partial uploads.
- `GPUDrivenWorldPipeline`, which connects the persistent SoA GPU scene to geometry records, compute frustum culling, indirect command generation, compact visible IDs, and cached render bundles.
- Storage-buffer-compatible 32-bit object liveness data.
- GPU-side world-space sphere culling with nonuniform-scale radius correction.
- Previous-frame Hi-Z occlusion culling with projected sphere footprints, mip selection, five-tap conservative depth tests, configurable bias, standard-depth and reverse-depth comparisons, per-object temporal confidence, automatic camera-cut resets, and optional late reculling against a refreshed hierarchy.
- Meshlet-set registration and independently compacted visibility IDs.
- GPU-selected LOD chains with per-level screen-space thresholds, bounded traversal, selected-geometry output, and continuous geomorph factors for compatible materials.
- Configurable global and per-geometry sub-pixel rejection.
- An integer visibility buffer carrying material, meshlet, instance, and selected-geometry IDs.
- Compute-based material resolve into an HDR `rgba16float` target, with a GPU material table and explicit resource bindings for later lighting stages.
- Virtual-texture page tables, a physical atlas, GPU atomic feedback, coarse-mip fallback sampling, bounded asynchronous streaming, LRU physical residency, and a budgeted compressed CPU page cache.
- An optional 20-byte quantized vertex format with signed 16-bit positions and normals, unsigned 16-bit UVs, per-geometry decode bounds, quantized LOD chains, and vertex-shader decoding.
- GPU skinning with four influences, morph-position blending, palette interpolation, shared crowd poses, normalized weights, and current plus previous-frame position outputs for motion vectors.
- One cached render bundle execution per frame, avoiding a per-frame JavaScript mesh loop.
- Deterministic mock-device tests and live Chromium/SwiftShader WebGPU validation, including a real occlusion rejection test.

Portable WebGPU currently does not expose multi-draw indirect. FaoxomJS therefore records one `drawIndexedIndirect` command per object into a cached render bundle. The application executes the bundle once per pass, but the bundle still contains multiple indirect GPU commands. Claims of one hardware draw for arbitrary unique geometry would be inaccurate.

WebGPU also does not support persistent mapped buffers in the same way as native APIs. v9 uses dirty-range uploads today and will add rotating staging buffers where they are measurably beneficial.

Virtual-texture cache compression is currently a lossless CPU-side page codec. Pages are decompressed before upload to the portable `rgba8unorm` atlas. This does not claim hardware BC, ETC, or ASTC residency. Hardware-compressed atlas formats require device feature negotiation and format-specific tile providers.

GPU animation currently consumes final skin-matrix palettes and evaluates palette interpolation, morphing, and skinning on the GPU. Skeleton hierarchy solving, clip decompression, inverse kinematics, and animation-graph decisions remain separate animation-system work.

## Planned renderer milestones

1. Radiance cascades, emissive mesh sampling, SVO fallback reflections, and layered physical materials.
2. Temporal reconstruction, optical flow, and frame-generation research with artifact gates.
3. WebGPU timestamp-driven frame budgets and configurable quality policies.
4. Worker and OffscreenCanvas hosting with SharedArrayBuffer command channels.

## Broader v9 program

Later tracks cover deterministic rollback physics, compute fluids and soft bodies, clipmap worlds, semantic LOD, CSG, clouds and weather, neural motion, rigging and retargeting, UV in-painting, asset streaming, room-mesh AR, multi-screen frusta, acoustic ray tracing, procedural Foley, navmesh and crowds, portals, CRDT multiplayer, XR, and pluggable local or cloud intelligence.

These are roadmap tracks, not completed features. Each becomes part of the supported API only after declarations, deterministic tests, browser validation, fallback behavior, documentation, and release gates are complete.
