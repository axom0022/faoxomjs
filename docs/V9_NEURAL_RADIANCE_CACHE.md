# Neural radiance cache

`NeuralRadianceCache` is an online multilayer radiance regressor for indirect transport. Inputs combine normal, roughness, direction, and multiband Fourier encodings of position and direction. Two ReLU hidden layers predict nonnegative RGB or basis radiance through softplus outputs.

Training uses weighted mean-square error, complete backpropagation, and bias-corrected Adam updates. A bounded reservoir-sampled replay store prevents memory growth and reduces correlation between adjacent path samples. Query and training representations are identical, and snapshots preserve topology, optimizer step, and parameters for deterministic captures or network transfer.

The cache is intended as a control variate or continuation estimate, not as an unverified replacement for path transport. Wavefront paths can record converged indirect targets and query the model at later bounces while retaining fallback rays and confidence policies.

`pack()` produces a contiguous GPU weight buffer. `neuralRadianceCacheWGSL()` emits matching dense-layer and softplus primitives parameterized by the trained topology for WebGPU inference integration.
