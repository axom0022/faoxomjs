# Integrated WebGPU direct-lighting and VCM pipelines

## Direct lighting

`WebGPUDirectLightingPipeline` expands each shading point into decorrelated analytic/emissive proposals, dispatches the aggregate-power candidate mixer, and feeds the resulting device buffer directly into ReSTIR DI. It owns frame sequencing, candidate multiplicity, temporal/spatial reservoir execution, resize behavior, reset, and final bindings. Surface records remain GPU-resident and no candidate readback occurs.

## Vertex connection and merging

`WebGPUVCMPipeline` executes device vertex connection and hashed-grid merging over the same light/camera subpath arrays, applies a common progressive merge radius and light-path count, then composites both MIS-weighted strategy estimates into one GPU radiance buffer. Visibility arrays can be supplied from a batched shadow pass.

These orchestration classes are intentionally compatible with the existing wavefront queues: an application can generate surface or path-vertex buffers in earlier frame-graph passes and consume the exposed radiance buffers in reconstruction or accumulation passes.
