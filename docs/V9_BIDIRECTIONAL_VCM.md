# Bidirectional path tracing and vertex connection/merging

`BidirectionalVCMIntegrator` combines camera-emission hits, bidirectional vertex connection, and progressive vertex merging. Camera and light subpaths carry throughput, forward/reverse and complete path densities, delta flags, medium identity, and application payloads in `VCMPathVertex`.

`VCMVertexMap` stores non-delta light vertices in a radius-sized spatial hash and performs exact-radius neighborhood queries. Vertex merging uses the normalized disk kernel `1 / (πr²N)` and progressively contracts the radius using the configured alpha parameter.

Connection and merging strategies use power-heuristic MIS against supplied alternative-strategy densities. Delta vertices are excluded from invalid connection and merging strategies. Visibility, BSDF/phase products, geometry factors, medium transmittance, and strategy-density enumeration remain explicit callbacks so the integrator can compose with surface, volume, spectral, and virtual-geometry backends.

This portable reference establishes strategy accounting and deterministic validation. GPU implementations can use the same vertex records with radix-sorted spatial keys or hashed append buffers while retaining the estimator contracts.
