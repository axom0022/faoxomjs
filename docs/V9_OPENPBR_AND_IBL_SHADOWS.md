# v9 OpenPBR mapping and IBL shadows

## OpenPBRMaterial

`OpenPBRMaterial` accepts the OpenPBR 1.0 parameter vocabulary and maps supported lobes to `PhysicalMaterial`: base, metalness, diffuse/specular roughness, IOR, coat, fuzz, transmission, subsurface, thin film, and emission. `setOpenPBRTexture()` maps common texture channels to renderer-visible material maps while preserving every supplied channel in `openPBRTextures`. `toOpenPBR()` provides a serializable round trip.

Only version `1.0` is accepted. Unknown extension data can be preserved under `extras`. The current renderer approximates OpenPBR through its physical-material lobes; coat color/darkening, colored transmission and scatter anisotropy are retained as public parameters but are not yet exact reference-shader conformance.

## IBLShadowSystem

`IBLShadowSystem` stores deterministic Fibonacci-sphere visibility samples per probe. Static occluders can be baked and dynamic occluders updated under a per-frame probe budget. Static and dynamic visibility use the conservative minimum, and cosine-weighted sampling returns a scalar environment-light visibility value for a surface normal.

This CPU implementation works with objects that implement the FaoxomJS raycast contract. `applyToMaterial()` writes cosine-weighted probe visibility to the physical shader's `iblShadowVisibility` uniform, where it attenuates environment illumination without suppressing direct lights. Cost is proportional to probes × directions × raycast scene cost. It does not yet denoise or interpolate between probes. Applications should use spatial acceleration and modest update budgets. GPU ray-query generation and physical-hardware performance evidence remain future work.

## CSS colors

CSS strings use `ColorManagement.defaultInputColorSpace`, which defaults to sRGB, and convert to the linear working space. Passing `"srgb-linear"` to `setStyle()` opts out for already-linear values.
