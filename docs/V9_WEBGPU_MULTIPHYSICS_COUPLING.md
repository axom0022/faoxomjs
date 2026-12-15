# WebGPU multiphysics coupling

`WebGPUMultiphysicsCoupler` exchanges momentum between device-resident MLS-MPM particles, FLIP/APIC particles and tetrahedral FEM nodes. A configurable interaction radius associates particles with nearby solid nodes, bounded by a maximum node search count.

MPM and FLIP stages accumulate relative momentum into fixed-point atomic FEM impulse records. The solid stage applies impulses to unconstrained nodes using nodal mass. Feedback stages then blend nearby particle velocities toward the updated solid velocity, providing bidirectional no-slip-style coupling rather than one-way collision response.

The coupler consumes the public bindings of all three solvers and performs no CPU readback. MPM or FLIP can be omitted, while FEM supplies the common deformable boundary. Radius, exchange strength, 2D fluid plane and fixed-point scale are configurable.
