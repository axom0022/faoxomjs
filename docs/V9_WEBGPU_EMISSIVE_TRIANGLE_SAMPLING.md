# WebGPU emissive-triangle sampling

`WebGPUEmissiveTriangleSampler` moves the portable `EmissiveTriangleSampler` alias table and triangle records to device storage. A compute pass emits independent light candidates without CPU readback.

The shader performs constant-time alias selection, uniform-area barycentric sampling, geometric-normal reconstruction, and reports both discrete selection and area-measure PDFs. Original source-triangle indices are preserved after filtering non-emissive or degenerate geometry.

Candidate records contain IDs, validity, PDFs, barycentrics, world position, normal, area, emission, and power. The same WGSL sampler and five-resource bind group can be embedded in ReSTIR, wavefront path tracing, or VCM stages. Candidate storage grows geometrically and can be reused across frames.

This is an importance sampler, not a visibility solver: consumers remain responsible for shadow rays, sidedness, BSDF evaluation, and area-to-solid-angle PDF conversion at the shading point.
