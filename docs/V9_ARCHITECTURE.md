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

## Milestone 2: indirect lighting and layered materials

The second v9 renderer milestone adds:

- `RadianceCascadeGI`, with one camera-relative, snapped `rgba16float` 3D volume per cascade, bounded emissive-triangle uploads, compute injection, explicit texture bindings, generated WGSL sampling, and a screen-space diffuse fallback resolve. The resolved view can be supplied to `HybridDiffuseGI` as `rayFallbackView`.
- `SparseVoxelOctreeReflections`, with a CPU-built flattened sparse voxel octree, GPU node traversal, an `rgba16float` reflection output, and direct compatibility with `AdaptiveHybridReflections.rayFallbackView`.
- `LayeredPhysicalMaterialTable`, with up to four normalized weighted layers per material and generated WGSL that resolves base color, roughness, metalness, transmission, IOR, clearcoat, clearcoat roughness, sheen, iridescence, anisotropy, opacity, and emissive intensity.
- Statistics, readable bindings, idempotent disposal, renderer and namespace exports, TypeScript declarations, mock-device coverage, and live Chromium WebGPU readback validation.

The current radiance volumes store diffuse RGB radiance. They do not yet propagate radiance between voxels and do not store directional lobes. The SVO is rebuilt on the CPU and uses fixed-step traversal. It does not yet provide dynamic GPU voxelization or cone tracing. Layered physical properties are weighted parameter blends; spectral thin-film interference, layered normal compositing, and energy compensation remain future renderer integrations.

## Milestone 3: temporal reconstruction research

The third v9 renderer milestone extends the existing `TemporalSuperResolution` path with:

- `GPUOpticalFlowEstimator`, a bounded local luminance block matcher that writes normalized backward flow, match confidence, and a static-frame difference signal to a readable `rgba16float` texture. Its flow view can also be supplied as `TemporalSuperResolution.velocityView`.
- `ArtifactGatedFrameInterpolator`, which synthesizes an intermediate frame from previous and current color plus optical flow, while rejecting low-confidence, high-difference, or reactive pixels to the nearest source frame.
- A readable artifact map carrying confidence, difference, reactive response, and the rejection decision for each output pixel.
- Statistics, bindings, idempotent lifecycle handling, exports, TypeScript declarations, deterministic mock coverage, and live Chromium WebGPU readback validation.

This is a conservative research implementation, not a claim of production-quality frame generation. Flow is local and luminance based, interpolation uses one backward-flow field, and rejected regions fall back to a source frame. Bidirectional consistency, learned flow, disocclusion inpainting, presentation pacing, and latency policy remain future work.

## Milestone 4: timestamp-driven frame budgets

The fourth v9 renderer milestone connects the existing `FrameProfiler` timestamp-query path to `GPUFrameBudgetController`:

- Real WebGPU pass timestamps are consumed when the device exposes `timestamp-query`; CPU pass durations remain an explicit fallback.
- Global frame pressure and configurable named-pass budgets participate in quality decisions.
- Five default policies coordinate resolution scale, world LOD and subpixel thresholds, lighting quality, radiance-cascade update cadence, reflection steps, optical-flow search radius, and frame-synthesis enablement.
- Applications can replace every policy level, register arbitrary targets with custom appliers, constrain the allowed level range, force or release manual quality, and serialize or restore policy state.
- Hysteresis, cooldowns, percentile history, bottleneck reporting, readable statistics, lifecycle handling, exports, declarations, deterministic tests, and live Chromium timestamp-query validation are included.

Quality changes remain policy decisions, not performance guarantees. Timestamp availability and period are device dependent. CPU fallback data is identified separately, and default quality levels only affect registered targets.

## Milestone 5: worker-hosted rendering commands

The fifth v9 renderer milestone extends the existing `OffscreenEngine` and module worker path with:

