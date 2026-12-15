# WebGPU tetrahedral FEM and fracture

`WebGPUTetrahedralFEM` moves tetrahedral StVK force assembly and integration to WebGPU. Node records contain rest position, mass, current position, constraint state, velocity and damping. Tetrahedron records contain indices, inverse rest matrices, volume, active state and current strain.

Each substep clears fixed-point force accumulators with gravity, assembles tetrahedral forces in parallel, and integrates unconstrained nodes. Assembly computes deformation gradients, Green strain, Lamé stress and volume-scaled nodal forces. Atomic fixed-point accumulation safely handles nodes shared by many tetrahedra.

Tetrahedra exceeding the configured strain threshold are deactivated and appended to a bounded fracture queue with overflow telemetry. Node, tetrahedron, force and fracture buffers remain device-resident for rendering, readback, or later cross-solver coupling.
