# FaoxomJS v9 virtual-shadow light expansion

`VirtualShadowLightManager` coordinates virtual-shadow maps across heterogeneous light types under one global page budget.

## Light coverage

- directional lights use the existing camera-centered orthographic clipmaps;
- spot lights use perspective virtual-shadow projections derived from position, target, cone angle, near plane, and range;
- point lights use six 90-degree perspective virtual-shadow views;
- rectangular, tube, and generic area lights use configurable sampled perspective views;
- applications may provide exact projection matrices through `shadowMatrices`.

## Scheduling

Feedback requests from all enabled light views are merged and sorted by request weight, light priority, view weight, level, and stable identifiers. A single global page budget prevents each light from independently consuming the frame budget. Requests are deduplicated per view before allocation and rendering.

## Dynamic behavior

Movement signatures detect position, target, cone, range, or intensity changes and invalidate affected views. Bounds can invalidate one light or the entire set. Registration limits, enabling/disabling, bindings, reports, and deterministic disposal are explicit.

`AdaptiveCinematicPipeline` recognizes the manager’s combined feedback API while retaining compatibility with a single `VirtualShadowMap`.

## Remaining boundaries

Area-light shadowing is a sampled approximation. Alpha-tested and translucent caster shading requires caster-pipeline material integration. Physical WebGPU validation, visual-reference tests, omnidirectional seam filtering, and shared physical-page atlases across maps remain certification/depth work.
