# Reality-kernel subsystem representation adapters

`RealitySubsystemAdapterSet` materializes canonical reality entities into explicit render, physics, network and simulation representations while preserving truth as the authoritative source.

The render adapter provides transforms, high/low large-world positions, resources, bounds and visibility. The physics adapter provides mass, shape, velocities, constraints and backend handles. The network adapter emits quantized deterministic state, authority and ownership. The simulation adapter carries dynamic state, energy, temperature and activity.

Adapters install as validated reality levels and support promotion, compression and synchronization into subsystem-specific sinks. Existing handles survive rematerialization where appropriate. Built-in validators reject non-finite transforms, negative mass and malformed energy, while kernel conservation laws still govern level transitions.
