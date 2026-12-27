# V12 headless Blender and Unreal parity program

## Contract

This is a staged V12.x engineering program, not a marketing claim. A subsystem is only marked equivalent after its public API, numerical robustness, determinism, performance envelope, serialization, cancellation, diagnostics, fuzzing, and representative production workloads pass permanent certification.

The target includes all headless subsystems: content creation, rendering, rigging, animation, simulation, world streaming, networking, scripting, cooking/build workflows, profiling, and automation. The runtime remains browser-capable and may provide optimized Node, native, or WASM execution lanes, but the implementation remains zero-dependency and does not bundle Manifold WASM.

## Release gates

### V12.2 — topology kernel, operators, and Boolean reliability

- Radial half-edge invariants under arbitrary manifold and intentionally non-manifold edits.
- Complete create/delete/split/collapse/flip/dissolve/poke/bridge/fill/inset/extrude/knife/loop-cut/rip/merge/duplicate/separate operator family.
- Selection history, element maps, custom data layers, stable IDs, transactional undo, and deterministic serialization.
- Adaptive robust predicates, intersection classification, coplanar handling, self-intersection diagnostics, repair, and exact-boundary Boolean certification.
- Seeded mutation fuzzing, sanitizer-style invariant checks, million-element memory/performance gates, and malformed-input rejection.

### V12.3 — surfaces, UVs, retopology, sculpt, and multiresolution

- Trimmed NURBS, knot insertion/removal, degree elevation, surface intersection, conversion, tessellation error bounds, and continuity diagnostics.
- LSCM/ABF-style unwrap solvers, pinning, seams, UDIM, density constraints, overlap detection, and production packing.
- Field-aligned quad remeshing, guides, symmetry, pole control, projection, shrinkwrap, and topology-flow metrics.
- Dyntopo, voxel remeshing, masks, face sets, brush textures, automasking, multires displacement grids, and out-of-core sculpt workloads.

### V12.4 — geometry nodes, materials, baking, and asset systems

- Typed field evaluation, domains, lazy execution, simulation zones, repeat zones, groups, instances, attributes, and a broad certified node catalog.
- Node-based physically based materials, spectral transport contracts, volume and hair shaders, AOVs, OSL-equivalent programmable shading contracts, and color management.
- Cycles-compatible bake categories, cages, ray distances, UDIM, selected-to-active, dilation, deterministic distributed tiles, and validation images.

### V12.5 — rigging, animation, hair, and simulation authority

- Edit/pose bones, constraints, drivers, shape keys, nonlinear animation, graph/dope-sheet data models, retargeting, IK/FK, corrective workflows, and animation layers.
- Curves-based grooming, interpolation, clumping, braiding, children, collisions, dynamics, cards, strand rendering, and LOD generation.
- Rigid, soft, cloth, fluid, smoke, particles, destruction, vehicles, crowds, and deterministic authoritative simulation with rollback and replay.

### V12.6 — offline and realtime rendering parity

- Unbiased progressive path tracing, MIS, light trees, path guiding, volumes, spectral transport, hair, subsurface, displacement, motion blur, depth of field, cryptomatte, AOVs, denoising contracts, checkpointing, and distributed tiles.
- Realtime virtualized geometry, global illumination, virtual shadows, world partition, foliage, terrain, reflection, atmosphere, postprocessing, and deterministic fallback tiers.

### V12.7 — bpy-scale automation and Unreal-scale runtime systems

- Stable object/data/operator/context/property/collection/dependency-graph API with reflection, registration, overrides, events, jobs, undo, and deterministic scripting.
- Scene cooking, asset registry, dependency scanning, derived-data cache, shader cooking, package streaming, world partition, networking, replication, RPC, prediction, replay, profiling, and deployment contracts.

### V12.8 — parity hardening and certification

- Long-duration fuzzing, adversarial geometry, corrupted assets, deterministic cross-runtime replay, device matrices, leak checks, crash recovery, compatibility suites, migration tools, and documented unsupported differences.
- No parity claim until the published matrix has no unqualified red cells for the agreed headless scope.

## Current implementation status

V12.1 provides the released procedural modeling and runtime foundation. The active V12 parity branch now carries permanent gates for expanded topology editing, robust predicates and intersection classification, the zero-dependency exact-kernel lane, NURBS, UV, retopology, sculpt and multiresolution, geometry-node fields and zones, material contracts, production baking, deterministic assets, deformation, animation layers, shape keys, constraints, drivers, groom dynamics, authoritative simulation, offline render coordination, reflective automation, deterministic replay, corrupted-state rejection, and serialization migration.

The production test chain includes the V12 modeling, topology, intersection, Boolean, exact-kernel, baking, deformation, simulation, rendering, automation, hardening, fuzzing, isolated Node main-thread/worker/child-process replay, and bounded-workspace gates. Physical GPU and XR-headset certification are excluded from the agreed headless scope and must remain explicitly identified as exclusions rather than passes.

The machine-enforced and human-readable unsupported-difference boundary is maintained in `docs/V12-UNSUPPORTED-DIFFERENCES.md` and by `UnsupportedDifferenceRegistry`.

The whole program is **not yet certified as Blender/Unreal parity**. `ParityCertificationMatrix` deliberately blocks program certification while cross-runtime/device-matrix evidence and the full headless parity gate remain pending. Known algorithmic limitations and unsupported differences must be retained in release documentation until replaced by certified implementations; subsystem API coverage or a passing focused fixture is not sufficient by itself to clear the program gate.
