# WebGPU neural radiance-cache inference

`WebGPUNeuralRadianceCache` uploads a trained `NeuralRadianceCache` directly to WebGPU storage buffers and evaluates arbitrary batches in a compute pass. Generated WGSL exactly matches the CPU model’s two ReLU hidden layers and softplus RGB output.

Inputs may be pre-encoded feature vectors or scene samples encoded by the source model. Capacity grows geometrically, preserving bounded allocation churn. Weights can be refreshed after online CPU training without rebuilding the pipeline when topology is unchanged.

`encode()` records inference into an existing command encoder and exposes the output buffer for render-graph composition without readback. `infer()` adds a staging copy for diagnostics or CPU consumers. Reports track capacity, parameter count, dispatches, uploads, bytes, samples, and readbacks.
