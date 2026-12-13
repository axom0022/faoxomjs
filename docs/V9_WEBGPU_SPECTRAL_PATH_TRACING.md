# FaoxomJS v9 WebGPU spectral path tracing

`WebGPUSpectralPathTracingProvider` is a compute-backed hero-wavelength path tracer and a drop-in asynchronous provider for browser photo-mode accumulation.

## Transport

Each invocation launches one path per pixel with deterministic hashed sampling. The WGSL kernel supports:

- sphere intersections and packed median-split triangle BVH traversal;
- diffuse cosine sampling;
- rough metallic reflection;
- dielectric reflection and refraction;
- wavelength-dependent dispersive IOR;
- emissive materials;
- emissive-triangle area-light extraction;
- next-event light sampling with shadow rays;
- power-heuristic MIS between light and BSDF sampling;
- environment lighting;
- sRGB base-color plus linear normal/roughness texture arrays with filtered, repeating UV sampling;
- triangle barycentric UV interpolation, UV-derived tangent frames, and spherical UV/tangent generation;
- tangent-space normal reconstruction and texture-modulated rough reflection lobes;
- deterministic CPU resampling for mixed texture dimensions;
- Russian-roulette termination;
- analytic RGB-to-spectrum basis evaluation;
- CIE-style observer evaluation and XYZ-to-linear-RGB reconstruction.

Materials, spheres, triangles, BVH nodes, and emissive area-light records are packed into storage buffers. Material base-color, normal, and roughness maps are deduplicated per semantic, bounded by `textureSize`, resampled into common 2D-array layouts, uploaded with 256-byte row alignment, and sampled with linear repeat filtering. Base color uses `rgba8unorm-srgb`; data maps remain linear `rgba8unorm`. Camera and scene counts use a uniform buffer. Results are written to an `rgba32float` storage buffer that can remain on the GPU through `bindings()` or be copied to a map-readable buffer by `renderSample()` for compatibility with the progressive photo-mode interface.

The provider handles resize-driven resource replacement, deterministic sample indices, explicit command encoding, direct submission/readback, diagnostics, and resource disposal.

## Acceleration boundary

The GPU backend parallelizes path transport across pixels. Triangles are reordered into a median-split BVH with packed bounds, leaf ranges, and a bounded 64-entry WGSL traversal stack; spheres remain a compact linear list. Dynamic scenes with unchanged triangle topology can call `refitTriangles()`. The provider preserves deterministic BVH leaf ordering, recomputes leaf and internal bounds bottom-up, refreshes triangle/UV records and emissive-light areas, and uploads only triangle, BVH, and light buffers without rebuilding material textures. Triangle-count or emissive-topology changes intentionally require `setScene()`.

Very large worlds should still supply virtual-geometry/ray-provider acceleration rather than treating this fallback kernel as a hardware ray-query implementation. Browser WebGPU still has no standardized hardware ray-query API.

## Certification boundary

Focused contracts validate resource packing, compute dispatch, resize, readback, WGSL spectral/intersection features, bindings, and cleanup against a deterministic fake WebGPU device. No physical WebGPU adapter is available, so shader-driver execution, visual output, GPU timing, and hardware throughput remain uncertified and must not be inferred from CPU benchmarks.
