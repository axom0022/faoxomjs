# WebGPU neural material decoding

`WebGPUNeuralMaterialDecoder` uploads quantized latent records produced by `NeuralMaterialCodec` and reconstructs complete material feature vectors in WebGPU compute.

Four signed 8-bit latent values pack into each `u32`. WGSL performs explicit sign extension, applies per-latent quantization scales, and evaluates the learned decoder basis plus feature means. Output is a tightly packed floating-point feature buffer suitable for deferred shading, path tracing, or material-table population.

Capacity grows geometrically. Decoder parameters remain shared across every material, while each material stores only compact latent words. The decoder can run as a batch compute pass or expose latent, scale, and decoder bindings with generated on-demand shading WGSL.

Optional readback supports diagnostics and conformance testing; normal rendering consumes the GPU output buffer directly.
