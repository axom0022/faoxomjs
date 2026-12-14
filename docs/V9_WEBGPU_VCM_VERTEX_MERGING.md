# WebGPU VCM vertex merging

`WebGPUVCMVertexMerger` implements the device-side merging half of vertex connection and merging. Light and camera path vertices are packed into 64-byte records. A compute pass clears and builds an atomic hashed grid with collision-linked lists; a second pass probes the 27 neighboring cells for camera vertices.

Merge acceptance checks radius, surface-normal compatibility, and delta-path flags. Contributions use the disk kernel, light-path normalization, throughput, path densities, and a power-heuristic competition against vertex connection. Output alpha reports accepted merge count for diagnostics.

The radius follows progressive VCM shrinkage using the configured alpha. Buffer and hash capacities grow by powers of two, chain traversal is bounded, and hash collisions are resolved by position testing rather than assumed unique. This component complements the portable full VCM integrator and is suitable for wavefront-generated vertex streams.
