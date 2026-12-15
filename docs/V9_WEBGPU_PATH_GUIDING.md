# WebGPU path-guiding training and sampling

`WebGPUPathGuidingField` learns directional transport distributions entirely in GPU storage buffers. World positions map into a bounded sparse hash table. Cells are claimed through atomic state transitions with coordinate verification and bounded linear probing, avoiding CPU-managed spatial maps.

Wavefront training records contain position, direction, contribution, and generating PDF. A compute pass applies inverse-PDF weighting, maps directions into equal-solid-angle bins, quantizes importance to fixed-point integers, and accumulates evidence with standard WebGPU atomics.

A two-pass commit first clears cell totals, then atomically exchanges training evidence, applies decay and a nonzero prior, updates frozen sampling weights, and reconstructs totals. Separating training and sampling epochs prevents proposal distributions from changing during a path batch.

The generated sampling WGSL locates a spatial cell, enforces minimum evidence, samples its directional CDF, draws uniformly within the selected solid-angle bin, and returns the exact density per steradian. Its bind group can attach directly as group one of a `WebGPUWavefrontPipeline` stage.
