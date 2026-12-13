# FaoxomJS v9 autonomous rendering tranche

This tranche adds the control-plane systems needed to coordinate the existing virtual-geometry, virtual-shadow, radiance-cascade, WebGPU lighting, and frame-budget implementations.

## Automatic render-path compiler

`AutomaticRenderPathCompiler` evaluates forward, forward+, deferred, visibility-buffer, and hybrid paths against scene pressure, required device features, estimated memory, and application goals. Results are deterministic and cached. Hysteresis prevents path oscillation when two candidates have nearly equal cost. Unsupported candidates remain visible in the report with rejection reasons.

The compiler selects a plan; renderer integration remains explicit so applications can schedule path changes at safe frame boundaries.

## Material distillation

`AutomaticMaterialDistiller` produces stable, backend-specific variants with feature masks, prioritized texture budgets, estimated visual error, rejection thresholds, caching, and application-supplied strategies. It never mutates the source material. Distillation that exceeds the configured error threshold is rejected unless the caller explicitly permits it.

## Hitch-free shader swapping

`ShaderHotSwapManager` compiles candidates asynchronously while retaining the active pipeline. Successful candidates commit only at `beginFrame()`. Failed builds leave the last-known-good pipeline active. Superseded asynchronous results are destroyed, and replaced GPU resources remain alive for a configurable retirement window.

## Spectral mode

`SpectralRenderingMode` supplies configurable wavelength sampling, RGB-to-spectrum approximation, blackbody emission, spectral multiplication, CIE-style XYZ integration, and linear RGB conversion. It is a practical spectral transport foundation, not a claim of scientific colorimetric certification.

## Differentiable rendering

`DifferentiableRenderer` accepts a rendering provider and supports provider gradients or deterministic finite differences, MSE fallback loss, bounded optimization, cancellation, and per-step reporting. This keeps backend-specific analytic differentiation optional while providing a complete optimization loop.

## Browser path-traced photo mode

`BrowserPathTracedPhotoMode` manages progressive samples from a rendering provider, numerically stable running accumulation, time budgets, camera/scene invalidation, completion, cancellation, and reporting. Existing WebGPU ray-query or application path-tracing backends can implement `renderSample`; the controller does not misrepresent raster output as path tracing.

## Smart quality governor

`SmartQualityGovernor` coordinates ordered quality knobs under frame-time and memory pressure. It applies one controlled change at a time with separate degradation and recovery windows, avoiding simultaneous changes that make performance regressions difficult to diagnose.

## Existing rendering foundations

The tranche composes with the already implemented `VirtualGeometryRuntime`, `VirtualGeometryGPUHierarchy`, `VirtualGeometryVisibilityPipeline`, `VirtualShadowMap`, `RadianceCascadeGI`, `GPUFrameBudgetController`, and advanced lighting pipeline. Physical-device performance and visual-reference conformance remain separate certification work.
