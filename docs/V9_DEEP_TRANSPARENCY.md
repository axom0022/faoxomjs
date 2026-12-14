# Deep transparency and refraction

`DeepTransparencyResolver` stores a depth-sorted list of transparent fragments per pixel rather than collapsing visibility into a single weighted layer. Each fragment carries color, alpha, spectral absorption, physical thickness, index of refraction, normal, and refraction scale.

Front-to-back resolution accumulates colored Beer–Lambert transmittance and preserves layer ordering. Refractive layers derive a transmitted direction from Snell’s law and can sample a displaced opaque background through an application callback.

Memory is bounded by a configurable deep-layer count. Excess fragments enter a weighted blended overflow tail with revealage, retaining stable approximate contribution instead of being discarded. This combines accurate nearest layers with bounded worst-case storage.

The WGSL library provides matching fragment layout, spectral transmittance, and sorted fixed-array insertion primitives for per-pixel GPU implementations.
