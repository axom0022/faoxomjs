# Changelog

## v14.0.2

- Added an analytic solid topology core with supported analytic curve and surface descriptors, stable names, shell validation, and tolerance inspection.
- Added transactional parametric feature history with dependencies, suppression, updates, reordering, snapshots, and deterministic evaluation.
- Added internal manufacturing tolerance conformance and a bounded engineering discipline extension platform.
- Expanded the capability inventory to 187 items with explicit external and unavailable boundaries for independent evidence and licensed proprietary formats.

## v14.0.1

- Added a product-neutral 180-item capability inventory with explicit production and partial boundaries.
- Added a public validation harness, evidence digest, submission template, and continuous validation workflow.
- Added internal-only full benchmarks, visual comparison measurement, and authoritative local service-operation evidence.
- Removed external library comparison benchmarks and product-comparison language from maintained documentation and benchmarks.
- Renamed documentation files to PascalCase and expanded tooling, benchmark, inventory, and evidence guidance.

## v14.0.0

FaoxomJS 14 completes the M0–M21 architecture and delivery program for the declared local CPU, headless-browser, and clean-consumer profiles.

- Added persistent state, deterministic simulation, atomic browser storage, bounded memory/causality, telemetry, and release-certified foundation contracts.
- Added production geometry, modifiers, Geometry Nodes, sculpt/retopology, UV/paint/bake/color, materials, rendering, animation, multiphysics, VFX, and audio systems.
- Added world/gameplay/UI, online security/modding, cinematics, XR policy, asset streaming, platform QA, and isolated research-world profiles.
- Added bounded plugin, schema, and shader/material/node authoring SDKs plus six executable workflow projects and seven end-to-end production-scenario gates.
- Promoted all 51 registered capabilities to production under explicit evidence and environment boundaries.
- Preserved exact synchronization with all 203 canonical implementation bodies from `faoxomjs-renderer 15.1.0`.
- Added release-governance manifests, SPDX 2.3 SBOM, browser-storage recovery certification, and isolated packed-consumer validation.
- Physical GPU/headset matrices, public-service deployment, app-store delivery, and npm/GitHub publication remain separate external gates.

See `docs/V14ReleaseNotes.md` and `certification/v14-release-manifest.json` for scope and reproduction commands.

## v13.1.0

- Updated the exact canonical renderer dependency to `faoxomjs-renderer 15.1.0`.
- Synchronized and certified all 197 canonical renderer implementation bodies, including the Renderer-owned `BlenderFidelityProfile` source.
- Preserved FaoxomJS as the complete engine and expanded cross-package identity certification from seven representative exports to all 52 focused Renderer-root exports while consuming Renderer 15.1's substantially smaller and faster root.
- Improved the synchronization gate so newly added canonical Renderer files are adopted without weakening exact body verification or host-specific import preservation.

## v13.0.0

FaoxomJS 13 adopts FaoxomJS Renderer 15 as its canonical renderer implementation while preserving FaoxomJS as the complete engine.

### Architecture

- Added the certified `faoxomjs-renderer 15.0.1` release as the engine's exact renderer dependency.
- The engine root, `/rendering`, and `/renderer` entries now re-export canonical renderer constructors from `faoxomjs-renderer`.
- Preserved constructor identity for WebGLRenderer, scene primitives, cameras, objects, materials, textures, and renderer math across both packages.
- Added permanent synchronization and drift validation for all 196 renderer implementation bodies.
- Renderer implementation changes now originate in the Renderer repository and are synchronized into FaoxomJS with host-specific import adapters preserved.

### Compatibility

- Physics, modeling, animation, audio, runtime, world, tooling, and other engine systems remain owned by FaoxomJS.
- Existing renderer implementation sources remain mirrored for engine-internal and standalone browser builds, but are certified against the canonical Renderer source.
- Requires the exact certified `faoxomjs-renderer 15.0.1` release.

## v12.8.0

FaoxomJS 12.8 adds the remaining modeling-workflow layer over the certified mesh, sculpt, UV, retopology, grooming, NURBS, and extension kernels.

