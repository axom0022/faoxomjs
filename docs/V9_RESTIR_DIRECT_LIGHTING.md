# ReSTIR direct-light reservoir sampling

`ReSTIRReservoirSampler` implements deterministic initial, temporal, and spatial reservoir resampling for direct illumination. It is a portable reference implementation and scheduling layer for validating the same mathematics used by WebGPU compute passes.

Each initial candidate carries a proposal PDF and target density. `ReSTIRReservoir` performs weighted reservoir updates, stores aggregate weight and effective candidate count, and computes the final unbiased normalization. Reused reservoirs are re-evaluated at the destination surface rather than copying stale target values.

Temporal reuse supports motion reprojection, geometric/material validation, disocclusion rejection, history age limits, Jacobian correction, and effective-history clamping. Spatial reuse supports multiple rounds, deterministic blue-noise-like neighbor selection, surface validation, Jacobian correction, and sample-count limiting. Visibility is evaluated once for the final selected sample.

The exported `restirDirectLightingWGSL` contains matching GPU reservoir update, merge, normalization, hash, and random functions. Its sample payload is a generic `vec4<u32>` so pipelines can encode analytic-light IDs, emissive primitive IDs, barycentrics, light-tree leaves, or environment-map coordinates.

The implementation deliberately separates target density from RGB contribution. This preserves weighted-resampling correctness while allowing spectral, polarized, or multi-channel contributions to share a scalar selection metric.