- `SharedCommandChannel`, a fixed-slot single-producer, single-consumer command queue backed by `SharedArrayBuffer` and atomic write, read, drop, sequence, and acknowledgement counters.
- Typed commands for frame requests, resize, camera state, pointer state, quality changes, and shutdown.
- Shared camera, resize, and animation-loop commands in `OffscreenEngine`, with automatic `postMessage` fallback when shared memory is unavailable, isolation is missing, or the queue is full.
- Worker-side command draining in `faoxom-worker.js`, while preserving the existing load, deterministic render, PNG, ping, and disposal protocol.
- Queue pressure and acknowledgement reports, idempotent closure, namespace exports, TypeScript declarations, deterministic tests, and live cross-origin-isolated Chromium validation using a transferred `OffscreenCanvas`.

`SharedArrayBuffer` requires cross-origin isolation through compatible COOP and COEP headers. The channel transports fixed-size numeric command records and is designed for one producer and one consumer. Assets and large variable-size payloads continue to use transferable messages. Worker rendering support remains subject to browser `OffscreenCanvas` and graphics-backend capabilities.

## Renderer foundation status

The initial GPU-driven renderer sequence is complete through worker hosting. Subsequent renderer work is selected from the broader v9 tracks and must pass the same API, fallback, validation, and documentation gates.

## Milestone 6: rollback simulation foundation

The first broader v9 systems milestone adds `RollbackSimulation` around `FixedSimulation`:

- Bounded tick snapshots, input history, last-input prediction, late authoritative input correction, rewind, and deterministic replay.
- Recomputed predictions after corrected inputs so dependent future ticks are replayed from the corrected state.
- Canonical state cloning and stable FNV-1a state hashes with peer verification and mismatch callbacks.
- Rollback depth, replayed ticks, prediction, correction, dropped-input, and hash-verification statistics.
- Configurable predictors and input comparators, bounded history pruning, lifecycle handling, exports, TypeScript declarations, deterministic tests, and live Chromium replay validation.

Rollback correctness depends on deterministic simulation code and complete snapshots. The current floating-point physics path is not claimed to be bit-identical across browser engines or CPU architectures. Network input delay must be scheduled before inputs enter `RollbackSimulation`; its wrapped `FixedSimulation` therefore uses zero internal input delay.

## Milestone 7: GPU deformable simulation baseline

The next broader v9 systems milestone adds:

- `GPUFluidSimulation`, with GPU density evaluation, pressure and viscosity forces, gravity, bounded integration, ping-pong particle state, readable storage bindings, and asynchronous readback.
- `GPUSoftBodySimulation`, with GPU mass-spring forces, pinned particles through zero inverse mass, damping, gravity, ground response, ping-pong state, readable edge and particle bindings, and asynchronous readback.
- Configurable capacities and physical parameters, update statistics, idempotent lifecycle handling, renderer and namespace exports, TypeScript declarations, deterministic mock coverage, and live Chromium WebGPU readback validation.

These are portable compute baselines rather than large-scale production solvers. Fluid neighbor evaluation is currently all-pairs, and soft-body particles currently scan all edges. The soft-body solver is explicit mass-spring integration, not XPBD, shape matching, or a volume-preserving tetrahedral solver. Spatial hashing, compact adjacency, multi-iteration constraints, and collision acceleration remain future scaling work.

## Milestone 8: GPU world clipmaps

The next broader v9 systems milestone adds `GPUWorldClipmap`:

- Camera-relative, independently snapped height-field levels stored in a portable `r32float` texture array.
- Configurable level count, resolution, base spacing, and bounded per-frame update scheduling.
- CPU height-provider uploads with WebGPU row alignment, explicit level metadata, readable bindings, and single-texel readback.
- Generated WGSL for level selection, height lookup, and finite-difference normals without requiring float32 texture filtering.
- Update, pending-level, sample, bandwidth, and per-level statistics, plus lifecycle handling, exports, declarations, deterministic tests, and live Chromium WebGPU shader validation.

The current clipmap is a height-field sampling foundation. It does not generate render geometry, represent overhangs, persist edits, or stream sparse world tiles. Texture lookup is nearest-texel for portable `r32float` support; filtered reconstruction can be added manually or enabled through negotiated device features.

