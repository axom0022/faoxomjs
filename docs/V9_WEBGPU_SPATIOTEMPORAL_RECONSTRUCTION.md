# WebGPU spatiotemporal reconstruction

`WebGPUSpatiotemporalReconstruction` resolves noisy, undersampled, or mixed raster/path color through motion-compensated temporal accumulation and spatial variance clipping.

History reprojection uses motion vectors and validates both relative depth and normal agreement. Reactive masks suppress history around transparency, particles, disocclusions, and rapidly changing materials. Motion confidence reduces accumulation on fast-moving surfaces.

A 3×3 current-frame neighborhood computes color bounds, mean, and variance. Reprojected history is clipped to the intersection of min/max and configurable variance bounds before blending, reducing ghost trails and firefly persistence. Luminance moments persist in a separate ping-pong history.

Gaze-aware weighting keeps the fovea more responsive while allowing greater temporal reuse in the periphery. Output alpha reports reconstruction confidence after combining variance, reactivity, and disocclusion evidence. Color, moments, depth, and normal histories remain entirely GPU-resident.
