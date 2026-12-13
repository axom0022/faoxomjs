# FaoxomJS v9 runtime tooling and delivery

## Engine flight recorder

`EngineFlightRecorder` retains a bounded time and memory window of frame timings, pass data, allocations, network/physics summaries, events, state hashes, and resource metadata. Captures are immutable copies suitable for reproduction packages. Evictions and approximate memory are reported.

## Cross-backend shader language

`CrossBackendShaderLanguage` is a typed, allowlisted expression IR targeting WGSL, GLSL ES 3.0, and a CPU evaluator. It rejects unknown types, references, functions, and operators instead of concatenating arbitrary source. The initial language intentionally covers portable arithmetic and common math; backend-specific resource and derivative extensions require explicit language additions.

## Universal streaming asset container

`UniversalStreamingAssetContainer` packs typed, metadata-bearing chunks behind a deterministic manifest. Readers support entry listing, random chunk access, ranges, bounds validation, duplicate rejection, and per-entry corruption checks. The FNV checksum detects accidental corruption but is not a cryptographic signature. Applications requiring trust must verify a signed manifest before loading.

## Predictive streaming

`PredictiveStreamingPlanner` scores resources using velocity horizons, explicit gameplay intents, portals, importance, and byte/cost budgets. It schedules deterministic priorities and can cancel no-longer-relevant in-flight work. It composes with `AssetStreamManager`, `WorldPartition`, virtual geometry, and virtual textures.

## Instant game boot

`InstantGameBoot` executes a dependency graph under a concurrency limit. Critical tasks define the interactive milestone; non-critical upgrades continue until ready. Cycles, missing dependencies, critical failures, progress state, timings, and task results are explicit.

## Runtime mod sandbox

`RuntimeModSandbox` accepts pre-imported modules and grants only manifest-requested capabilities. Capability calls and emitted events have quotas, lifecycle is explicit, and source strings are never evaluated. JavaScript imported into the same realm cannot be made securely untrusted; hostile mods require an application-provided Worker or sandboxed iframe isolation boundary.

## One-click reproduction packages

`OneClickReproductionPackage` combines a redacted manifest, flight-recorder history, scene/state sections, random seeds, environment metadata, and arbitrary binary fixtures in the streaming container. Secret-like fields are redacted by default, package size is bounded, and inspection verifies contained chunks.
