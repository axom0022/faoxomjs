# WebGPU ReSTIR final visibility

`WebGPUReSTIRVisibilityPass` closes the selected-sample visibility stage without tracing every ReSTIR proposal. After temporal and spatial reuse, `encodeRays()` converts each final reservoir into one packed shadow ray with an offset origin, finite light distance, analytic-light radius adjustment, proposal IDs, and validity flag.

A renderer traces the returned rays using its ray-query, BVH compute, or raster shadow backend and writes one scalar visibility value per pixel. `resolve()` then applies visibility to reservoir normalization, surface response, and selected-light emission, producing device-resident radiance.

`WebGPUDirectLightingPipeline` exposes `encodeShadowRays()` and `resolveVisibility()` for frame-graph scheduling around an application-selected visibility provider. This preserves backend independence while avoiding the biased assumption that all selected lights are visible.
