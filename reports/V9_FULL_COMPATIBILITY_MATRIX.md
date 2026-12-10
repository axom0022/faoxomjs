# FaoxomJS v9.0.0 Full Compatibility Matrix

Branch: `v9-full-compat-testing`

Version policy: remains `9.0.0`

Acceptance: production behavior, public API, declarations, tests, browser validation, documentation, and explicit limits.

## Status key

- **Implemented**: source exists; not necessarily accepted.
- **In progress**: compatibility work has started.
- **Gap**: named system is absent or materially incomplete.
- **Blocked evidence**: source assets or physical hardware are unavailable.

| Area | Baseline | Acceptance work | Current status |
|---|---|---|---|
| FBX skeletons/transforms/footer | Parser, skin weights, skeleton binding exist | Golden binary/ASCII fixtures; pivots, pre/post rotation, geometric transforms, axis/unit conversion, bind matrices, deformation and malformed/truncated footer tests | Binary footer hardened; pivot/pre/post/order/geometric transforms and Transform/TransformLink bind semantics implemented; axis/unit conversion and golden deformation assets remain; exact reported asset is blocked evidence |
| Shader customization | ShaderMaterial and node system exist | `onBeforeCompile`, `customProgramCacheKey`, stable shader chunks, cache invalidation, WebGL/WebGPU behavior and migration tests | WebGL hooks/chunks implemented and Chromium-validated; WGSL uses separate WebGPU/node APIs |
| Instanced/interleaved buffers | Canonical buffer classes and renderer paths | Clone/copy/update ranges, interleaved stride/offset, generic named instanced attributes and mesh-per-attribute divisors implemented | WebGL custom instanced attributes Chromium-validated; WebGPU retains deinterleaving fallback and lacks physical-hardware certification |
| Animation/layers/controls/rendering/post | Broad implementations exist | Canonical aliases and behavioral migration suites; explicit deviations | Implemented; parity uncertified |
| CSS color ingestion | ColorManagement defaults CSS inputs to sRGB | Automatic CSS sRGB-to-linear conversion and explicit `srgb-linear` opt-out covered by regression tests | Implemented and Node-validated |
| Clustered lighting | WebGL/WebGPU cluster grid and manager | Explicit resize/depth-range APIs, global/per-cluster limits, deterministic truncation and overflow statistics covered by stress tests | CPU clustering contract certified; browser/GPU visual stress evidence remains |
| Textured/ordinary area lights | Rect/tube area lights, LTC and emissive texture shader support exist | Texture transforms, energy correctness, shadow interaction, limits and visual tests | Implemented; uncertified |
| Particle flow maps | CPU field sampler and particle integration | Bilinear vector fields, acceleration/velocity/blend modes, WebGPU texture upload, WGSL compute integration, aligned parameters and lifecycle tests | CPU and WebGPU paths implemented; physical WebGPU hardware remains uncertified |
| Volumetric lighting | Volumetric pass exists | Temporal stability, shadowing, clustered integration, resize/quality modes and visual tests | Implemented; uncertified |
| Frame graph | Resource graph with transient aliasing and compute/graphics layers | Ordered RAW/WAW/WAR hazards, root-based dead-pass elimination, lifetimes, aliasing, barriers, execution and disposal tests implemented | Core frame-graph contract certified; physical async-compute overlap remains hardware-dependent |
| Animation retargeting | Three retargeting implementations exist | Rest-pose mapping, scale/root motion, humanoid presets, additive clips and fixture tests | Implemented; uncertified |
| Gaussian splats | Renderer exists | Sorting/culling, covariance correctness, streaming, transparency, WebGL/WebGPU limits and visual tests | Implemented; uncertified |
| Geospatial camera | WGS84/ECEF/ENU camera plus provider abstraction | Double-precision transforms, imagery/terrain adapter, attribution, async cache, cancellation checks, request deduplication and offline-compatible tests | Implemented core and provider contracts; commercial provider credentials/decoders remain application-owned |
| Large-world rendering | FloatingOrigin with double-precision accumulated origin | Scene/camera double-shift fix, physics rebasing, pluggable audio/particle/network hooks, coordinate serialization helpers and precision tests implemented | CPU integration implemented; GPU remains float32 and requires threshold-based rebasing |
| Atmosphere | WebGPU compute/render implementation exists | Physical parameter validation, LUT lifecycle, fallback, temporal behavior and visual tests | Implemented; WebGPU-limited |
| OPENPBR | OpenPBR 1.0 material mapping onto physical lobes | Version gate, texture channels, serialization, coat color/darkening, separate diffuse/specular transmission and tests implemented | Functional mapping and shader integration complete; official reference-scene image conformance evidence remains |
| Dynamic/static IBL shadows | Deterministic probe visibility with physical-shader attenuation | Static baking, CPU or injected GPU ray updates, temporal stabilization, nearest-probe interpolation, cosine sampling and material upload implemented | CPU and GPU-provider paths complete; physical GPU validation and advanced spatial denoisers remain |
| SDF/MSDF text | Real atlas-driven MSDF geometry and shader | Atlas metrics, kerning, layout, Unicode policy, positioned-glyph shaping adapter and visual tests | Median-distance WebGL 2 path plus glyph-ID/cluster/advance/offset shaping contract implemented; OpenType/HarfBuzz provider remains optional |
| Outline renderer | EdgeOutlineGeometry exists | Dedicated renderer/pass, selection masks, occlusion, instancing/skinning and tests | Dedicated cached edge renderer implemented with selection and depth modes; skinned/deformed silhouettes remain |
| Navmesh/crowds | Navmesh, manager and crowd exist | Robust baking/import, off-mesh links, dynamic obstacles, determinism and tests | Implemented; uncertified |
| Audio engine | SpatialAudioSystem plus AudioEngine facade | Buses, decode/load, spatial routing, media-element streaming, worklet module/node lifecycle and disposal covered by contract tests | Implemented public lifecycle; browser codecs/autoplay/DRM and hardware behavior remain platform-dependent |
| Global illumination | Related rendering systems may exist | Define supported GI technique(s), probe/update pipeline, denoising/fallback and visual tests | Qualification required |
| SPZ | Versions 1–3 native loader plus optional v4 providers | Compression detection, injected Zstandard decompression, canonical v4 decoder validation, point limits and failure fixtures | v1–3 native; v4/Zstandard adapter contract implemented without adding a core dependency |
| Havok character controller | Local controller plus optional injected-provider adapter | Async initialization, bounded fixed steps, movement/jump/object sync, teleport and lifecycle contract tests; licensed runtime/hardware validation remains external | Partial: bridge facade and deterministic contract tests implemented |
| Geometric booleans | CSG exists | Coplanar/degenerate robustness, attributes/groups/materials, tolerance and fuzz tests | Implemented; uncertified |
| Diffuse transmission | PhysicalMaterial has separate diffuse and specular transmission lobes | Back-hemisphere direct/environment transport, front-lobe energy conservation, color/map controls, thickness attenuation evaluator and shader tests implemented | WebGL implementation complete with documented texture-unit fallback; visual golden and WebGPU parity remain |
| Full physics | CPU rigid bodies, contacts, constraints, CCD, sleeping, queries and provider adapter | Added bidirectional group/mask filtering, sensors, filtered raycasts, rollback snapshot tests and explicit determinism/CCD limits | Built-in contract implemented; exact convex CCD and cross-runtime bitwise determinism remain limited |
| WebGPU compute shaders | WebGPUCompute exists | Pipeline/bind group lifecycle, validation, readback, dispatch limits, loss recovery and browser tests | Implemented; uncertified |
| Automatic render-path compiler | Forward, forward+, deferred, visibility and hybrid paths exist as separate systems | Deterministic capability/memory/scene scoring, rejection diagnostics, caching and hysteresis | Control-plane compiler implemented and contract-tested; backend transitions remain explicit safe-point operations |
| Full virtual geometry | Meshlet hierarchy, compressed pages, residency, vertex pulling, indirect commands and visibility pipeline exist | Render-path selection integration, page fallback, budgets and reporting | Runtime foundation plus compiler integration implemented; physical-device stress and visual-reference certification remain |
| Virtual shadows and radiance cache | Paged virtual shadow maps and radiance cascades exist | Quality-governor/render-plan integration, invalidation, residency and fallback contracts | Core GPU systems implemented; autonomous control plane added; physical WebGPU evidence remains blocked |
| Material distillation | Physical/OpenPBR and bindless material systems exist | Non-destructive variants, feature masks, prioritized texture budgets, error rejection, caching and custom strategies | Deterministic distillation control plane implemented; visual-reference error calibration remains application/content dependent |
| Hitch-free shader swapping | ShaderDX compile diagnostics and reload support exist | Asynchronous candidate compilation, last-known-good retention, frame-boundary commit, supersession and delayed retirement | Swap lifecycle implemented and race-tested; actual driver compilation latency remains device-dependent |
| Spectral rendering mode | RGB physical shading is the default | Configurable wavelength sampling, RGB approximation, blackbody emission, spectral products and XYZ/RGB integration | CPU spectral transport foundation implemented; renderer lobe integration and scientific colorimetric certification remain |
| Differentiable rendering | Renderer backends expose ordinary rendering | Provider gradients or finite differences, loss evaluation, bounded optimization, cancellation and reporting | Backend-independent optimization loop implemented; analytic gradients remain provider-specific |
| Browser path-traced photo mode | Ray-query and advanced-lighting providers exist | Progressive accumulation, frame budget, scene/camera invalidation, completion and cancellation | Production controller implemented; a genuine `renderSample` backend is required and raster output is never labeled path tracing |
| Smart quality governor | GPU and lighting budget controllers exist | Coordinated ordered knobs, frame/memory pressure, separate degradation/recovery windows and diagnostics | General governor implemented and contract-tested |
| Planet-to-pebble coordinates | Floating origins and WGS84/ECEF/ENU camera exist | Integer-cell/local representation, normalization, relative differences, rebasing and high/low GPU split | Coordinate control plane implemented and contract-tested; renderer remains float32 between rebases |
| Deterministic world simulation | Fixed-step physics and replay primitives exist | Ordered systems, seeded random streams, tick inputs, snapshots, restore, checksums and explicit determinism boundary | Implemented and replay-tested; arbitrary third-party systems must obey deterministic contracts |
| Time-travel debugger | Replay recorder/player exists | Bounded snapshots, input history, rewind, replay, branch and eviction diagnostics | Implemented and contract-tested |
| Procedural world director | Weather, intelligence and runtime systems exist | Deterministic weighted rules, conditions, cooldowns, count limits, budgets and asynchronous tracking | Implemented control plane; authored rules remain application content |
| Million-agent crowds | Navmesh and skinned crowd systems exist | Explicit full/reduced agents plus aggregate statistical cells and deterministic tier transitions | One-million population representation implemented; not claimed as one million fully animated/navmesh agents |
| Destruction graph | `DestructionBody`, CSG and rigid-body systems exist | Structural supports, breakable bonds, damage propagation, collapse, snapshots and reporting | Structural graph implemented; fracture geometry and debris use existing integrations |
| Unified field simulation | GPU clips, flow maps, ocean and weather systems exist | Sparse scalar/vector chunks, negative coordinates, sampling, dissipation and GPU-consumable contract | CPU sparse-field foundation implemented; specialized fluid solvers remain separate backends |
| Living ecosystem | Scatter, weather and crowd systems exist | Species/cell populations, environment capacity, growth, mortality, deterministic snapshots and promotion contract | Population simulator implemented; detailed biological models remain application-defined |
| Universal vehicles | Raycast-wheel road vehicle exists | Modular propulsion, steering, buoyancy and aerodynamic forces over a shared deterministic state contract | Modular framework implemented; specialized wheel/track/fluid/aerospace providers can extend it |
| Zero-config multiplayer | Replay, deterministic simulation and transport-neutral runtime primitives exist | Quantized schemas/deltas, ownership, snapshots, stale rejection, interpolation, interest and bandwidth budgets | Transport-neutral replication implemented and contract-tested; authentication, relay and anti-cheat remain deployment-owned |
| Network-aware scene graph | Scene nodes and spatial databases exist | Authority, ownership, priority, radius, tags, bandwidth, versions and deterministic relevance selection | Implemented and budget-tested |
| Rollback physics | Bounded rollback simulation exists | Independent physics islands, correction routing, state hashes and entity migration | Coordinator implemented over existing rollback core; cross-runtime floating-point bit identity remains unclaimed |
| Edge-distributed world cells | World partition and predictive streaming exist | Capacity assignment, liveness, versioned migration, commit-after-transfer, failure safety and concurrency limits | Control plane implemented; deployment scheduler/transport remains provider-owned |
| Replay as a URL | Binary replay recorder/player exists | Fragment-safe base64url JSON/binary encoding, decoding and strict size limits | Implemented; large replay storage remains application-owned |
| Collaborative runtime editing | CRDT document, presence and scene bridge exist | Allowlisted commands, permissions, transactions, rollback, undo and remote application | Runtime editor implemented; authentication and durable CRDT storage remain server integrations |
| Competitive performance | Runtime budgets, culling, batching, caches and GPU-driven paths exist | Feature-preserving fast paths plus reproducible same-process Three.js/Babylon.js comparisons and regression gates | CPU transform/creation suite implemented; current sandbox aggregate lead exceeds 1.25× against both; GPU/hardware superiority remains uncertified |

## Milestone order

1. Compatibility foundations: canonical buffer APIs, renderer stride/divisor support, shader hooks/chunks, color management.
2. FBX correctness and fixture suite.
3. Missing named rendering systems: flow maps, OpenPBR mapping, IBL shadows, SDF/MSDF text, outline renderer.
4. World/runtime systems: geospatial camera, large-world integration, audio facade, optional Havok adapter, physics contract.
5. Production certification of existing systems with declarations, browser suites, documentation and limits.

No row is accepted solely because a class or export exists.
