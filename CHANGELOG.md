# Changelog

## 9.0.0

FaoxomJS v9 is a stable-release candidate focused on GPU-driven rendering, deterministic runtime systems, large-world foundations, XR, collaboration, audio, and controlled intelligence integration.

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

- The v9 development branch has been pushed and prepared for `9.0.0`, but it has not been merged, tagged, published, released, or deployed.
- Physical XR, physical multi-screen, named hardware GPU, downstream application, privacy, and server-security gates remain external release requirements.

See `docs/V9_ARCHITECTURE.md`, `docs/V9_MIGRATION.md`, and `docs/V9_RELEASE_READINESS.md`.
