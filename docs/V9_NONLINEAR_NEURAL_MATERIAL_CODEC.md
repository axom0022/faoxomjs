# Nonlinear neural-material codec

`NonlinearNeuralMaterialCodec` complements the covariance codec with a trained multilayer autoencoder. The encoder maps full material feature vectors through a tanh hidden layer into a compact latent vector; the decoder reconstructs features through a second nonlinear hidden layer.

Training performs full encoder/decoder backpropagation with Adam, bias correction and deterministic initialization. Reconstruction MSE is recorded after every training run. Latents support per-channel signed-int8 quantization and dequantization.

`packDecoder()` stores the nonlinear decoder biases and matrices in GPU order. `shader()` emits a topology-specialized WGSL decoder using the same tanh network, allowing packed latent material records to reconstruct nonlinear correlated features during shading.
