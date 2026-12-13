# FaoxomJS v9 GPU directional-radiance propagation

`GPUDirectionalRadianceCache` uploads the cascaded RGB L1-SH cache to WebGPU storage buffers and propagates it with compute passes.

## GPU propagation

- all cascades are packed into contiguous coefficient, validity, and distance buffers;
- coefficient and validity storage use ping-pong buffers;
- one compute invocation processes one probe;
- each probe gathers six direct neighbors;
- hit-distance discontinuities reject likely cross-wall leaks;
- propagation decay and cascade cell size are supplied per dispatch;
- empty probes can gain validity from neighboring radiance;
- repeated iterations alternate buffers without read/write aliasing;
- resulting storage bindings can be consumed directly by lighting shaders without CPU readback.

## Ray-generated injection

`DirectionalProbeRayGenerator` emits deterministic hemisphere rays for selected probes and cascades. It accepts either:

- a batched `traceRays(rays, context)` provider, suitable for GPU ray-query, BVH compute, native, or service-backed implementations; or
- an individual `trace(ray)` provider.

Returned radiance and hit distance are averaged into directional probe samples, temporally resolved by the CPU reference cache, and uploaded before GPU propagation. Misses can sample an environment callback or constant environment color.

`AdaptiveCinematicPipeline` now recognizes `radianceRayProvider`, performs ray injection, and encodes GPU propagation into the frame’s command encoder.

Browser WebGPU currently has no standardized hardware ray-tracing acceleration-structure API. The implementation therefore does not claim native hardware RT when a provider is not supplied; compute BVH or injected native providers use the same batched contract.
