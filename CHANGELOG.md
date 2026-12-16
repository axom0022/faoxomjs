# Changelog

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
