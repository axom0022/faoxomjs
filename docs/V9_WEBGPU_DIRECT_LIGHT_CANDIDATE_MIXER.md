# WebGPU direct-light candidate mixer

`WebGPUDirectLightCandidateMixer` combines analytic-light-tree and emissive-triangle proposals in one device compute pass. It chooses the proposal family using aggregate emitted power, then executes the corresponding hierarchy or alias-table sampler.

Each output retains the proposal kind, compact and source IDs, validity, conditional PDF, family probability, combined PDF, position, radius or barycentric coordinate, normal, area, emission, and power. Analytic candidates use a discrete combined PDF. Emissive candidates use an area-measure combined PDF; consumers convert it to solid angle at the shading point before BSDF MIS.

The mixer consumes the existing GPU sampler buffers directly, so tree refits and emissive-table rebuilds require no duplicate uploads. Shading-point and candidate buffers grow geometrically. Per-frame hashing and optional caller random values decorrelate candidate streams.

The output is designed for ReSTIR initial reservoirs, next-event estimation in wavefront tracing, and light-subpath seeding in VCM. Visibility and BSDF weighting remain downstream responsibilities.
