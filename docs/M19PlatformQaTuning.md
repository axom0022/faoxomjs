# M19 platform, QA, hardening, and bounded tuning

M19 certifies local CPU/headless contracts for web/PWA/desktop/headless deployment manifests, CPU RGBA visual comparisons, cross-runtime state hashes, deterministic fault injection, crash recovery, leak bounds, non-finite-number quarantine, and bounded data-driven runtime tuning.

`PlatformDeploymentMatrix` validates entrypoints, artifacts, PWA manifest fields and service-worker presence, and explicit desktop native-wrapper capability boundaries. A local contract pass is not recorded as a physical installation result. Existing deployment contracts and atomic release plans continue to validate capability fallback, rollback and resume.

`PerceptualImageComparator` provides bounded RGBA threshold and mask comparisons. `StateHashWatchdog` detects cross-runtime divergence at exact ticks. `FaultInjectionHarness` injects registered device, network, storage and invalid-input failures and requires explicit recovery verification. Existing seeded fuzzing, leak sentinels and integrity-checked crash journals remain canonical. `NumericQuarantine` rejects or explicitly replaces non-finite values with path diagnostics.

`BoundedRuntimeTuner` selects only pre-registered configurations, caps candidates, samples and cache entries, enforces memory/error/capability constraints, and reports whether an exact or approximate profile was selected. It never evaluates source, performs dynamic code generation, or silently enables a fast profile that violates the requested error bound.

Permanent certification has no physical browser/PWA/desktop installation, app-store signing, updater, GPU-driver visual, thermal, battery, power, assistive-device, or penetration-test results. Those remain explicit unavailable-environment exclusions and must not be inferred from local contracts.
