# WebGPU ReSTIR GI and reflections

`WebGPUReSTIRIndirectLighting` consumes one-bounce ray candidates produced by a wavefront or ray-query stage: secondary position and normal, incident radiance, and proposal PDF. It executes candidate/temporal and spatial/final passes entirely on WebGPU.

The temporal pass reconstructs current and previous world positions, reprojects through motion vectors, validates depth and history age, re-evaluates target density at the destination, applies a secondary-surface reconnection Jacobian, and merges effective history counts without biased count clamping.

The spatial pass samples neighboring reservoirs, rejects depth and normal discontinuities, re-evaluates indirect targets, clamps reused counts, performs weighted replacement, applies final visibility, and writes normalized indirect radiance to `rgba16float` output. Reservoir and depth histories ping-pong without CPU readback.

Both GI and reflection modes share the transport buffers while allowing the producer stage to choose diffuse or glossy ray candidates. The class exposes command-encoder integration, output bindings, reset behavior, and dispatch telemetry.
