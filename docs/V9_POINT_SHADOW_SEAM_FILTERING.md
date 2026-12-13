# FaoxomJS v9 point-light virtual-shadow seam filtering

Six-face point-light shadows normally produce discontinuities when sampling switches abruptly between cube faces. `PointVirtualShadowSeamFilter` blends relevant virtual-shadow faces near major-axis boundaries.

## Weighting

The normalized light-to-fragment direction is split into positive and negative X, Y, and Z components matching the manager’s six-face order. Components within the configurable seam width of the dominant face receive normalized weights. Directions away from boundaries evaluate one face; edge and corner regions blend two or three faces.

## WGSL integration

The generated WGSL includes:

- six independent virtual page-table bindings;
- one shared physical depth-array binding;
- one shared comparison sampler;
- six projection matrices and light position;
- per-face virtual-page lookup;
- hardware depth comparison;
- normalized seam weights and blended visibility.

`uniformData()` packs all six matrices, point-light position, page-table dimensions, and quantized seam width into an aligned buffer. `bindings()` verifies that all faces share the same physical atlas and sampler. `VirtualShadowLightManager.pointViews()` exposes a validated six-view record.

A deterministic CPU weighting and sampling path is included for tests and non-GPU validation. Filtering addresses cube-face visibility seams; it does not replace ordinary per-page PCF or contact-hardening filters within each face.