## Milestone 9: semantic LOD selection

`SemanticLODManager` adds a handle-based, structure-of-arrays selection path above geometric LOD:

- Generation-checked numeric handles with stale-handle rejection and reusable slots.
- Camera-space projected-size selection with hysteresis and upgrade cooldowns.
- Category, authored importance, gameplay-critical, focus, and interaction weighting.
- Joint triangle, draw-call, and memory budgets with deterministic, value-aware degradation.
- Optional final culling for noncritical objects while critical objects retain a representation.
- Direct visibility application to representation arrays or level containers, detailed selection reports, and a compact GPU snapshot for later GPU-driven integration.

This layer selects authored representations. It does not infer object meaning from meshes, generate simplified geometry, measure actual GPU visibility, or guarantee that impossible budgets can be met. Applications remain responsible for supplying meaningful categories, costs, bounds, and representations. `AutomaticLOD` remains available for geometric simplification and can provide representations to this policy layer.

## Milestone 10: constructive solid geometry

The geometry layer now exports `CSG` with BSP-based solid operations:

- Union, subtraction, and intersection through static geometry helpers or fluent solid operations.
- Indexed and nonindexed triangle input, optional mesh world transforms, interpolated normals and UVs at split planes, material-group propagation, and fresh bounds.
- Nonindexed output that is directly consumable by existing `Geometry` and `Mesh` APIs.
- Operation metadata with polygon and triangle counts, TypeScript declarations, namespace exports, deterministic volume tests, and browser validation.

The baseline expects consistently wound, closed, manifold triangle solids. Coplanar or nearly coincident surfaces use a fixed epsilon and may require application-specific cleanup. It does not repair arbitrary meshes, weld output vertices, preserve tangents or skinning, perform exact arithmetic, or provide a GPU voxel CSG path.

## Milestone 11: clouds and weather

The environmental baseline combines deterministic weather state with a GPU cloud-density volume:

- `WeatherSystem` provides clear, cloudy, rain, storm, and snow presets, smooth state transitions, directional wind, spatial override zones, precipitation classification, seeded lightning events, uniforms, and reports.
- `GPUCloudVolume` generates a camera-independent `r32float` 3D density texture with four-octave procedural noise, height shaping, erosion, humidity, coverage, storm amplification, and wind advection.
- The cloud volume exposes renderer bindings, generated WGSL density sampling and bounded ray-march helpers, asynchronous voxel readback, statistics, and lifecycle cleanup.
- Mock-device coverage and real Chromium WebGPU validation exercise shader compilation, 3D compute dispatch, density generation, readback, and validation scopes.

This milestone provides weather state and procedural density, not a complete sky presentation. Multiple-scattering cloud lighting, atmosphere compositing, temporal reconstruction, cloud shadows, precipitation particles, wet surfaces, audio, and networking remain separate integrations. The deterministic weather controller is reproducible for identical calls, while GPU density values can vary slightly across devices.

## Milestone 12: neural motion inference

The animation layer now includes a deterministic neural-motion runtime:

- `NeuralMotionModel` executes validated dense feed-forward networks with linear, ReLU, tanh, or sigmoid activations.
- Input normalization, output denormalization, reusable typed-array workspaces, single-sample and batch inference, JSON round trips, and multiply-add statistics are built in.
- `NeuralMotionController` runs inference at a fixed simulation interval, smooths predicted channels, supports residual output, integrates configurable root-velocity and yaw channels, bounds catch-up work, and reports dropped time.
- Controller snapshots capture features, smoothed output, root position, yaw, time, and interpolation remainder for replay or rollback integration.
- A new `faoxomjs/animation` ESM entry point exposes the neural-motion declarations and the wider animation module.

This is an inference and playback baseline, not a trained universal locomotion model. Applications must provide trained weights, matching feature normalization, output semantics, skeletal pose application, and contact or IK correction. Recurrent networks, ONNX import, GPU inference, model training, and automatic feature extraction remain future integrations.

