# M11 production multiphysics

M11 certifies deterministic local CPU/headless contracts for rigid/articulated integration, bounded XPBD, VBD and TGS-style constraint graphs, IPC-style barriers and continuous sphere collision, sparse grid MPM materials, existing tetrahedral FEM/fracture systems, coupled fluid forces, finite-difference dynamics gradients, and stable shared CPU/GPU layouts.

## Scope and precision

`ConstraintGraphSolver` compiles islands and conflict colors, applies bounded iterations, reports diagnostics, and snapshots state. `IPCBarrierSolver` reports convergence or an explicit bounded-iteration failure and computes continuous time of impact for moving spheres. `SparseMPMSolver` provides sparse active cells for elastic, plastic, granular and fluid material profiles. Existing `ReducedFEMModel`, `TetrahedralFEMFracture`, FLIP/SPH systems, `UnifiedMultiphysicsWorld`, and PhysXom remain the canonical integrated subsystems rather than being replaced.

`CoupledFluidDynamics` is a bounded coupling fixture for buoyancy, drag, wakes and surface-tension metadata; it is not a claim of universal Navier-Stokes fidelity. `DifferentiableDynamicsPolicy` uses deterministic central finite differences, not reverse-mode autodiff. Its `stop-gradient` policy returns zero gradients at declared non-differentiable events; `reject` throws with event evidence.

`SharedPhysicsLayout` packs stable typed arrays. Renderer exposure is focused through `advanced.js`; the regular Renderer root is unchanged. `ProductionMultiphysicsGPUBridge` validates byte budgets, copies frames into bounded residency, and supports deterministic readback.

## Certification boundary

Permanent tests are local CPU/headless. They cover determinism-oriented state round trips, bounded convergence, failure reporting, gradients, coupling forces, scale fixtures, typed layouts, and a 10,000-body Renderer bridge workload. Physical GPU/device execution remains excluded because no physical device is available; no physical-device throughput or universal floating-point determinism is claimed.