- Added `PrecisionModelingSession` with units, grid and incremental snapping, axis and plane constraints, constrained translation/rotation/scaling, vertex snapping, measurements, selection, and undo/redo.
- Added `UVEditorSession` with UV selection, pins, seam marking, transforms, pixel-grid snapping, unwrap/pack integration, atlas diagnostics, and undo/redo.
- Added `RetopologyWorkbench` with domain selection, transactional topology operators, BVH surface projection, relaxation, automatic starting topology, and undo/redo.
- Added `SculptWorkbench` with reusable brush presets, interpolated path strokes, symmetry integration, dynamic-topology and voxel-remesh entry points, and workbench-level undo/redo.
- Added `HairGroomWorkbench` with strand selection, combing, cutting, exact-length and radius editing, mirroring, deletion, card/tube compatibility, and undo/redo.
- Added `ModelingInterchangeRegistry` with extensible codecs and certified OBJ, STL, PLY, and topology-JSON round trips.
- Added permanent workflow certification spanning precision/CAD-style editing, UVs, manual retopology, sculpt interaction, grooming, and interchange.
- Expanded `faoxomjs/modeling` from 139 to 145 exports while preserving all 857 root exports.

## v12.7.0

FaoxomJS 12.7 adds the next certified modeling phase: a usable Geometry Nodes workbench and transactional modeling-extension lifecycle.

- Added `GeometryNodeExecutionPlan` compilation with deterministic topological order, stale-plan rejection, cycle detection, duplicate-input detection, socket compatibility checks, unknown-type diagnostics, and unreachable-node warnings.
- Added `GeometryNodeDefinitionRegistry` with searchable categories, typed socket metadata, tags, descriptions, extension ownership, and replace/unregister lifecycle.
- Added `GeometryNodeEditorModel` with transactional node/link editing, positions, selection, duplication, bounded undo/redo, validated connection rollback, and deterministic serialization.
- Added production node evaluators for vector math, comparisons, switches, range mapping, certified mesh repair, triangulation, and topology-safe decimation.
- Added `ModelingExtensionHost` with dependency-checked atomic installation, clean uninstallation, activation hooks, node and modifier contributions, import/export codecs, custom validators, conflict detection, and rollback on failed installation.
- Added modifier registry discovery and reversible registration APIs.
- Expanded `faoxomjs/modeling` from 134 to 139 exports and added permanent workbench and extension certification while preserving all 857 root exports and existing runtime behavior.

## v12.6.0

FaoxomJS 12.6 begins the certified production-mesh program with scale-aware diagnostics, deterministic repair, and additional non-destructive modifiers. It is an incremental robustness release and does not claim full Blender parity.

- Added `ProductionMeshAnalyzer` diagnostics for degenerate and duplicate faces, repeated vertices, zero-length and non-manifold edges, inconsistent winding, isolated and bow-tie vertices, boundaries, disconnected components, non-planarity, sliver triangles, scale, and Euler characteristic.
- Added `ProductionMeshRepair` with deterministic invalid-face removal, vertex- and face-attribute-preserving rebuilds, optional welding and T-junction conformance, winding repair, loose-geometry removal, bounded hole filling, before/after reports, and strict output certification.
- Added cacheable `RepairModifier`, deterministic `TriangulateModifier`, area- or uniformly-weighted `WeightedNormalModifier`, and topology-certified `DecimateModifier` integration with `ModifierStack`.
- Preserved authored weighted normals when compiling topology to render geometry.
- Added permanent production-mesh validation for duplicate and loose removal, winding repair, hole closure, strict certification, triangulation, safe decimation, weighted normals, and modifier-stack composition.
- Expanded the focused `faoxomjs/modeling` surface from 128 to 134 exports while preserving all 857 existing root exports and constructor identity.

## v12.5.0

FaoxomJS 12.5 directly accelerates engine hot paths and reduces steady-state garbage without adding replacement APIs.

