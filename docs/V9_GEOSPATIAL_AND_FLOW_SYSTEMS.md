# v9 geospatial camera and particle flow maps

## Geospatial camera

`GeospatialCamera` stores its authoritative position in double-precision WGS84 ECEF coordinates and exposes geodetic latitude, longitude, and ellipsoid height. Local rendering coordinates use east, up, south axes: positive X is east, positive Y is up, and negative Z is north.

Public conversion helpers:

- `geodeticToECEF(latitude, longitude, height)`
- `ecefToGeodetic(x, y, z)`
- `camera.setGeodeticPosition(...)`
- `camera.setECEFPosition(...)`
- `camera.setOrigin(...)`
- `camera.localToECEF(...)`
- `camera.rebaseToCamera()`

The implementation performs no network access and has no provider dependency. Imagery, terrain, attribution, and tile selection belong in optional provider adapters. WGS84 conversion is ellipsoidal; geoid/mean-sea-level corrections require an external geoid model.

## Particle flow maps

`ParticleFlowMap` samples two-dimensional vector fields with bilinear interpolation. It supports floating-point signed data and unsigned normalized byte data, clamp or repeat addressing, XY or XZ projection, optional vertical channels, world bounds, and strength scaling.

`ParticleSystem` accepts `flowMap`, `flowMode`, and `flowInfluence` options. Supported integration modes are acceleration, velocity replacement, and velocity blending.

The current integration is deterministic and CPU-based. GPU particle systems require backend-specific texture bindings and compute-shader integration; this CPU implementation does not claim GPU flow-map support.
