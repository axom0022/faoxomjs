# WebGPU MLS-MPM/APIC

`WebGPUMaterialPointMethod` executes the portable 3D material-point model on WebGPU. Particles use 128-byte records containing position, mass, velocity, volume, deformation gradient, APIC affine velocity and material identity.

Each substep dispatches four device kernels: sparse-grid clear, particle-to-grid transfer, grid force/boundary update, and grid-to-particle transfer. Grid nodes are claimed through atomic compare-exchange in a power-of-two hash table with coordinate verification and bounded linear probing. Mass and momentum accumulation use fixed-point atomics; node velocities return to floating point after transfer.

The particle-to-grid stage uses quadratic B-spline weights, APIC affine momentum and compressible Neo-Hookean stress from the deformation gradient. Grid-to-particle reconstructs velocity and affine motion, advects particles, and updates the deformation gradient. Bounds and gravity match the portable model.

The implementation exposes particle and sparse-grid buffers for rendering or multiphysics coupling. Physical GPU stability/performance certification and cross-solver coupling remain separate validation tasks.