- Added allocation-stable compiled-world visibility evaluation: retained query/context/result storage and per-record LOD output replace per-object, per-frame temporary objects and bound closures; an alternating 20,000-object, 15-frame local fixture measured approximately 1.9x higher throughput.
- Added `ConservativeVisibilitySystem.testInto()` and `selectLodInto()` while preserving the existing allocating methods and their behavior.
- Reworked matrix decomposition to reuse scratch storage and scalar scale extraction; release validation measured approximately 6–8x over the former allocating algorithm in repeated local fixtures, with a permanent minimum 2x gate.
- Removed temporary quaternion/vector allocation from object rotation and translation operations, including specialized X/Y/Z paths.
- Removed temporary vectors from matrix look-at and temporary quaternions from axis rotation.
- Reduced quaternion mutation callbacks to exactly one per multiply or rotation-matrix conversion and removed allocation from unit-vector conversion.
- Reused scalar float/half conversion bit storage instead of allocating typed arrays for every value.
- Added permanent numerical-equivalence, callback-count, stable-storage, Float16, and hot-path performance gates.
- Rejected a proposed execution-plan cache rewrite after alternating benchmarks found regressions; the released plan implementation remains unchanged.

## v12.4.1

FaoxomJS 12.4.1 applies the complete-entry optimization directly to `faoxomjs` and removes the redundant `faoxomjs/full` entry.

- The default package root now resolves to the optimized single-module build with the same 857 runtime exports as the source barrel.
- Removed `faoxomjs/full`; applications should import `faoxomjs` directly.
- Retained focused subsystem entries for applications that need smaller surfaces.
- Rebuilt the root and subsystem entries as one shared optimized graph, preserving constructor identity across mixed root/subsystem imports and retaining focused-entry payload budgets.
- Moved export parity and a minimum 2.5x cold-import gate to the package root; validation measured approximately 2.8x while preserving subsystem interoperability.
- This corrects 12.4.0's entry-centric packaging: future feature work targets the engine implementation and optimizes the existing public API directly rather than introducing substitute entries.

## v12.4.0

FaoxomJS 12.4 adds certified low-memory mobile execution, an official PhysX C++/WASM bridge contract, cross-backend material compilation improvements, and optimized complete/fast entries.

- Added constrained, balanced, and performance memory profiles; deterministic budget eviction; a typed-array pool; and a resettable mobile frame arena.
- Added allocation-stable hardware instance grouping for low-end mobile GPUs with bounded batch and instance counts.
- Added `PhysXWasmBackend`, a bulk-transform, low-JS/WASM-boundary adapter for licensed/injected NVIDIA PhysX WASM builds. FaoxomJS does not redistribute a PhysX binary.
- Added cached GLSL/WGSL node-material compilation and allocation-reusing dual-backend output.
- Added photometric EV100 camera exposure, ACES tone mapping, and matching GLSL/WGSL shader functions.
- Added `faoxomjs/mobile` for mobile memory and batching primitives while keeping `faoxomjs/fast` within its permanent initial-payload budget.
- Added optimized single-module `faoxomjs/full` and `faoxomjs/fast` runtime entries while preserving the complete API and existing source entry.
- Removed duplicate legacy build artifacts from the npm tarball allowlist (they remain in the GitHub repository), reducing the packed release despite adding the optimized entries.
- Added a permanent gate requiring the optimized full entry to remain at least 4x faster than the source barrel with exactly the same exports; release validation measured approximately 5.5x (67.35 ms versus 371.55 ms) and the fast entry at approximately 8.2 ms. These are scoped software measurements, not universal device claims.

## v12.1.0

FaoxomJS 12.1 adds a code-first production modeling suite for creating high-detail assets without imported source models.

- Added weighted rational B-spline curves and tensor-product surfaces with adaptive curve sampling and configurable final tessellation.
- Added angle-chart UV unwrapping, deterministic atlas packing, seam-safe output, and four-component tangent generation.
- Added triangle-to-quad retopology with optional relaxation and BVH projection.
- Added symmetric sculpt brushes, bounded undo, regenerated normals/bounds, and multiresolution detail levels.
- Added serializable, cacheable, cycle-checked geometry node graphs with extensible node registration.
- Added deterministic guide-based hair grooming with realtime card and tapered tube output.
- Added import-free procedural generators for gears, beveled panels, staircases, hollow vessels, and modular facades.
- Added permanent code-modeling certification and an end-to-end high-detail generation example.

## v12.0.1

FaoxomJS 12.0.1 closes the remaining architectural gaps identified by the V12 source audit.

