# M12 production VFX

M12 provides permanent local CPU/headless certification for sparse combustion state, deterministic VFX event timelines, particle/ribbon/shockwave packing, and sparse volume transfer to Renderer-focused GPU layouts.

`SparseCombustionSolver` maintains bounded sparse cells containing smoke density, temperature, fuel, and velocity. It implements oxygen-gated reaction, heat and smoke yields, cooling, dissipation, buoyancy, wind forcing, state snapshots, deterministic brick ordering, and explicit allocation limits. It integrates with the existing `UnifiedFieldSimulation`; this bounded reactive-transport model is not a claim of universal turbulent combustion or Navier–Stokes fidelity.

`VFXEventTimeline` deterministically sequences explosions, shockwaves, and other caller-defined effects with serializable state. Renderer `ProductionVFXGPUBridge` packs particles, ribbons, shockwaves, and sparse combustion cells into stable typed-array bindings with element and byte limits. Existing `GPUParticles` remains the physical WebGPU simulation/render implementation, including compute simulation, sorting, depth collision, reference simulation, and readback. The bridge is exposed only through the focused advanced Renderer entry, so the normal Renderer root remains unchanged.

Certification uses local CPU/headless workloads: 120 combustion steps, oxygen-extinction and allocation-failure paths, snapshot round trips, 100,000 particles, 20,000 ribbon points, 1,024 shockwaves, and 4,096 volume cells. No physical GPU is available, so physical-device throughput and rendering output are explicitly excluded.
