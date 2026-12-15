# WebGPU FLIP/APIC fluid simulation

`WebGPUFLIPFluidSimulation2D` executes the portable staggered-grid fluid solver as WebGPU compute passes. Particle records contain position, velocity and APIC affine gradients. Fixed-point atomics scatter particle velocities and weights to MAC-grid faces, while cells are marked as fluid independently of transfer order.

Each substep clears the grid, performs particle-to-grid APIC transfer, normalizes face velocities, applies gravity and boundaries, computes divergence, executes ping-pong Jacobi pressure iterations, subtracts the pressure gradient, and transfers velocity back to particles. G2P blends PIC and FLIP updates, reconstructs affine gradients, and uses midpoint advection with domain clamping.

Particle, face-velocity, pressure and occupancy buffers remain device-resident and are exposed for rendering or multiphysics coupling. The implementation preserves the portable solver's dimensions, cell size, density, gravity, FLIP ratio and pressure iteration count.
