# Portable shader intermediate representation

`PortableShaderIR` provides a typed, deterministic SSA-style representation for generated rendering and compute functions. Functions declare typed parameters, ordered single-assignment instructions, and an explicit return value. Validation rejects unsupported types, duplicate symbols, use-before-definition, and invalid returns.

The optimizer performs scalar and vector constant propagation, arithmetic/dot/selection folding, and dependency-driven dead-code elimination. Side-effecting instructions can be retained explicitly. Optimized functions are revalidated before emission.

Backends currently emit equivalent WGSL and GLSL function source with mapped scalar/vector types, constructors, arithmetic, normalization, dot products, and conditional selection. The IR is intentionally constrained rather than accepting arbitrary shader source, providing a foundation for material compilation, render-graph specialization, shader fuzzing, and backend conformance comparisons.