## Milestone 13: rig definitions and pose retargeting

The animation layer now has a packed-pose rigging and runtime retargeting baseline:

- `RigDefinition` discovers bone hierarchies, captures parent indices and local rest transforms, resolves common humanoid aliases, measures rig height, and packs position, quaternion, and scale into ten-float records.
- Poses can be captured, blended onto live hierarchies, reset to rest state, and inspected for missing humanoid roles.
- `PoseRetargeter` maps semantic roles first and normalized names second, transfers local rest-pose rotation deltas, scales selected translation channels by rig height, optionally transfers scale, and applies weighted results.
- Mapping and pose statistics, explicit mapping overrides, Mixamo-style name normalization, typed declarations, deterministic hierarchy tests, and browser validation are included.

This baseline does not infer arbitrary joint semantics or solve all differences in bone axes. Production characters can still require authored role maps, rest-axis calibration, twist distribution, joint limits, contact preservation, and IK cleanup. Existing `TwoBoneIKSolver`, `SkeletonRetargeter`, and `AnimationRetargeter` remain complementary tools.

## Milestone 14: UV texture painting and in-painting

The texture layer now exports `UVTexturePainter` for deterministic runtime atlas editing:

- Typed RGBA and coverage buffers with configurable wrapping, vertical orientation, background state, snapshots, and reports.
- Circular brush dabs with hardness and opacity, resampled UV strokes, source-over blending, and direct sampling.
- Barycentric UV-triangle rasterization with interpolated vertex colors and whole-geometry rasterization for indexed or nonindexed meshes.
- Iterative coverage-aware neighbor diffusion for hole filling and UV island padding, with orthogonal or diagonal neighborhoods.
- Direct conversion to existing `DataTexture`, plus a new `faoxomjs/textures` ESM entry point and TypeScript declarations.

The in-painter is deterministic neighbor diffusion and dilation, not semantic or generative image synthesis. It does not infer missing objects, understand material meaning, automatically detect UV island barriers, or synthesize high-frequency detail. Production authoring can provide masks and combine this layer with local or cloud image models later.

## Milestone 15: dependency-aware asset streaming

`AssetStreamManager` adds a general streaming scheduler above format-specific loaders:

- Manifest registration with dependencies, progressive quality levels, byte estimates, optional byte ranges, decode callbacks, and disposal hooks.
- Priority scheduling, bounded concurrency, in-flight request deduplication, retry policy, cancellation, progress reporting, and asynchronous queue flushing.
- A default Fetch path supports streamed response bodies and HTTP Range headers, while a custom loader hook can integrate packaged archives, workers, service-worker caches, or native stores.
- Resident assets use reference counts, pinning, last-use tracking, byte-budget enforcement, deterministic LRU eviction, and explicit release or eviction.
- Reports expose queue, in-flight, cache, bandwidth, eviction, failure, cancellation, and peak-memory statistics.

The manager schedules and retains decoded asset values, but it does not define a universal archive format, persist a browser cache, verify cryptographic content hashes, patch binary deltas, or automatically upload resources to a renderer. Applications still choose format loaders, dependency manifests, quality policies, and disposal behavior.

## Milestone 16: WebXR room meshes

The XR layer now consumes platform-provided room meshes through `WebXRRoomMesh`:

- Incremental ingestion of `detectedMeshes`, stable runtime identities, `lastChangedTime` geometry rebuilds, pose updates, and removal tracking.
- Typed vertex and index conversion into existing `Geometry` and `Mesh` objects with generated normals, bounds, semantic labels, and lifecycle cleanup.
- A root group can be attached directly to a scene for visualization, depth occlusion, collision-source extraction, or spatial queries.
- Label filtering, world-space nearest-bound queries, configurable materials, occlusion-material replacement, and mesh, vertex, triangle, and transition statistics are included.
- `WebXRAR` now accepts the `mesh-detection` feature and exposes the current raw detected mesh set.

