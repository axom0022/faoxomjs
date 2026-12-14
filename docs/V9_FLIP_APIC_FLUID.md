# FLIP/APIC incompressible fluid simulation

`FLIPFluidSimulation2D` implements marker-particle fluid transport over a staggered MAC grid. Particle velocities and affine APIC gradients transfer to grid-face velocities with bilinear kernels. The previous grid is retained for FLIP velocity increments, while PIC interpolation supplies a stable configurable blend.

Grid integration applies external acceleration, solid and domain boundary conditions, computes cell divergence, solves the pressure Poisson system iteratively, and subtracts the pressure gradient to produce approximately divergence-free velocity. Grid-to-particle transfer reconstructs velocity and the local affine velocity Jacobian. Midpoint advection advances particles with reduced trajectory error.

The solver exposes solid-cell authoring, pressure iteration controls, FLIP/PIC blending, divergence diagnostics, transfer counts, and collision telemetry. It is a deterministic portable reference for later WebGPU particle-to-grid, pressure, and grid-to-particle kernels.