- Added unified scheduling for static, skinned, cloth, and destruction workloads with dormancy, dynamic bounds, probe-lighting refreshes, and shadow invalidation.
- Added centralized WebGPU, WebGL2, WebGL, and CPU fallback initialization with feature tiers and driver policy controls.
- Added worker-side GLB validation and compaction, optimized PAK generation, and content-addressed OPFS caching.
- Added a strict four-hook micro-kernel and independently versioned feature package boundaries while retaining compatibility exports.
- Added velocity and camera-angular-motion padding for conservative Hi-Z occlusion bounds.
- Passed the complete V12 release certification and dedicated architectural-gap validation.

## v12.0.0

FaoxomJS v12 is a renderer, simulation, world, asset, audio, XR, accessibility, diagnostics, and React integration release centered on deterministic compiled execution and complete WebGL2, WebGPU, and CPU fallback paths.

### Execution and certification

- Added typed compiled-world storage, conservative visibility, deterministic submission, frame arenas, reusable subsystem scratch, static geometry mega-buffers, and execution-cost orchestration.
- Accelerated initial world compilation by 5.04x, incremental compilation by 5.74x, conservative visibility by 1.86x, small-scene execution by 1.36x, and 1,000-instance animation setup by 123.47x versus V11 in seven alternating same-host median rounds.
- Added a canonical 65,536-object reference-scene profile with 16 submission batches and 128 MiB of explicitly accounted resources.
- Added permanent certification for steady-state structural reuse, fallback equivalence, camera-cut visibility, LOD continuity, cached preparation, draw-call budgets, and runtime shader-compilation counts.
- Added a strict completeness audit that distinguishes engine-owned implementation from physical-platform and application-policy boundaries.

### Procedural modeling

- Added a mutable radial half-edge topology kernel with triangle, quad, and n-gon faces, radial cycles, boundary loops, topology validation, edge crease weights, bevel weights, and GPU geometry compilation.
- Added a cacheable, serializable non-destructive modifier stack with Catmull-Clark subdivision, weighted creases, multi-segment general beveling, solidify, multi-axis mirror/bisect/weld, linear/radial/path arrays, procedural displacement, topology welding, smoothing, and Boolean modifiers.
- Added zero-dependency manifold SDF Boolean union, subtraction, intersection, smooth blending, seam filleting, mesh-to-SDF conversion, and closed marching-tetrahedra extraction alongside the fast BSP backend.
- Added variable-radius and variable-tilt profile sweeps, tapered/twisted path extrusion, morphing profile lofts, and advanced lathes.
- Added deterministic FBM, ridged, Worley/Voronoi, and Gabor surface noise; triplanar material projection; curvature, cavity, and local AO generation; and procedural height, normal, roughness, and AO data.
- Added skeleton-envelope watertight mesh generation with normalized skin weights plus RBF pose-space correctives and capsule-driven muscle bulging.
- Added the `faoxomjs/modeling` package subpath, declarations, documentation, and permanent modeling validation.
- Added transactional topology editing with undo/redo, split/collapse, inset/extrude, bridge/fill, triangulation, loop traversal, and UV/skin/morph/custom-attribute propagation.
- Added BVH-accelerated signed-distance and ray queries, field-gradient CSG normals, source UV/material transfer, concave sweep caps, UV-space ray-baked maps, PNG/PFM encoding, and physical-material triplanar integration.
- Added heat-diffused skin weights, CPU and shader dual-quaternion contracts, twist weighting, serializable pose correctives, volume-preserving muscles, asynchronous cancellable modifier evaluation, deterministic fuzzing, and modeling performance gates.

### Rendering and worlds

- Added GPU-driven visibility and indirect submission, virtualized geometry, radiance cascades, glossy radiance residency, sparse voxel reflections, temporal cloud weather, spectral transport, layered materials, translucent virtual shadows, and persistent streamed world clipmaps.
- Added native WebGPU BC7, ASTC, and ETC2 KTX2 retention with WebGL compressed-format selection.
- Added persistent procedural terrain edits, sparse tile streaming, generated patch topology and reusable clipmap uploads.

### Simulation, audio, and delivery

