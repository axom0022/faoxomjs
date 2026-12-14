# WebGPU ReSTIR direct lighting

`WebGPUReSTIRDirectLighting` consumes unified direct-light candidates and GPU surface records. Its first compute pass performs weighted reservoir sampling and temporal reuse through explicit reprojection indices. History acceptance uses world-position, normal, age, and capped multiplicity tests.

A second pass performs randomized spatial reuse with geometry rejection, reevaluates each selected light at the destination surface, and writes persistent reservoirs plus resolved RGB radiance. Reservoir records retain the complete analytic or emissive candidate and normalization statistics.

The implementation supports multiple initial candidates per pixel, bounded temporal history, configurable spatial sampling, ping-pong history, resize invalidation, and history reset. Visibility is intentionally downstream so a renderer can issue one shadow ray for the final selected sample before multiplying the resolved estimate.
