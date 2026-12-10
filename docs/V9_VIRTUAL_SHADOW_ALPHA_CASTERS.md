# FaoxomJS v9 alpha-tested and translucent virtual-shadow casters

`VirtualShadowAlphaCasterPipeline` adds material-aware caster coverage to virtual-shadow page rendering.

## Cutout shadows

Geometry supplies position and UV streams. The caster pipeline samples an alpha texture, multiplies by material/object opacity, and discards fragments below the configured alpha-test threshold. This supports foliage, fences, hair cards, decals, and other cutout geometry without casting solid silhouettes.

## Translucent coverage

Stochastic mode compares effective alpha against a stable pixel/frame noise function. Across accumulated or temporally filtered shadow samples, this approximates fractional transmissive occupancy while preserving depth-only virtual-shadow storage. Seeds can be controlled per caster.

## Integration

`VirtualShadowMap` now accepts caster extensions. Each extension receives the active page uniform, projection, virtual page, frame, and map before the render pass ends. Extensions may be externally owned or disposed with the map.

The bundled alpha pipeline includes:

- dedicated WGSL vertex/fragment stages;
- position and UV GPU buffers;
- indexed and non-indexed geometry;
- material or explicitly supplied alpha views and samplers;
- per-caster model, threshold, opacity, mode, and seed uniforms;
- deterministic CPU coverage helper for contract tests;
- resource caching, versioned geometry uploads, statistics, and disposal.

Stochastic coverage models scalar occupancy. Colored transmittance, refractive caustics, and volumetric attenuation require a separate colored-transmittance atlas rather than a depth-only shadow map.
