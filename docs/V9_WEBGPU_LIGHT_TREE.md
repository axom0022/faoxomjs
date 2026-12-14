# WebGPU light-tree sampling

`WebGPULightTreeSampler` uploads `GPULightTree` hierarchy nodes, leaf ordering, and analytic-light records into WebGPU storage buffers. Node layout matches the portable builder’s packed 48-byte representation.

Sampling traverses the hierarchy using aggregate power divided by conservative squared distance to each child bound. Every branch probability is accumulated into the exact discrete light PDF. Multi-light leaves perform a second distance-aware power selection and include its conditional probability.

The generated WGSL function can attach directly to ReSTIR candidate generation, wavefront shading, or standalone compute. The standalone candidate pass accepts shading positions and returns selected light index, validity, PDF, and hierarchy bound.

Tree refits or rebuilds can be re-uploaded without changing shader topology. Runtime settings bound traversal depth and minimum distance, preventing singular importance estimates and unbounded shader work.
