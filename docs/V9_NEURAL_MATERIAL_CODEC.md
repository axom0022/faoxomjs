# Neural material compression

`NeuralMaterialCodec` trains an optimal linear autoencoder over correlated material feature vectors. Training computes feature means and covariance, extracts an orthonormal latent basis through iterative eigensolving, and reports reconstruction MSE.

Encoding projects base color, roughness, metallic, transmission, spectral coefficients, or application-defined channels into a compact latent vector. Decoding reconstructs all channels through the learned basis. Per-latent signed 8-bit quantization uses independent scales and preserves zero exactly.

The packed decoder contains means followed by latent basis vectors. Generated WGSL reconstructs feature arrays directly from storage-buffer weights, allowing compressed material records to be expanded during shading without allocating full material textures.

This codec is deterministic, dependency-free, and suitable as a baseline or fallback for deeper nonlinear material networks. Compression quality remains measurable rather than being assumed.
