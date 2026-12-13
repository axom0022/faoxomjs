# v9 OpenPBR mapping and IBL shadows

## OpenPBRMaterial

`OpenPBRMaterial` accepts the OpenPBR 1.0 parameter vocabulary and maps supported lobes to `PhysicalMaterial`: base, metalness, diffuse/specular roughness, IOR, coat, fuzz, transmission, subsurface, thin film, and emission. `setOpenPBRTexture()` maps common texture channels to renderer-visible material maps while preserving every supplied channel in `openPBRTextures`. `toOpenPBR()` provides a serializable round trip.

Only version `1.0` is accepted. Unknown extension data can be preserved under `extras`. Coat color and darkening now participate in direct-light coat attenuation and coat specular color. Diffuse-transmission weight/color map to the dedicated back-hemisphere lobe, while specular transmission remains separate. Colored volume transmission and scatter anisotropy are retained as public parameters; exact image conformance still requires official reference scenes and tolerances.

## IBLShadowSystem

`IBLShadowSystem` stores deterministic Fibonacci-sphere visibility samples per probe. Static occluders can be baked and dynamic occluders updated under a per-frame probe budget. Static and dynamic visibility use the conservative minimum, and cosine-weighted sampling returns a scalar environment-light visibility value for a surface normal.

The CPU implementation works with objects that implement the FaoxomJS raycast contract. `updateDynamicGPU()` also accepts an injected ray-query provider and batches probe origins/directions with explicit near/far limits. `temporalBlend` stabilizes dynamic visibility, while `samplePosition()` interpolates the nearest probes by inverse squared distance. `applyToMaterial()` writes the resulting visibility to the physical shader's `iblShadowVisibility` uniform, attenuating environment illumination without suppressing direct lights.

CPU cost is proportional to probes × directions × raycast scene cost. GPU quality and speed depend on the injected ray-query implementation. Spatial denoisers beyond temporal blending and physical-hardware performance evidence remain future work.

## CSS colors

CSS strings use `ColorManagement.defaultInputColorSpace`, which defaults to sRGB, and convert to the linear working space. Passing `"srgb-linear"` to `setStyle()` opts out for already-linear values.
