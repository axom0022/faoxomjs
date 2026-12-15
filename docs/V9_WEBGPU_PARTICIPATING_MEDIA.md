# WebGPU wavefront participating media

`WebGPUParticipatingMedia` attaches heterogeneous volume free-flight transport directly to `WebGPUWavefrontPipeline`. Per-path records carry origin, remaining surface distance, direction, wavelength, throughput, random state, and flags.

The compute stage intersects a bounded density volume, samples free-flight distances from a validated extinction majorant, evaluates trilinear hardware-filtered density, and performs Woodcock null-collision tracking. Accepted collisions are classified through local single-scattering albedo.

Scattering events sample a matched Henyey–Greenstein phase direction and continue through the configured output queue. Absorption terminates the path. Escaped paths enter the surface queue. Reaching the bounded step count stores the advanced origin and remaining distance, then requeues the path so bounded GPU work does not bias transport by silently discarding residual distance.

Telemetry counts scattering, absorption, null collisions, escapes, and step-limit continuations. Event buffers expose positions, distances, directions, types, throughput, albedo, phase data, and emission for later lighting stages.
