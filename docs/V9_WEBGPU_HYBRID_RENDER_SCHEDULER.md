# WebGPU hybrid raster, reservoir, and path scheduling

`WebGPUHybridRenderScheduler` classifies screen tiles into raster, ReSTIR, or full path-tracing queues entirely on the GPU. Five samples per tile capture center and corner behavior rather than relying on a single potentially unrepresentative pixel.

Classification combines temporal variance, glossy-reflection demand, gaze-relative foveation, geometry coverage, and motion. Background coverage is kept on the raster path. Configurable weights and raster/path thresholds allow the scheduler to target different frame budgets.

Persistent tile history stores mode, age, score, and confidence. Hysteresis retains the previous mode when scores remain near a boundary, preventing rapid raster/path oscillation under noisy variance or motion.

The scheduler emits bounded tile queues and three GPU indirect-dispatch records. Downstream raster resolve, ReSTIR GI/reflection, and wavefront path passes consume only their assigned tiles without CPU queue readback. Overflow counters remain in each queue header for auditing.
