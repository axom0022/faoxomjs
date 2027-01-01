# M8 — Unified advanced renderer

M8 consolidates Renderer-owned advanced systems behind one render-world, visibility, motion/history, quality, residency, weather, scheduling, fallback, and diagnostics contract. FaoxomJS consumes the exact canonical Renderer implementation.

## Unified contracts

- `RenderWorldRepresentation` provides generation-safe handles, stable slots, current/previous transforms, bounds, material/geometry references, dynamic lanes, feature declarations, deterministic packing, and versioned interchange.
- `UnifiedVisibilityContract` combines frustum rejection with conservative, confirmed two-frame Hi-Z occlusion and camera-cut invalidation.
- `MotionHistoryContract` owns bounded per-view history, projection/resize invalidation, camera cuts, ping-pong state, and reactive-mask versions.
- `UnifiedQualityController` coordinates dynamic resolution, TSR/TAA, reactive masks, software VRS, and f16/f32 precision tiers.
- `StreamingResidencyController` applies separate geometry and texture byte budgets, deterministic priority/deadline/distance scheduling, LRU eviction, and manifest reporting.
- `WeatherSurfaceSystem` links atmosphere, clouds, volumetric density, wind, precipitation, wetness, puddles, mud, and snow.

## Backend schedule

`UnifiedAdvancedRenderer` produces one explicit schedule. WebGPU uses Hi-Z, conservative two-pass occlusion, indirect submission, a visibility buffer, and compute shading. WebGL2 uses the CPU/WASM culling and multidraw fallback contract. Both paths include clustered/froxel lighting, virtual/cascaded/contact-hardening shadows, DDGI/radiance systems, SSR and SDF/BVH fallback reflections, OIT, atmosphere/weather, temporal reconstruction, resolution control, VRS, postprocessing, and output transforms when requested.

The unified schedule composes existing specialized production systems including `FrameGraph`, `ResourceLedger`, `GPUDrivenEverythingPipeline`, `GPUDrivenVisibilityBuffer`, virtual geometry, virtual texture residency, virtual shadows, advanced GI, radiance cascades, atmosphere, cloud volumes, TSR, Gaussian splats, device-loss management, compilation scheduling, and rendering fallback policy.

Unsupported features throw actionable diagnostics and are never silently removed.

## Stress certification

The permanent stress corpus renders 2,048 objects for four frames across deterministic WebGPU, WebGL2, and offline-reference contract paths. It combines skinned characters, hair, transparency, particles, virtual geometry/textures, shadows, GI, reflections, weather, postprocessing, two XR-compatible views, Gaussian splats, and streaming. It validates 17 requested features, 28 distinct scheduled passes, bounded residency, generation safety, history invalidation, conservative occlusion, quality adaptation, interchange, and fallback diagnostics.

Certification runs locally in CPU/headless mode. Physical devices unavailable to the environment are recorded as explicit exclusions with reasons. No physical-GPU visual or performance result, cross-device equivalence, or universal performance claim is made.