Room reconstruction depends on browser and device support. This layer does not fabricate geometry when mesh detection is unavailable, guarantee closed or watertight rooms, correct platform semantic labels, persist scans, or define privacy and consent policy. Applications must treat captured room geometry as sensitive spatial data.

## Milestone 17: multi-screen off-axis frusta

The camera layer now exports `MultiScreenFrustum` for calibrated display walls and tracked viewers:

- Physical display planes are defined by lower-left, lower-right, and upper-left world-space corners and converted into generalized asymmetric projection matrices.
- Eye updates produce a dedicated existing `PerspectiveCamera` per enabled display, with deterministic frustum, basis, distance, viewport, and scissor state.
- Grid wall generation supports rows, columns, physical gaps, bezel compensation, wall orientation, pixel dimensions, and stable display IDs.
- Sequential rendering orchestrates existing renderer viewport, scissor, and render calls, while enabled display selection permits partial walls.
- Calibration state can be serialized and restored, and reports expose display, view, render, frame, and calibration counts.

This is single-renderer sequential orchestration. It does not provide cross-device frame lock, hardware swap synchronization, network transport, distributed scene replication, or automatic physical calibration. Those capabilities require platform-specific synchronization and calibration systems outside this API.

## Milestone 18: acoustic ray tracing

The audio layer now exports `AcousticMaterial` and `AcousticRayTracer` for deterministic geometric-acoustics simulation:

- Indexed, nonindexed, raw, and mesh-backed triangle geometry is combined into the existing CPU `BVH`, including world-transform baking and per-triangle material assignment.
- Configurable frequency bands model surface absorption, transmission, scattering, and distance-dependent air absorption.
- Seeded multi-bounce rays combine specular reflection with stochastic diffuse scattering, listener-sphere capture, direct-path visibility, transmission loss, energy termination, and bounded propagation distance.
- Trace results contain deterministic arrival times, distances, bounce counts, directions, occlusion state, and per-band energy.
- Impulse-response synthesis produces per-band and mono sample buffers, while analysis reports direct, reflected, early, and late energy, clarity at 80 milliseconds, and center time.
- Statistics expose BVH builds, traces, rays, segments, reflections, arrivals, and triangle tests.

This is a CPU geometric-acoustics baseline. It does not model diffraction, wave interference, phase, moving-medium Doppler effects, dynamic BVH refits, automatic material inference, production HRTFs, or hardware acoustic acceleration. Applications must choose material coefficients, ray budgets, update cadence, and their Web Audio convolution or binaural integration.

## Milestone 19: procedural Foley

`ProceduralFoley` generates deterministic PCM clips without requiring an `AudioContext`:

- Built-in concrete, wood, metal, dirt, grass, and glass profiles describe hardness, roughness, damping, and resonance.
- Seeded footstep, impact, scrape, and rolling synthesizers combine filtered noise, modal resonances, contact envelopes, ridges, and secondary impacts.
- Custom material profiles, event dispatch, timeline mixing, gain control, normalization, and generation statistics are included.

This baseline synthesizes stylized contact audio. It does not infer contacts or materials from physics, reproduce measured recordings, perform machine-learned sound matching, or automatically spatialize and mix clips.

## Milestone 20: handle-based navmesh crowds

`NavmeshCrowd` adds a deterministic fixed-step crowd layer above any existing `findPath`-compatible navmesh:

- Generation-checked handles address agents stored in structure-of-arrays position, velocity, target, speed, acceleration, radius, and state buffers.
- Path requests, waypoint following, acceleration limits, arrival detection, bounded substeps, and deterministic local separation are built in.
- Agent iteration, snapshots, stale-handle rejection, capacity limits, path-failure accounting, and detailed reports support simulation integration.

This is local steering rather than full reciprocal collision avoidance. It does not implement ORCA, dynamic navmesh carving, animation and root-motion coupling, hierarchical pathfinding, or distributed crowd ownership.

## Milestone 21: spatial portals

