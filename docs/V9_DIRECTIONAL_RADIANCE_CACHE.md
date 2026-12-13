# FaoxomJS v9 directional radiance cache

`DirectionalRadianceCache` provides cascaded, temporally stabilized, low-frequency directional indirect lighting.

## Representation

Each probe stores first-order real spherical harmonics independently for red, green, and blue. This preserves directional variation that scalar RGB irradiance volumes lose while keeping probe storage and filtering bounded.

## Updates

- world-space samples are assigned to the smallest containing cascade;
- radiance is projected into L1 SH using the sample direction;
- repeated updates use configurable temporal blending;
- sample distance is tracked separately for leak detection;
- cascades follow a cell-snapped center to avoid sub-cell instability;
- cache state supports deterministic snapshot and restoration.

## Propagation and leak suppression

Six-neighbor propagation fills nearby invalid probes and smooths existing probes with configurable decay. Propagation is rejected when recorded hit distances differ beyond the configured cell-relative threshold. Applications can inject a geometry-aware `barrierProvider(start, end)` for walls, closed portals, depth fields, or ray queries.

## Dynamic invalidation

World-space bounds invalidate every intersecting probe cell across all cascades. This supports moving geometry, destruction, doors, streamed cells, and emissive changes without flushing the whole cache.

## Runtime integration

`AdaptiveCinematicPipeline` accepts injected radiance samples and invalidation bounds, resolves temporal updates, performs requested propagation, and invokes an upload provider. Existing `RadianceCascadeGI` remains the WebGPU scalar-volume implementation; the directional cache supplies the richer CPU reference and upload contract.

Physical-device GPU propagation, high-order glossy lobes, ray-generated samples, and visual-reference certification remain separate backend work.
