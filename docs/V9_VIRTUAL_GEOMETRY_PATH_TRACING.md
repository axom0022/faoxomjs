# FaoxomJS v9 virtual-geometry path-tracing integration

`VirtualGeometryPathTracingAdapter` bridges topology-changing streamed geometry snapshots to the WebGPU spectral path tracer without exposing partially rebuilt acceleration structures.

A source supplies asynchronous `snapshot()` results containing a scene, topology/material/texture versions, and optional missing page identifiers. The adapter requests missing pages through `requestPages()` and can wait for a refreshed snapshot before preparing acceleration.

Topology-stable updates call the active provider's `refitTriangles()` path. Topology, material, or texture-version changes create a complete staging provider, upload its scene and acceleration structures, and leave the active provider untouched. `commit()` swaps a ready candidate only at a frame boundary. Superseded candidates are disposed, and previous active providers remain alive for a configurable retirement window before GPU resource destruction.

The adapter implements `encode()`, `renderSample()`, and `bindings()` forwarding, so it can serve both GPU-resident render paths and progressive photo-mode readback. Reports distinguish refits, rebuilds, commits, supersession, page requests, delayed retirements, and failures.

This contract supports streaming systems that can expose resident geometry snapshots. It does not prescribe a page codec or force the path tracer to traverse raster meshlet buffers directly. Physical WebGPU synchronization and throughput remain uncertified without hardware.