- Added exact linked-grid SPH, adjacency-accelerated XPBD, deterministic rollback and synchronization, threaded WASM physics, and rotational CCD certification.
- Added frequency-dependent diffraction, acoustic phase, dynamic acoustic geometry, RT60 analysis, and binaural impulse responses.
- Added the `faoxomjs/react-fiber` package subpath and permanent concurrent reconciliation, Suspense, event, portal, and identity validation.
- Retained the startup browser artifact within the 800,000-byte raw and 225,000-byte gzip release budgets.

### Release status

- Repository-owned implementation and local certification gates are complete.
- The `v12.0.0` source tag identifies this V12 release line.
- Physical low-, mid-, and high-device FPS, native GPU memory, load-time, draw-call, and XR measurements remain deferred release blockers.
- The npm package and hosted deployment are not published by the repository certification process.

## v11.0.0

FaoxomJS v11 is a coordinated engine and renderer release focused on compiled world execution, conservative visibility, exact adaptive simulation, deterministic parallel physics, lower frame latency, and a much smaller browser startup artifact.

### Runtime execution

- Added compiled world execution plans with reuse for large worlds and small scene fast paths.
- Added hierarchy revision tracking and constant time reuse checks for unchanged scenes.
- Added parallel worker task graphs with deterministic commit ordering.
- Added production worker pools with transferable data, shared buffers, and inline fallback.
- Reduced compiled runtime overhead by caching flattened scene structures and reusable preparation results.
- Preserved explicit invalidation for geometry, material, hierarchy, visibility, and LOD changes.

### Visibility and rendering

- Added conservative WebGL query and WebGPU Hi-Z evidence providers.
- Added multi-frame occlusion confirmation and evidence expiration.
- Added camera and object version invalidation to prevent stale visibility.
- Preserved LOD transitions and conservative rendering during uncertain evidence.
- Kept occlusion candidate counts unlimited.
- Integrated compiled world execution into WebGLRenderer and WebGPURenderer by default.
- Removed duplicate WebGL visibility work when the renderer already owns conservative occlusion.
- Reduced the measured 1,000 box compiled frame median from 1.60 ms to 0.50 ms in the headless WebGL2 certification workload.
- Reduced measured P95 frame time from 2.70 ms to 1.00 ms in the same workload.

### Simulation and synchronization

- Added exact adaptive subsystem orchestration for physics, NPCs, animation, audio, navigation, civilization simulation, and destruction.
- Added full, reduced, statistical, event-driven, and dormant execution levels.
- Added exact transition replay so higher fidelity resumes with complete prior simulation output.
- Added region synchronization with authority, sequencing, acknowledgements, correction, reconnect, and snapshot transfer.
- Added incremental rollback checkpoints and optimized full-state restoration.

### Physics

- Added active island scheduling foundations with deterministic ordering.
- Added sleeping validation and rejected unsafe sleep transitions.
- Added persistent manifold, CCD, rotational CCD, large-world origin, profiling, rollback, and determinism certification.
- Replaced per-step worker message fanout with persistent shared-memory worker loops and atomic epoch signaling.
- Improved certified threaded WASM median performance beyond the required 10 percent advantage.
- Reduced rigid stack P95 latency while preserving the certified final positions and physical error bounds.
- Added axis-aligned box collision and primitive vertex cache fast paths.

### Browser delivery

- Added the `faoxomjs/browser` startup-optimized entry point.
- Added the `faoxomjs/decoders` entry point.
- Deferred embedded Meshopt, Draco, and Basis payloads until decoder use.
- Reduced the browser module from 3,855,972 bytes to 745,806 bytes.
- Reduced the gzip artifact from 1,246,108 bytes to 211,247 bytes.
- Added reproducible browser artifact builds with esbuild.
- Added release gates for raw size, gzip size, required renderer exports, and decoder payload leakage.

### Object and transform performance

- Replaced per-object rotation synchronization closures with shared owner-aware callbacks.
- Reduced retained heap for the 20,000 object benchmark.
- Improved paired object creation, transform median, and transform P95 measurements.
- Preserved direct Euler and quaternion synchronization behavior.

### Advanced systems

