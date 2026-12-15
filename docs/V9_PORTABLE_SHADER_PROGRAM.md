# Portable structured shader programs

`PortableShaderProgram` extends the arithmetic SSA core with complete resource declarations and structured entry-point bodies. Programs declare validated structs, uniform/storage buffers, sampled textures, storage textures and samplers using explicit bind groups and bindings.

The structured statement model supports typed immutable and mutable locals, assignment, storage writes, conditionals, range loops, explicitly bounded while loops, returns, barriers, discard, break and continue. Expressions support references, literals, indexing, members, constructors, calls, unary/binary operators and backend-correct selection.

Programs emit WGSL or GLSL ES 3.10 compute, vertex and fragment entry points. Compute workgroup sizes, WGSL builtins, storage access modes and GLSL set/binding layouts are preserved. Validation rejects duplicate resources, duplicate bindings, undefined references, invalid identifiers and unbounded while loops.
