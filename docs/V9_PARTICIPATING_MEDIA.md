# Participating media

`DensityGridVolume` represents bounded heterogeneous absorption, scattering, emission, and Henyey–Greenstein anisotropy. Density is reconstructed trilinearly in world space. Construction computes the extinction majorant and rejects unsafe user majorants below the true grid maximum.

`ParticipatingMediaIntegrator` uses Woodcock delta tracking for free-flight events and ratio tracking for unbiased transmittance estimates through heterogeneous density. Real collisions are classified as scattering or absorption from local single-scattering albedo; null collisions advance without changing the physical event distribution. Homogeneous grids use exact exponential transmittance.

`HenyeyGreensteinPhase` provides matched evaluation and inversion sampling over the sphere for backward, isotropic, and forward scattering. The exported WGSL library contains the equivalent phase evaluation, phase sampler, and ratio-tracking update for wavefront compute stages.

Step limits are explicit and reported rather than silently producing unbounded GPU work. The system composes with `WavefrontPathScheduler`: a volume free-flight stage can precede surface intersection, while volume direct lighting can use the GPU light tree, emissive aliases, and ReSTIR reservoirs.