- Added neural radiance baking, infinite radiance streaming, dynamic probes, material baking, and reality compilation.
- Added neural geometry, planetary precision, hybrid reconstruction, adaptive world simulation, and content systems.
- Added high precision rendering, shader LOD crossfades, persistent probe volumes, GPU diagnostics, and physical occlusion foundations.

### Validation

- Added maintained V10 compatibility assets and six executable validation tests.
- Added browser physics certification with real Chromium, cross-origin isolation, SharedArrayBuffer, and threaded WASM.
- Passed engine type checking, package dry runs, physics correctness, physics fuzzing, rotational CCD, renderer foundations, and 100,000 object execution certification.
- Passed renderer source mirror verification for 184 files, declaration checking, and package dry runs.

### Compatibility and migration

- The full modular package remains available from the primary package entry.
- The CDN module now targets the lean browser runtime.
- Embedded decoder constants moved from the root export to `faoxomjs/decoders`.
- Renderer peer dependency support advances to FaoxomJS 11.

## v9.0.0

FaoxomJS v9 is the stable release focused on GPU-driven rendering, deterministic runtime systems, large-world foundations, XR, collaboration, audio, and controlled intelligence integration.

### Added

- GPU-driven scene, visibility, animation, deformable, virtual-texture, clipmap, and indirect-command foundations.
- Temporal reconstruction, advanced lighting, ray-query bridges, radiance cascades, sparse voxel reflections, clouds, and weather.
- Rollback simulation, semantic LOD, CSG geometry, quantized geometry, and dependency-aware asset streaming.
- Neural motion, rig retargeting, and UV texture painting and in-painting.
- WebXR room meshes, depth sensing, tracked anchors, hand, plane, light, haptics, and AR integrations.
- Calibrated multi-screen off-axis frusta.
- Acoustic ray tracing and deterministic procedural Foley.
- Handle-based navmesh crowds and spatial portals.
- CRDT multiplayer state, ephemeral presence, and scene-transform bridging.
- Pluggable local or cloud intelligence routing, validated scene commands, and runtime permission policy.
- Runtime telemetry, versioned state archives, and deterministic workflow graphs.

### Compatibility

- Existing `Scene`, `Mesh`, `Vector3`, renderer, camera, material, and object APIs remain available.
- New high-performance and systems paths are additive.

### Release status

- FaoxomJS v9 has been merged into `main` and prepared for the `v9.0.0` tag and npm publication.
- Physical XR, physical multi-screen, named hardware GPU, downstream application, privacy, and server-security gates remain external release requirements.

## v10

### Advanced GPU execution

- Added `AdvancedFeatureExecutionSuite`.
- Added compilation reporting for ten advanced WGSL modules.
- Added actual GPU dispatch and readback for ReSTIR direct lighting.
- Added actual GPU dispatch and readback for foveated shading.
- Added actual GPU execution for VCM connection, hash-grid construction, merging, and composition.
- Added actual neural radiance cache inference.
- Added actual spectral path-tracing execution and image readback.
- Added support for custom advanced execution probes.
- Added structured environment, shader, probe, warning, and result evidence.
- Fixed VCM WGSL operator-precedence errors.
- Fixed a VCM `u32` and `f32` comparison error.
- Fixed VCM clear/build bind-group layout handling.
- Fixed foveated rate buffers to support GPU readback.

### Device-loss recovery

- Added `RecoveryResourceRegistry`.
- Added scene registration for recovery.
- Added custom resource restoration factories.
- Added optional resource-disposal callbacks.
- Added geometry index and attribute invalidation.
- Added material invalidation.
- Added texture invalidation.
- Added renderer scene-purge hooks.
- Added serialized recovery attempts.
- Added the `recovering` lifecycle state.
- Added recovery-result events.
- Added recovery-failure events and callbacks.
- Added `lastRecovery` to lifecycle snapshots.
- Added manual `recover()` support.
- Added WebGPU renderer recreation hooks.
- Added monitoring of replacement WebGPU devices.
- Added `WebGLRenderer.invalidateGpuState()`.
- Added `WebGLRenderer.recover()`.
- Added invalidation of WebGL programs, buffers, textures, instances, batches, shadows, extensions, render targets, and occlusion state.
- Verified three repeated WebGL loss/restoration cycles.
- Verified identical rendered pixel hashes after every recovery.

