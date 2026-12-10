# FaoxomJS v9 bundled browser path tracer

`BrowserPathTracingProvider` is a genuine deterministic path-tracing backend for `BrowserPathTracedPhotoMode`.

It includes:

- perspective cameras with jittered pixel sampling;
- optional thin-lens depth of field;
- spheres and indexed application-provided triangles;
- a median-split triangle BVH with slab traversal;
- Lambertian cosine-weighted transport;
- rough metallic reflection;
- dielectric reflection/refraction with Schlick Fresnel;
- emissive materials;
- constant or callback-provided environment lighting;
- Russian-roulette path termination;
- deterministic per-pixel/per-sample random streams;
- linear floating-point RGBA output and detailed traversal statistics.

The provider is bundled and has no third-party dependency. It is intentionally a CPU reference/fallback backend: it provides real light transport and deterministic fixtures, but does not claim interactive high-resolution performance. A WebGPU backend can implement the same `renderSample(scene, camera, options)` contract and use the existing progressive photo-mode accumulation unchanged.

Current material transport does not yet include texture filtering, participating media, explicit light sampling, multiple importance sampling, spectral wavelengths, motion blur, or skinned/deformed geometry. Those are depth extensions rather than being represented as already complete.
