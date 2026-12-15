# WebGPU geometry-CRDT adapter

`WebGPUGeometryCRDTAdapter` converts the authoritative `GeometryCRDT` state into stable GPU vertex, index, face-material and indirect-draw buffers. Live records are sorted by CRDT identity, polygon faces are deterministically fan-triangulated, and missing/deleted references are excluded by the authoritative graph.

A topology signature distinguishes positional edits from structural changes. Position-only operations update the vertex buffer without rebuilding indices; edge splits, face extrusion, deletion and merged topology trigger deterministic remeshing and indirect-command replacement. Buffer capacities grow geometrically.

Three compute stages clear normal accumulators, atomically accumulate area-weighted triangle normals, and normalize per-vertex output. Fixed-point accumulation avoids unavailable floating-point atomics. The resulting buffers can be consumed directly by raster, ray-query, virtual-geometry ingestion, or export passes.