`SpatialPortal` and `PortalSystem` provide linked-plane traversal and visibility primitives:

- Calibrated portal planes expose local coordinates, aperture tests, zones, metadata, and serializable links.
- Position and direction transforms preserve relative portal-space coordinates while applying the required facing reversal.
- Swept crossing tests, earliest traversal selection, transformed velocity, recursion-bounded camera-view descriptors, and zone visibility traversal are included.
- Portal configurations serialize and restore deterministically, with crossing, teleport, visibility, and recursive-view statistics.

This baseline provides spatial math and orchestration, not a complete portal renderer. Stencil masking, oblique near-plane clipping, render-target scheduling, physics broadphase migration, audio propagation, and network authority remain external integrations.

## Milestone 22: CRDT multiplayer state

The world layer now exports `CRDTDocument`, `CRDTPresence`, and `SceneCRDTBridge` for transport-independent collaborative state:

- Lamport timestamps, actor sequence numbers, version vectors, deterministic actor tie-breaking, operation deduplication, and delta generation support unordered and repeated delivery.
- Last-writer-wins registers and tombstones, additive distributed counters, and observed-remove sets converge across peers while preserving concurrent additions.
- Documents support operation listeners, full snapshots, restoration, peer merges, version-based deltas, and deterministic reports.
- Ephemeral presence packets provide monotonic per-actor updates, stale-packet rejection, explicit clocks for deterministic expiry tests, and configurable time-to-live.
- `SceneCRDTBridge` binds existing `Object3D`-compatible entities and synchronizes position, quaternion, and scale without replacing the existing scene API.

This is a state-convergence layer, not a networking service. It does not provide transport, authentication, encryption, durable databases, server authority, anti-cheat policy, interest management, schema migration, or automatic conflict resolution for application-specific invariants.

## Milestone 23: WebXR depth sensing

`WebXRDepthSensing` consumes platform-provided CPU or GPU depth information:

- CPU depth buffers and `getDepthInMeters` implementations normalize into meter-space arrays with optional temporal smoothing.
- Pixel and normalized sampling, real-versus-virtual occlusion tests, full occlusion masks, depth copies, and camera-space point-cloud generation are included.
- GPU depth textures remain exposed for renderer integration without pretending they are synchronously CPU-readable.

Depth quality and availability are device-controlled. This layer does not infer unavailable depth, fill holes, calibrate sensors, or guarantee consistent accuracy across devices.

## Milestone 24: tracked XR anchors

`WebXRAnchorStore` provides stable runtime identities and metadata around platform anchors:

- Anchors can be created from hit-test results or frame transforms, discovered through `trackedAnchors`, updated from reference-space poses, filtered by label, and queried by nearest position.
- Tracking-loss transitions, platform deletion, deterministic IDs, statistics, and serializable pose snapshots are built in.
- Serialized snapshots restore as explicitly virtual anchors and can seed application state without claiming platform relocalization.

Persistent native anchors and relocalization remain dependent on browser and device APIs. A serialized pose is not equivalent to a platform-persisted spatial anchor.

## Milestone 25: pluggable intelligence runtime

The runtime layer now exports `FunctionIntelligenceProvider` and `IntelligenceRuntime`:

- Local and cloud-classified providers declare capabilities, priority, availability, and function-based invocation without coupling the engine to a model vendor.
- Deterministic routing can prefer local providers, fall back across failures, select a specific provider, enforce timeouts, pass cancellation signals, and expose attempt statistics.
- Registered tools carry descriptions and schemas, execute through explicit allowlists, return structured results or errors, and support bounded provider follow-up rounds.
- Async-iterable streaming, provider and tool introspection, and cloned request metadata support application-specific inference, embeddings, planning, or content workflows.

This layer does not embed credentials, choose trust policy, host models, moderate content, estimate billing, or provide network transport. Applications remain responsible for provider security, privacy, consent, and output validation.

## Milestone 26: validated scene command runtime

`SceneCommandRuntime` provides an explicit mutation boundary for authored tools and intelligence-generated scene plans:

