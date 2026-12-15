# WebGPU VCM vertex connections

`WebGPUVCMVertexConnector` implements device-side vertex connection for wavefront-generated light and camera subpaths. It builds a power/path-density alias table for non-delta light vertices and samples a configurable number of connections per camera vertex.

The compute stage evaluates two-sided endpoint cosine terms, inverse-square geometry, camera/light throughput, visibility, proposal probability, and a power-heuristic MIS weight against the corresponding merge density. Results are averaged over connection candidates; output alpha records accepted visible connections.

Visibility can be supplied from a batched shadow-ray pass. Omitting it assumes visibility for diagnostics and tests, not production occlusion. Packed vertex records match the device merger, allowing the two VCM strategies to consume the same wavefront data representation.
