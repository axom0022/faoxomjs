# v9 built-in physics contract

The built-in CPU physics world provides fixed-step accumulation, rigid-body integration, broadphase pairing, contact impulses and friction, constraints, sleeping, AABB-based CCD against static bodies, ray queries, and state snapshots.

Rigid bodies now expose unsigned `collisionGroup` and `collisionMask` bitfields. A pair is processed only when both masks admit the other body's group. `isSensor` bodies report overlap callbacks without positional or velocity impulses.

`PhysicsWorld.raycast()` accepts query filtering by group/mask, excluded body, sensor inclusion, predicate, and first-hit mode. The legacy third-argument excluded-body form remains supported. Snapshot/restore preserves dynamic transform, velocity, force, sleep, controller, accumulator, and simulation-time state for rollback of a world with an unchanged body/controller topology.

## Limits

The built-in solver is deterministic only for the same JavaScript runtime, insertion order, timestep, and topology; cross-engine bitwise determinism is not guaranteed. CCD uses expanded static AABBs rather than exact convex sweeps. Collision filtering is 32-bit. Snapshot data does not recreate bodies, shapes, constraints, or callbacks. High-end production requirements may use the optional injected Havok adapter or another provider.
