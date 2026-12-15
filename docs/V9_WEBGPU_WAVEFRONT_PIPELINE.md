# WebGPU wavefront queue pipeline

`WebGPUWavefrontPipeline` executes path-tracing work as GPU-resident queues rather than a monolithic per-pixel kernel. It owns ping-pong active/next queues plus hit, shadow, and independent sink queues, structure-of-arrays-compatible path records, stage payload records, and indirect dispatch arguments.

Every stage is a topology-specialized WGSL compute pipeline. Before dispatch, a one-thread preparation kernel clamps the input count, clears both output queues and overflow counters, and writes indirect workgroup arguments. The stage then executes with `dispatchWorkgroupsIndirect`, so inactive paths consume no shader invocations and queue counts never require CPU readback.

The exported stage prelude defines bounded atomic append, overflow telemetry, invocation-to-path lookup, path/payload records, and stage settings. Stages can attach a second bind group for scene BVHs, materials, light trees, ReSTIR buffers, volume grids, or neural-cache output.

Queue roles swap after each bounce. Capacity, path stride, payload stride, bounce limits, dispatch counts, uploads, and resizes are reported. Distinct queue binding validation prevents read/write aliasing that WebGPU would reject.
