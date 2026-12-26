# FaoxomJS V12 benchmark and device-certification report

## Test host

- Virtualized 2-vCPU Intel Xeon at 2.60 GHz
- 1.9 GiB RAM
- No PCI, DRI, Vulkan, or native GPU device exposed
- Chromium 158 with ANGLE SwiftShader
- Results from this host are not physical-device or native-GPU certification

## V11 versus V12 execution comparison

Seven alternating same-host rounds ran the unchanged 100,000-object execution certification from the V11 tag and the optimized V12 release candidate. Animation instance setup additionally compares V11's public one-at-a-time setup path with V12's new batch setup path for 1,000 instances.

| Targeted workload | V11 median | V12 median | Speedup | V12 change |
| --- | ---: | ---: | ---: | ---: |
| Initial world compile | 379.19 ms | 75.16 ms | 5.04x | 404.49% faster |
| Incremental world compile | 376.27 ms | 65.54 ms | 5.74x | 474.12% faster |
| Visibility | 218.46 ms | 117.20 ms | 1.86x | 86.40% faster |
| Small scene | 0.412 ms | 0.303 ms | 1.36x | 35.81% faster |
| Animation instance setup | 149.09 ms | 1.207 ms | 123.47x | 12,247.24% faster |

Animation setup GPU uploads fall from 1,000 to one. The older `animatedCharacters` arithmetic micro-loop, which does not call an engine animation API, is retained for historical comparability but is not used as evidence for setup performance.

The gains come from primitive signature hashing without temporary descriptor serialization, allocation-free reuse checks, lazy typed-store materialization for the small-scene object path, numeric conservative-visibility invalidation instead of recursive bounds serialization, and a single-upload packed animation batch API. Public visibility results remain independently retained objects rather than mutable scratch aliases.

## Capability growth

| Public surface | V11 | V12 | Growth |
| --- | ---: | ---: | ---: |
| Root exports | 758 | 793 | +35, 4.62% |
| Compute exports | 365 | 383 | +18, 4.93% |
| Runtime exports | 18 | 34 | +16, 88.89% |

The browser startup artifact grew from 745,806 to 777,465 raw bytes and from 211,382 to approximately 220,837 gzip bytes while remaining inside the locked budgets. The added capability includes native compressed WebGPU textures, dynamic SVO reflections, temporal cloud weather, glossy radiance residency, directional radiance moments, spectral layering and traversal, exact fluid hashing, adjacency XPBD, persistent world clipmaps, depth-aware translucent shadows, and phase-aware binaural acoustics.

## Emulated low, mid, and high profiles

The permanent profile runner uses Chromium CPU throttling of 6x, 3x, and 1x with the same SwiftShader software GPU. It renders 16,384 instances in 16 batches at 1280 by 720. These measurements exercise draw submission and scene traversal but do not represent real low-, mid-, or high-tier GPUs.

| Emulated profile | Mean FPS | P95 FPS | First render | Initial draw calls | Navigating draw calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low, 6x CPU throttle | 3.85 | 2.07 | 239.92 ms | 16 | 9 |
| Mid, 3x CPU throttle | 4.16 | 2.14 | 160.64 ms | 16 | 9 |
| High, 1x CPU throttle | 5.76 | 3.00 | 74.55 ms | 16 | 9 |

The FPS figures are dominated by software rasterization and cannot pass or fail the native 60 FPS gate. Draw-call counts pass the 5-to-30 gate. The browser exposed the WebXR API but no immersive VR or AR runtime.

## Loading and memory

- Canonical local compiled-scene cold preparation: 269 to 312 ms across recorded runs.
- Canonical cached compiled-scene preparation: below 0.01 ms.
- Physical browser harness records navigation timing, engine transfer bytes, first render, and cached transfer behavior.
- Canonical explicitly accounted scene resources: 134,217,728 bytes, within the 120-to-180 MiB target.
- Native GPU allocation and residency cannot be read because this host exposes no native GPU. Browser resource accounting is not presented as native-driver memory.

## XR

The permanent mocked contract test passes immersive VR and AR session negotiation, reference spaces, hit testing, feature negotiation, and session shutdown. Chromium on this host reports no supported immersive session. A real headset is required for frame pacing, per-eye render cost, tracking latency, memory, passthrough, depth, anchor, and session-lifecycle measurements.

## Physical certification harness

`certification/v12-device/index.html` is the permanent user-operated harness. It records:

- Explicit low, mid, or high device tier
- Browser and hardware metadata
- Unmasked WebGL renderer and available WebGPU adapter information
- Cold navigation, engine transfer, and first-render timing
- Mean and P95 FPS over 240 frames
- Draw calls and triangles
- Browser-measured memory where the platform permits it
- VR and AR support plus a user-gesture immersive-session test
- Downloadable local JSON with no telemetry upload

Physical certification remains open until this harness is run on three actual devices and an XR headset and the resulting JSON records are checked into the certification evidence set.
