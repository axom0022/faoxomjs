# FaoxomJS v9 competitive performance contract

Performance work must preserve public features, behavior, declarations, and test coverage. Source remains readable and modular; benchmark wins may not be created by deleting features, disabling correctness paths, reducing benchmark output quality, or shipping a benchmark-only build.

## Implemented CPU fast paths

- Object transforms keep scalar snapshots instead of allocating two snapshot objects per node. This lowers object construction memory and garbage-collector pressure without changing transform behavior.
- Clean scene nodes skip local matrix composition and world-matrix multiplication.
- WebGL render collection reuses the scene-level matrix update and only repairs objects mutated during traversal, avoiding a second world-update call for every visible mesh.
- `Vector3.normalize()` performs one inline squared-length calculation and preserves zero-vector behavior.
- Existing frozen-scene matrix, light, render-queue, program, buffer, and texture caches remain available. No renderer or material feature was removed.

## Reproducible comparison

Run:

```sh
npm ci
npm run benchmark:engines
npm run benchmark:engines:quick
```

The benchmark uses the pinned development versions of FaoxomJS 9.0.0, Three.js 0.186.1, and Babylon.js 9.26.1 in one Node process. It measures a 20,000-node clean graph, a graph with one percent of transforms changed, and 20,000 object constructions. Warmups, medians, p95 values, raw samples, versions, and configuration are emitted as JSON.

`benchmark:engines:quick` requires at least a 1.25× geometric-mean FaoxomJS lead over each comparison engine across those CPU workloads. The committed current-sandbox result is `reports/V9_ENGINE_BENCHMARK_CURRENT.json`.

## Interpretation and limits

These results demonstrate only the named CPU workloads under the recorded runtime. They are not a universal claim that every FaoxomJS operation is faster, and they do not establish GPU, driver, browser, mobile, XR, memory-bandwidth, shader-compilation, loading, or visual-quality superiority. GPU comparisons require equivalent scenes, output settings, shader features, resolution, warmup, timing queries, and physical hardware. No physical-hardware evidence is claimed.

Performance regressions should be evaluated from repeated same-machine runs. Absolute timings from different hosts are not directly comparable. The benchmark keeps raw samples because garbage collection and shared-host scheduling can produce outliers.
