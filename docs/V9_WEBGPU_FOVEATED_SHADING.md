# WebGPU foveated shading map

`WebGPUFoveatedShadingMap` classifies screen tiles into full-, half-, and quarter-rate work classes from up to three gaze points. Eccentricity is aspect-corrected and can include radial lens-distortion compensation for XR optics.

Per-tile motion, variance, and saliency metrics enforce quality floors outside the fovea. Temporal history limits changes to one rate level per frame, preventing abrupt peripheral transitions. Resize and explicit reset invalidate history.

The compute pass writes a persistent rate map and bounded atomic queues for all three classes. A second pass creates GPU indirect-dispatch records, allowing raster, ReSTIR, path tracing, material evaluation, or reconstruction passes to consume the selected tile workloads without CPU queue readback.
