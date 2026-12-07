# FaoxomJS v9 impact

FaoxomJS v9 materially expands the engine while preserving the established `Scene`, `Mesh`, and `Vector3` object API.

## Objective change size

Measured against the synchronized v8 `main` baseline before final production-evidence tooling:

- 30 implemented architecture milestones.
- 167 changed files.
- 10,723 added lines and 69 removed lines.
- 51 deterministic Node test files in the production-hardened suite.
- Nine Chromium validation runners in the v9 browser suite.
- 112 release-audit checks.
- Eight systems exercised together by the integration soak test.

These are implementation and validation-size measurements, not claims of a universal speed multiplier.

## Major additions

- GPU-driven visibility, meshlet compaction, indirect commands, animation, deformables, clipmaps, virtual-texture residency, frame budgets, and structure-of-arrays/handle-oriented runtime paths.
- Temporal reconstruction, frame synthesis, radiance cascades, ray-query bridges, sparse-voxel reflections, layered materials, clouds, and weather.
- Quantized geometry, CSG, semantic LOD, dependency-aware streaming, and rollback foundations.
- Neural motion, rig retargeting, and UV texture painting/in-painting.
- WebXR room meshes, depth, anchors, hand/plane/light/haptics integrations, and controlled fallback behavior.
- Multi-screen off-axis frusta, geometric acoustic tracing, procedural Foley, crowds, and portals.
- CRDT state and presence, intelligence-provider orchestration, validated scene commands, runtime permission policy, telemetry, state archives, and workflow graphs.
- Stable modular entry points, declarations, migration documentation, package-consumer validation, and release audits.

## How it is better

- **Scale:** additive handle/SoA systems reduce reliance on per-object orchestration for high-volume workloads.
- **Determinism:** rollback, CRDT, workflows, archives, Foley, and test/benchmark fixtures provide repeatable behavior.
- **Capability:** v9 covers world streaming, collaboration, XR, audio simulation, controlled intelligence, and production operations that v8 did not expose as an integrated set.
- **Operational safety:** permission policy, command validation, telemetry, package audits, explicit limits, and evidence gates make limitations visible and testable.
- **Compatibility:** existing object-oriented APIs remain available, allowing incremental adoption rather than a mandatory rewrite.

## Performance interpretation

The v9 runtime benchmark records deterministic functional values and environment-specific timings, with checksum `a3807953`. The general benchmark also exercises geometry, traversal, physics, lighting, world, and runtime workloads.

No honest percentage speedup over v8 is claimed yet because a controlled, repeated v8-versus-v9 benchmark matrix on named GPUs, browsers, drivers, scenes, and downstream applications has not been completed. Performance evidence must be workload-specific; new GPU-driven paths are optional and do not make every existing object-API workload automatically faster.

## Production status

Local implementation and automated validation are complete for the repository scope. Stable `9.0.0` publication remains blocked by the seven real-environment evidence gates in `docs/V9_PRODUCTION_VALIDATION.md`.
