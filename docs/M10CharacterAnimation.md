# M10 - Rigging, deformation, animation, and motion synthesis

M10 promotes the engine-owned character stack and its Renderer-owned GPU bridge to production under local CPU/headless certification.

## Rigging and deformation

The stack includes editable armatures and rest poses; transform constraints and drivers; FK/IK blending, pole vectors, joint limits, two-bone and spline IK; humanoid role mapping and cross-proportion retargeting; root motion; shape keys; linear and dual-quaternion skinning; heat weights; twist distribution; pose-space correctives; delta/volume-preserving muscle deformation; and GPU shader paths. Existing animation layers, F-curves, dope-sheet data, NLA-style layering, state machines, blend trees, compression, and driver graphs share deterministic serialization.

## Contact and synthesis

`FullBodyContactIK` predicts foot and hand targets, projects contacts onto terrain, constructs support polygons, emits root-balance corrections, and supplies spine/look/eye aim outputs. `MotionSynthesisController` performs bounded feature, phase, style, fatigue, injury, and continuity matching. Optional neural selection requires source/hash/license provenance; deterministic analytical matching remains available.

## Active ragdolls

`ActiveRagdollController` uses reduced joint coordinates, bounded PD control, limits, strength and fatigue, support/balance state, fall detection, and recovery transitions. State and statistics are serializable.

## Facial and secondary motion

`FacialMuscleSystem` exposes all 52 ARKit-compatible channels, FACS-oriented outputs, visemes, timestamped audio alignment, smoothing, and wrinkle/tension maps. `SecondaryMotionSystem` provides bounded Verlet-style strand, hair, and gear chains with constraints and sphere collisions.

`ProductionAnimationGPUBridge`, owned by the Renderer, packs stable bone matrices, morph weights, secondary points, LODs, and versions for crowd submission without inflating the synchronous renderer root.

## Certification

The permanent corpus covers six body proportions from 0.55× to 2.4×, 120 contact frames, 240 motion frames, fall and recovery, 52 facial channels, 240 secondary-motion frames, and a 1,000-character GPU upload workload. Maximum root-retarget error is below 0.000000024; measured average planted-foot slip is below 0.000000000000000001 in the deterministic fixture. Existing production deformation and modeling workflow suites remain aggregate gates. Results are local CPU/headless; no unavailable physical-device performance claim is made.
