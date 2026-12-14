# ReSTIR GI and reflection reservoirs

`ReSTIRIndirectLighting` extends reservoir reuse to one-bounce indirect transport and reflection samples. Candidates retain their secondary position, normal, incident radiance, proposal density, and source primary position.

Temporal and spatial reuse re-evaluate every sample at the destination primary surface. Default reconnection computes the solid-angle Jacobian from source and destination distance-squared and secondary-surface cosine ratios. Custom shift mappings can replace or reject samples for specular chains, rough reflections, animated geometry, or participating media.

Primary validation uses depth and normal consistency, temporal history has explicit age and effective-sample limits, and visibility is tested only for the final selected sample. The same implementation supports `gi` and `reflection` target/contribution contracts.

The WGSL library exports matching reconnection-Jacobian and pairwise-MIS primitives for integration into wavefront compute stages. The portable implementation supplies deterministic estimator validation before device-specific execution.
