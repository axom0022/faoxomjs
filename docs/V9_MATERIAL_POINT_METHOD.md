# Material Point Method simulation

`MaterialPointMethod3D` implements sparse-grid MLS-MPM/APIC transfer for deformable continua. Particles carry mass, volume, velocity, deformation gradient, and affine velocity state. Quadratic B-spline kernels transfer mass and momentum to a transient grid.

The constitutive update uses compressible Neo-Hookean stress derived from Young's modulus and Poisson ratio. Grid velocities integrate gravity and enforce configurable world-boundary collision constraints. Grid-to-particle transfer reconstructs translational and affine velocity, advances particle positions, and updates deformation gradients.

Sparse string-keyed grid allocation keeps the portable reference proportional to occupied simulation volume. `packParticles()` provides stable GPU staging records, while telemetry exposes transfer work, occupied nodes, collisions, and steps. The implementation supplies a deterministic CPU reference for future WebGPU P2G, grid, and G2P kernels and can participate in `RealityKernel` conservation checks through `totalMomentum()`.
