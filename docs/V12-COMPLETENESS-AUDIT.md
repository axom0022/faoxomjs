# FaoxomJS V12 completeness audit

This audit separates engine-owned release requirements from browser, device, service, and application boundaries. A boundary is not represented as an engine implementation gap unless V12 promises to own it.

## Engine-owned capabilities

| Area | V12 implementation | Permanent evidence | Disposition |
| --- | --- | --- | --- |
| Compiled world execution | Typed execution plans, cached flattening, incremental updates, deterministic submission | `validate-execution-optimization.mjs`, `certify-execution-optimization.mjs` | Complete |
| Steady-state navigation | Reused compiled plan and typed stores; no structural compile, resize, or visibility-record growth after warmup | `certify-v12-reference-scene.mjs` | Complete locally |
| Submission | CPU fallback, WebGL2 instancing and multi-draw, WebGPU indirect commands and render bundles | V12 foundations and reference-scene certification | Complete |
| Visibility | Conservative camera/object invalidation, evidence aging, multi-frame confirmation, LOD hysteresis and blending | execution optimization and reference-scene certification | Complete |
| Shader preparation | Parallel WebGL compilation support, asynchronous WebGPU compilation, diagnostics and persistent cache | V12 foundations and Chromium GPU certification | Complete |
| Static geometry storage | Generation-safe static mega-buffers, compaction and GPU upload | V12 foundations | Complete |
| Renderer fallback | WebGL2, WebGPU, and CPU submission retain equivalent compiled records and batches | reference-scene certification | Complete locally |
| Virtual shadows | Directional, spot, point, sampled area-light views, alpha occupancy, and depth-aware colored transmission | V12 foundations and Chromium shader certification | Complete; applications choose caster material policy |
| Radiance | CPU reference cache, native GPU directional cache, glossy residency, SVO and temporal completion | V12 foundations and Chromium shader certification | Complete |
| Animation | GPU palette skinning and crowd paths consume final palettes from the animation graph and retargeting systems | V12 foundations | Complete; palette production is an explicit subsystem boundary |
| Navigation | Deterministic navmesh crowd and local steering | V12 foundations | Complete for promised baseline; ORCA and dynamic carving are not V12 claims |
| Portals | Spatial transform, linked visibility, synchronization primitives and renderer hooks | V12 foundations | Complete for engine-owned abstraction; application render policy owns stencil composition |
| XR | Session flow, anchors, hit tests, light estimation, floor planes, depth ingestion, room meshes and passthrough hooks | V12 foundations | Complete API; physical platform behavior requires device certification |
| Rollback | Deterministic snapshots, deltas, replay and hash validation | V12 foundations and execution validation | Complete; cross-architecture floating-point identity is not claimed |
| Acoustics | Material absorption, transmission, reflection, diffraction, phase, dynamic geometry and binaural impulse synthesis | V12 foundations | Complete |
| Assets | Native compressed KTX2 targets, mesh decoding, pak streaming, signatures, encryption hooks and archival paths | V12 foundations | Complete |
| React | Concurrent reconciliation, stable identity, Suspense loading, events, portals and package subpath | `validate-react-fiber.mjs` and clean consumer | Complete |

## Platform-owned boundaries

The following require capabilities supplied by the browser or physical device and cannot be truthfully certified by a repository-only run:

- Native GPU driver performance and memory accounting.
- XR anchor persistence and relocalization.
- XR depth accuracy, room-mesh semantic accuracy and passthrough behavior.
- Multi-display swap synchronization and hardware calibration.
- Browser cache and device-storage latency.
- Hardware haptic fidelity.

These are covered by the deferred physical-device matrix and remain release blockers where the locked V12 gates require measurements.

## Application-owned boundaries

The following are integration policy rather than missing engine functionality:

- Credentials, model hosting, billing, moderation and network consent for intelligence providers.
- Server authority, identity verification and durable audit retention.
- Durable queues and exactly-once behavior for external workflow side effects.
- Portal stencil style and oblique clipping policy.
- Authored animation graph, joint constraints and final skin-palette policy.
- Asset-specific UV seam masks and semantic in-painting policy.
- Telemetry transport and retention; V12 remains local-first by default.

## Release conclusion

All repository-owned V12 implementation and local certification work is complete. The only open release blockers are the explicitly deferred physical low-, mid-, and high-device measurements against the canonical reference-scene profile. No remote push, tag, npm publication or public release is authorized until those measurements pass.
