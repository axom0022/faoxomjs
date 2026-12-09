# v9 optional Havok adapter

`HavokPhysicsAdapter` is an optional-provider facade. FaoxomJS does not download, bundle, license, or emulate Havok. Applications inject a licensed runtime and a small bridge implementing world stepping and character-controller operations.

The adapter provides:

- asynchronous runtime/world initialization;
- fixed-timestep accumulation with bounded substeps;
- capsule-controller configuration, normalized movement, jumping, state synchronization, and optional teleporting;
- scene-object position synchronization;
- deterministic controller/world disposal and basic runtime statistics.

The required bridge methods are exported as `REQUIRED_HAVOK_BRIDGE_METHODS`. `teleportCharacter` is optional and fails explicitly if called without provider support.

Provider behavior, collision fidelity, threading, WASM SIMD, and hardware performance depend on the injected Havok build. The included tests use a deterministic fake bridge; they are contract tests, not evidence of a real Havok runtime or physical-hardware validation.
