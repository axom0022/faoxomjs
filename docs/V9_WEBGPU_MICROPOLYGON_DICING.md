# WebGPU shared-edge micropolygon dicing

`WebGPUMicropolygonDicer` converts triangle patches into displaced micropolygons entirely in compute passes. A screen-space edge pass projects control points, combines projected size with displacement-frequency bounds, and atomically requests power-of-two edge levels.

Repeated relaxation passes propagate the maximum level through connected shared-edge IDs. Adjacent patches therefore converge on identical edge rates instead of independently producing cracks. The number of propagation passes is explicit and configurable for the maximum expected patch-graph diameter.

The dicing pass atomically reserves bounded vertex and index ranges, evaluates a displacement texture at barycentric lattice vertices, interpolates normals and UVs, and emits indexed triangle grids. Compare-exchange reservations prevent counters from exceeding capacity; failed patches increment overflow telemetry without out-of-bounds writes.

Output buffers are directly usable as WebGPU vertex and index sources. Patch records retain shared-edge identities, projected displacement bounds, and physical displacement scale.
