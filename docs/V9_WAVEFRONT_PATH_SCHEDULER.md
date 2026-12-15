# Wavefront path scheduling

`WavefrontPathScheduler` separates path generation, intersection, material shading, shadow visibility, continuation compaction, and accumulation into explicit queues. This mirrors a WebGPU wavefront path tracer while retaining a deterministic portable implementation for algorithm validation and backend conformance.

The structure-of-arrays `WavefrontPathStore` tracks origins, directions, RGB or spectral-basis throughput, accumulated state, wavelength, destination pixel, depth, random state, and flags. Queue compaction carries only surviving paths into the next bounce. Shadow work is evaluated as a separate queue, allowing one final visibility query per direct-light sample.

The scheduler supports multiple samples per pixel, deterministic per-path random streams, emissive and environment contributions, arbitrary BSDF continuation weights, configurable Russian roulette, bounded depth, finite-throughput rejection, overflow accounting, and progressive accumulation.

`gpuBuffers()` packs 80-byte path records and 16-byte-header queues for direct storage-buffer upload. The exported `wavefrontQueueWGSL` provides matching path/queue layouts, deterministic random generation, and capacity-safe atomic queue appends with overflow telemetry.

Scene intersection, material sampling, direct-light proposals, and visibility are callback contracts. They can therefore be backed by the existing packed BVH, virtual geometry, GPU light tree, ReSTIR reservoirs, spectral materials, or application ray providers without duplicating scheduling semantics.