### Asset pipeline

- Added geometry signatures and geometry deduplication.
- Added material signatures and material deduplication.
- Added automatic compatible-mesh grouping.
- Added conversion of mesh groups into real `InstancedMesh` objects.
- Added configurable minimum instance counts.
- Added static, dynamic, and stream instance usage.
- Added custom `canInstance()` filtering.
- Added optional source-object retention.
- Added shared-resource ownership metadata.
- Preserved parent-relative transforms.
- Preserved visibility, render order, layer masks, and shadow state.
- Excluded skinned meshes from automatic instancing.
- Excluded morph-target meshes from automatic instancing.
- Excluded animated and explicitly protected objects.
- Excluded material-array meshes.
- Added geometry attribute pruning.
- Added configurable attribute allowlists.
- Fixed the pipeline to cache and return the complete asset result instead of only the optimization report.
- Improved asset disposal behavior.

### Visual certification

- Added `VisualGoldenSuite`.
- Added framebuffer RGBA capture.
- Added SHA-256 image fingerprints.
- Added nonblack-pixel and coverage measurements.
- Added mean RGB and RGBA measurements.
- Added minimum and maximum channel measurements.
- Added channel-tolerance comparison.
- Added maximum differing-channel ratios.
- Added maximum mean-error thresholds.
- Added support for expected hashes.
- Added support for expected pixel buffers.
- Added deterministic baselines for physical materials.
- Added deterministic baselines for sRGB textures.
- Added deterministic baselines for transparency ordering.
- Added deterministic baselines for directional shadows.
- Added deterministic baselines for transformed animation state.

### glTF

- Added `GLTFCertificationSuite`.
- Added support for URL, JSON, object, and `ArrayBuffer` inputs.
- Added inventory checks for scenes, nodes, meshes, primitives, materials, textures, animations, skinning, morph targets, cameras, and lights.
- Added minimum semantic requirements per fixture.
- Added custom semantic validators.
- Added optional render-output validators.
- Fixed animation discovery when clips are stored under scene `userData`.
- Fixed morph-target detection so empty morph containers are not counted.
- Certified eight Khronos sample assets:
  - Box
  - BoxTextured
  - AnimatedCube
  - SimpleSkin
  - MorphStressTest
  - MetalRoughSpheres
  - AlphaBlendModeTest
  - TextureCoordinateTest

### React integration

- Added nested parent scene-graph context.
- Added `FaoxomObject`.
- Added `Primitive`.
- Added `createComponent()`.
- Added object construction from class and arguments.
- Added existing-object attachment.
- Added custom property attachment.
- Added automatic parent or scene insertion.
- Added prop synchronization.
- Added array-based setter support.
- Added object-copy support.
- Added automatic detachment.
- Added ownership-aware disposal.
- Added render invalidation after object changes.
- Added Suspense-compatible `useLoader()`.
- Added per-loader and per-URL asset caching.
- Preserved continuous and demand frame loops.
- Preserved prioritized frame subscriptions.
- Expanded React TypeScript declarations.

### Reliability

- Added `LongDurationReliabilityRunner`.
- Added frame-count and duration limits.
- Added warmup frames.
- Added batched browser yielding.
- Added configurable sampling intervals.
- Added per-frame callbacks.
- Added optional GPU synchronization.
- Added controlled context-loss injection.
- Added configurable restoration delays.
- Added stop-on-error behavior.
- Added explicit cancellation.
- Added mean, p50, p95, p99, and maximum frame-time reporting.
- Added JavaScript heap samples where supported.
- Added estimated memory-growth slope.
- Added render-call and triangle samples.
- Added frame-specific error reports.
- Completed a 6,000-frame workload with two successful recovery cycles.



### TypeScript

- Added declarations for advanced execution.
- Added declarations for visual goldens.
- Added declarations for glTF certification.
- Added declarations for long-duration reliability.
- Added declarations for recovery registries and reports.
- Added declarations for WebGPU recreation hooks.
- Added declarations for asset instancing and pruning.
- Added declarations for React object trees and loaders.
- Added WebGL invalidation and recovery declarations.