- Existing `Object3D`-compatible roots and objects retain their normal APIs while receiving stable command IDs through a separate registry.
- Allowlisted commands create factory-backed objects, remove objects, update transforms, set approved properties, and reparent hierarchy nodes.
- Whole transactions are preflight validated, application failures roll back already-applied commands, and prototype or unapproved property writes are rejected.
- Bounded undo and redo history covers creation, removal, transforms, properties, and hierarchy edits, while an audit log records accepted public commands.
- A serializable schema describes permitted operations, factories, and properties, and `executeResponse` consumes structured command arrays from the pluggable intelligence runtime without evaluating code.

This is an explicit scene mutation layer, not a security sandbox. Asset loading, arbitrary scripts, semantic correctness, user permissions, multiplayer authority, and trust decisions remain application responsibilities.

## Milestone 27: runtime permission and approval policy

`RuntimePermissionPolicy` adds an in-process authorization boundary for tools, automation, and scene commands:

- Principals receive direct grants or named roles containing allow patterns, deny patterns, resource scopes, and deterministic time-window quotas.
- Exact and wildcard capability matching uses explicit-deny precedence and a configurable default effect.
- Sensitive action and resource patterns can require bounded, expiring, limited-use approval tokens issued by the host application.
- Decisions expose stable reason codes, maintain bounded audit history, count allows, denials, approvals, and quota failures, and accept explicit clocks for deterministic simulation and tests.
- `SceneCommandRuntime` can enforce the policy per command with a configured principal or per-transaction principal and approval context before mutating the scene.

This is an in-process policy engine, not an identity or security service. Identity verification, cryptographic tokens, tamper-proof audit storage, server-side enforcement, and organizational policy distribution remain external responsibilities.

## Milestone 28: runtime telemetry

`RuntimeTelemetry` provides dependency-free in-memory observability:

- Named counters, gauges, raw observations, bounded events, and parent-aware spans accept explicit clocks for deterministic tests and replay.
- Histogram summaries include count, sum, range, mean, and interpolated p50, p95, and p99 values.
- Snapshots, merges, bounded retention, dropped-span accounting, and Chrome Trace Event export support diagnostics without selecting a telemetry vendor.

Export transport, durable retention, distributed trace correlation, privacy policy, and production sampling remain application responsibilities.

## Milestone 29: versioned state archives

`StateArchive` packages subsystem state into deterministic, size-bounded byte envelopes:

- Stable key ordering, format metadata, section codecs, codec versions, migration chains, restore callbacks, and archive inspection are built in.
- A checksum detects accidental corruption before decode, and newer unknown format or codec versions fail explicitly rather than being guessed.
- Applications can archive CRDT snapshots, telemetry, settings, simulation state, or custom data through registered codecs.

The checksum is deliberately non-cryptographic. Encryption, signatures, compression, durable storage, transactional filesystem writes, and application schema policy remain external.

## Milestone 30: deterministic workflow graphs

`WorkflowRuntime` orchestrates bounded in-process directed acyclic graphs:

- Stable topological compilation rejects missing handlers, missing dependencies, and cycles.
- Registered handlers receive dependency outputs and execution context, with per-node conditions, retries, timeouts, cancellation checks, and optional continue-on-error behavior.
- Checkpoints resume completed or skipped nodes, structured events describe attempts and outcomes, and optional telemetry records node spans.
- An optional `IntelligenceRuntime` handler routes workflow nodes through configured local or cloud intelligence providers without coupling graph execution to a model vendor.

This is deterministic in-process orchestration, not a distributed queue. Durable scheduling, sandboxing, worker isolation, exactly-once external effects, and cluster coordination remain external.

## Broader v9 program

Future tracks remain gated by concrete use cases, deterministic tests, browser validation, fallback behavior, documentation, and release criteria.

These are roadmap tracks, not completed features. Each becomes part of the supported API only after declarations, deterministic tests, browser validation, fallback behavior, documentation, and release gates are complete.
