# v9 WebGPU particle flow maps

`GPUParticleComputeSystem.setFlowMap()` uploads a `ParticleFlowMap` as an `rgba32float` WebGPU texture and rebuilds the compute pipeline with bilinear flow sampling. The upload path pads rows to WebGPU's 256-byte copy alignment.

Supported field behavior matches the CPU path:

- XZ or XY simulation planes;
- clamp or repeat addressing;
- signed floating-point and unsigned-normalized source encoding;
- optional vertical channel;
- acceleration, velocity replacement, and velocity blend modes;
- field strength and world-space bounds.

Flow parameters use a 48-byte aligned uniform buffer. Particle, parameter, flow texture, and flow-parameter bindings share one compute bind group. `dispose()` destroys all owned buffers and textures.

The contract is validated with a deterministic fake WebGPU device, including WGSL generation, four bindings, texture row alignment, parameters, dispatch count, and disposal. Physical WebGPU hardware performance and driver behavior remain unverified in this environment.
