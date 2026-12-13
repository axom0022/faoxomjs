# FaoxomJS v9 glossy directional radiance

`GlossyDirectionalRadianceCache` complements the diffuse L1 spherical-harmonic cache with a learned mixture of spherical-Gaussian radiance lobes per probe.

## Representation

Each probe stores a configurable bounded set of directional lobes containing a normalized axis, sharpness, RGB amplitude, confidence, representative hit distance, and age. Incoming samples merge with the closest compatible lobe; angularly distinct samples replace the weakest lobe only when all slots are occupied. Temporal blending stabilizes direction and radiance without collapsing opposite highlights into a diffuse coefficient.

Sampling trilinearly interpolates neighboring probes and analytically evaluates every lobe around the requested reflection direction. Material roughness lowers effective lobe sharpness, broadening highlights while preserving sharp directional separation for smooth surfaces. Values are finite-clamped and cascades use camera-snapped grids.

`GlossyProbeRayGenerator` deterministically emits full-sphere probe rays and preserves individual ray directions instead of averaging them into a diffuse normal. It accepts batched or scalar tracing providers, injects hit/environment radiance, and records hit/miss statistics.

The cache supports invalidation, snapshots, restoration, upload providers, adaptive-pipeline glossy sample/ray updates, and a renderer-facing WGSL evaluator (`glossyRadianceEvaluationWGSL`).

## Certification boundary

Focused tests validate directional separation, roughness broadening, deterministic ray-provider injection, interpolation, invalidation, serialization, and WGSL contracts. They do not constitute physical WebGPU visual certification. Spherical-Gaussian cache radiance does not replace per-pixel reflection visibility, parallax correction, or final BRDF/Fresnel evaluation.
