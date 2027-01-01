# M3 - Production Modifier Stack and Graph IR

Status: **production certified**. The aggregate local CPU/headless gate, package-wide suite, typecheck, and packed-consumer validation cover all roadmap deliverables and both M3 exit criteria.

## Immutable graph and incremental evaluator

`ModifierDAG` stores immutable node specifications and dependency lists, rejects missing dependencies and cycles, supports copy-on-write graph revisions, and has deterministic canonical serialization. `CompiledModifierEvaluator` compiles the reachable graph into topological order and evaluates only invalidated work.

Cache keys include the modifier specification, dependency keys, source position fingerprints/revisions, and preview/render mode. Explicit invalidation propagates to downstream nodes. The bounded cache reports hits, misses, evaluations, and evictions. Every evaluation records per-node provenance, cache use, duration, output identity, and structured failure diagnostics. `apply()` returns an owned result; `bake()` returns the result plus its provenance report and clears transient cache state.

## Modifier coverage

The production registry now composes:

- bevel, subdivision, array, mirror, solidify, weld, triangulate, quadrangulate, decimate, and weighted normals;
- certified/internal and exact/fast boolean paths already provided by the modeling kernel;
- shrinkwrap using the triangle BVH;
- general-grid lattice deformation;
- curve-frame deformation;
- bound surface and inverse-distance mesh-cage deformation;
- skeleton skin generation/deformation;
- screw generation, voxel remeshing, and SDF conversion;
- five-domain data transfer and UV transforms.

External operands, targets, curves, and cages are deliberately marked as external dependencies in modifier serialization rather than silently embedding mutable runtime objects.

## Cages, boundaries, and interchange

`EditableModifierCage` supports revisioned vertex edits, reset, modifier application, bake, and deterministic topology interchange. `OpenSubdivBoundary` registers optional external evaluators but always retains a certified internal Catmull-Clark fallback with explicit backend reporting. This is an adapter contract, not a claim of third-party certification.

The machine-readable audit is `certification/m3-audit.json`. It maps eight deliverable groups and two exit gates to permanent source and validator evidence.

## Permanent validation

Run:

```sh
npm run validate:m3:production
npm run validate:m3
```

The permanent suite covers:

- immutable graph construction, cycle rejection, and deterministic round trips;
- cold evaluation, complete cache reuse, source-change invalidation, explicit downstream invalidation, apply, and bake;
- shrinkwrap, lattice, curve, surface, and mesh-cage deformation;
- screw, remesh, SDF conversion, data transfer, and UV transforms;
- cage editing and round-trip interchange;
- external subdivision adapter selection and internal fallback;
- a 36-pair arbitrary-stack compatibility matrix;
- existing exact-kernel, deformation, production-mesh, modeling, and fuzz workloads.

Certification is local CPU/headless. It does not claim physical-device or GPU throughput.
