# WebGPU deep transparency and refraction

`WebGPUDeepTransparency` resolves bounded per-pixel fragment lists entirely on the GPU. Raster, particle, or ray stages write 64-byte fragment records containing pixel index, depth, alpha, IOR, color, absorption, thickness, normal, and refraction scale.

A clear pass resets per-pixel locks, counts, revealage, overflow accumulators, and telemetry. The build pass acquires each pixel through bounded atomic locking, inserts fragments in depth order, and retains the nearest configurable layers. Fragments beyond the layer budget enter a weighted color/revealage tail instead of disappearing. Lock failures and overflows are counted explicitly.

The resolve pass performs front-to-back colored Beer–Lambert attenuation. Refractive layers compute transmitted directions with Snell’s law and sample displaced opaque background color. The deep result is written to an `rgba16float` texture.

External GPU producers can bind the fragment storage buffer directly; CPU uploads are also supported. No fragment lists or counts require CPU readback between build and resolve.
