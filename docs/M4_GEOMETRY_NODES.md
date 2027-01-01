# M4 — Geometry Nodes Procedural Platform

Status: **production certified**. The aggregate local CPU/headless gate, package-wide suite, typecheck, and packed-consumer validation cover every M4 roadmap deliverable and exit criterion.

## Typed IR and domains

`TypedGeometryNodeIR` validates node identifiers, links, single-input ownership, socket compatibility, 16 value types, and 12 geometry domains. Existing `GeometryField`, attribute capture, `GeometryInstances`, groups, and `GeometryNodeAsset` provide executable fields, domain attributes, instancing, reusable groups, and versioned assets with deterministic interchange.

Supported control/domain zones are geometry, curve, volume, point, strand, material, simulation, repeat, and foreach. Every collection zone enforces an element budget. Repeat and simulation zones retain their existing bounded subgraph execution and explicit simulation reset behavior.

## Execution planning

`GeometryNodeExecutionPlanner` compiles only reachable nodes, assigns CPU, WASM, or GPU backends from declared capabilities and available backends, and enforces node, link, and wall-time limits. Input and graph fingerprints provide incremental result reuse. Backend assignment is a validated planning contract; this milestone does not claim physical GPU or WASM throughput.

## Bounded optimizer

`GeometryEGraphOptimizer` supplies a deliberately small sound rewrite set: constant folding, additive/subtractive identities, multiplicative identities and zero, division by one, and double negation. Optimization is bounded by nodes, iterations, and time. Every applied rewrite records a before/after proof step. Deterministic extraction uses an explicit cost model.

`verify()` independently evaluates source and optimized expressions over caller-provided samples and rejects errors outside the declared tolerance. The permanent gate covers 128 randomized expression trees and 4,096 randomized assignments in addition to focused proof cases.

## Debugging and graph evolution

`GeometryNodeDebugger` retains bounded named probes and intermediate geometry. `GeometryGraphMigrationRegistry` performs sequential version migrations and deterministic graph diff/patch. `GeometryNodeAsset` provides parameterized reusable graph assets and round-trip serialization.

## Procedural constraints

`ProceduralConstraintRuntime` includes deterministic seeded PCG scattering, bounded WFC with backtracking reports, iterative constraint solving with convergence/relaxation diagnostics, and registered SMT adapters with enforced timeouts. SMT support is an adapter boundary rather than an embedded solver claim.

## Production workloads

The permanent workload composes:

- a 20,000-building procedural city scatter;
- a 50,000-instance foliage ecosystem;
- 4,096 character instances;
- a 120-step persistent simulation zone;
- all nine domain/control zones;
- CPU/WASM/GPU planning, incremental reuse, graph migration, patching, probes, PCG, WFC, constraints, and SMT timeout behavior.

The machine-readable coverage matrix is `certification/m4-audit.json`.

Run:

```sh
npm run validate:m4:production
npm run validate:m4
```

Certification is local CPU/headless and makes no physical-device performance claim.
