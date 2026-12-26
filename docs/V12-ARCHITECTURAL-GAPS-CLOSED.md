# V12 architectural gap closure

This change closes the residual source-level gaps identified after the V12 production audit without removing compatibility exports.

## Dynamic workloads

`DynamicWorkloadCoordinator` supplies one scheduler for static, skinned, cloth, and destruction lanes. It provides activity and dormancy control, observer-distance wake-up, priority scheduling, deformation-driven bounds updates, probe sampling, and shadow invalidation. Existing `GPUAnimationPipeline` and `SkinnedCrowd` remain the WebGPU execution facilities used by lane adapters.

## Backend compatibility

`BackendFeatureFactory` owns ordered WebGPU → WebGL2 → WebGL → CPU initialization. Failed or policy-denied backends are disposed before fallback. Its result includes a low/mid/high/CPU feature contract, and driver policy rules can deny a backend or disable individual features. The existing hardware profiler and dynamic-resolution controller can consume the selected renderer and feature contract.

## Runtime asset compilation

`RawGLBCompiler` validates and compacts raw GLB 2.0 data in `ProductionWorkerPool`, runs optional optimization passes, emits a versioned PAK containing the optimized GLB and manifest, and keys output by content and compiler profile. `OPFSContentAddressedCache` persists packages through `navigator.storage.getDirectory()` and provides a deterministic in-memory fallback where OPFS is unavailable.

## Data ergonomics

No replacement was necessary. `TypedEntityStore` remains the SoA-backed ergonomic handle layer and continues to mark property writes dirty.

## Micro-kernel and feature packages

`FaoxomMicroKernel` has exactly four lifecycle hooks: `boot`, `frame`, `suspend`, and `dispose`. Plugins cannot introduce additional executable hooks. Focused, independently versioned package manifests now exist for `@faoxom/kernel`, `@faoxom/rendering`, `@faoxom/assets`, and `@faoxom/animation`; the `faoxomjs` compatibility facade remains available. New `faoxomjs/kernel` and `faoxomjs/rendering` exports permit narrow imports.

## Temporal and visibility stability

The temporal reconstruction and floating-origin safeguards audited previously remain intact. `GPUDrivenWorldPipeline.setMotionPadding()` now expands culling bounds conservatively by both object travel (`velocity × delta`) and camera sweep (`angular velocity × delta × scene radius`) before Hi-Z projection. Camera-cut history resets and temporal occlusion confidence remain active.

## Certification

Run:

```sh
npm run validate:architectural-gaps
npm run typecheck
```

The validator exercises lane dormancy/wake-up, deformation bounds and lighting invalidation, CPU fallback, driver policy, motion-derived Hi-Z padding, GLB worker compilation and cache hits, the strict four-hook kernel, and package manifests.
