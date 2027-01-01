# M9 — Offline, spectral, differentiable, neural, and compositing paths

M9 exposes Renderer-owned production contracts through `faoxomjs-renderer/offline` while FaoxomJS consumes the exact canonical implementation.

## Offline rendering

`ProgressiveOfflineRenderer` provides deterministic seeded progressive accumulation, tiled rendering, checkpoint/resume, bounded bounce depth, and albedo, normal, depth, emission, direct, indirect, and variance AOVs. It complements the existing browser/WebGPU wavefront, bidirectional VCM, path-guiding, volume, hair, SSS, emissive-sampling, and virtual-geometry adapters. Denoisers remain an explicit adapter boundary so external model provenance and licensing can be retained.

## Spectral and optical profiles

`SpectralTransportProfile` supports bounded sampled wavelengths, wavelength-dependent index of refraction, dispersion, thin-film interference, and fluorescence, diffraction, and lens hooks. External measured optical data remains caller supplied. Existing WebGPU spectral and polarization providers supply accelerated paths where available.

## Differentiable and neural contracts

Existing analytic PBR Jacobians cover camera/view, lighting, material, and supported surface parameters. Permanent central finite-difference checks bound gradient error. `NeuralProviderContract` requires weight source/hash/license provenance whenever a supplied provider is used and always exposes an analytical fallback path. Existing NRC and material/texture codec implementations remain specialized providers behind this contract.

## Compositing and output

`ProductionCompositor` is a bounded serializable node graph with arithmetic, exposure, masks, Cryptomatte-compatible ID selection, premultiplication, deep-sample sorting, and explicit unsupported-node diagnostics. PNG and EXR methods produce codec-oriented RGBA8 or Float32 payloads; they do not claim bundled PNG or OpenEXR encoding. Deep output is also an adapter payload.

## Queue and certification

`DistributedRenderQueue` provides deterministic frame/tile jobs, priorities, leases, retries, checkpoint/resume, and worker result collection. The permanent local CPU/headless suite validates a named deterministic reference fixture over 3,072 values with zero difference, 63-sample long accumulation stability, three analytic gradient checks below 0.000009 maximum error, spectral hooks, neural provenance rejection, compositor interchange, and queue recovery. No unavailable physical-GPU result is claimed.
