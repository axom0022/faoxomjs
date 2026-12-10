# FaoxomJS v9 adaptive cinematic pipeline

`AdaptiveCinematicPipeline` turns autonomous rendering decisions into safe runtime transitions.

## Render-path lifecycle

1. `AutomaticRenderPathCompiler` selects a path from scene pressure, capabilities, memory, and goals.
2. The selected adapter prepares asynchronously while the active path remains usable.
3. Superseded preparations are released instead of being committed.
4. A ready path becomes active only at `beginFrame()`.
5. The previous path remains alive for a configurable retirement window so in-flight GPU work can complete.
6. Preparation failure leaves the active path unchanged and records a diagnostic event.

Adapters may represent forward, forward+, deferred, visibility-buffer, hybrid, or application-defined paths. They receive the selected plan, prepared state, command encoder, renderer/device, and integrated rendering systems.

## Integrated frame work

The pipeline coordinates:

- virtual-geometry selection, page requests, and indirect-command generation;
- virtual-shadow feedback, scheduling, invalidation, and page rendering;
- radiance-cache positioning and compute encoding;
- selected render-path encoding;
- command submission when the caller did not supply an encoder;
- smart-quality sampling;
- shader hot-swap commits;
- path-traced photo-mode stepping;
- flight-recorder frame and diagnostic events.

## Certification boundary

The lifecycle and integration contract are deterministic and fake-device tested. Actual WebGPU adapters use the existing FaoxomJS GPU systems, but physical-device timing, visual references, driver behavior, and asynchronous queue retirement still require hardware/browser certification. The pipeline never reports physical certification from its orchestration tests.
