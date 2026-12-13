# FaoxomJS v9 virtual-geometry stress certification

`VirtualGeometryStressCertification` is a deterministic, bounded-memory stress and analytic visibility-reference harness for very large virtualized scenes.

## Workload

The harness represents a configurable grid of hierarchical geometry tiles without allocating every logical triangle. A default 128×128 workload represents more than 67 million source triangles; tests certify a 160×160 workload representing 209,715,200 logical triangles.

For every camera frame it performs:

- perspective frustum projection;
- screen-error LOD choice;
- deterministic importance ordering;
- asynchronous-style page request and load budgets;
- bounded LRU page residency;
- coarser resident fallback selection;
- draw-call and triangle-budget enforcement;
- software depth-tested visibility-ID rasterization;
- per-frame and aggregate FNV visual-reference hashes;
- coverage, memory, fallback, eviction, and budget diagnostics.

The coarsest procedural hierarchy level is always available as the no-hole fallback, matching the runtime requirement that missing fine pages resolve to resident ancestors. Detailed pages consume the configured residency budget and are evicted deterministically.

## Certification

A run fails if it exceeds draw, triangle, or residency budgets, or if visibility coverage drops below the requested threshold. Identical configuration and camera paths must produce identical frame hashes and aggregate visual hashes.

This certification detects selection instability, holes, nondeterministic residency, unbounded memory, and budget regressions without creating hundreds of millions of physical triangles.

## Evidence boundary

The generated image is an analytic visibility-ID reference, not a physically shaded screenshot. The harness is CPU deterministic and does not claim physical WebGPU throughput, driver correctness, visual material fidelity, or hardware memory behavior. Those require the separately documented physical-device certification pass when compatible hardware is available.
