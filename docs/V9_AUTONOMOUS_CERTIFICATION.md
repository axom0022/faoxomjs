# Autonomous software certification

`AutonomousCertification` executes named invariant and conformance checks with explicit categories, severities, evidence classes, durations, and failure details. Reports are proof-hashed and identify themselves as software-only evidence.

Deterministic captures hash state independently from metadata and support regression comparison. Seeded fuzzing records the exact failing iteration and can minimize failures through an application-provided shrink relation. Regression bisection locates the first failing item in an ordered build or commit sequence.

Scene auditing detects validation failures, duplicate identities, and non-finite transforms. Additional application checks can inspect conservation, render-graph hazards, asset proofs, network snapshots, shader compilation, or deterministic replay.

The system explicitly does not claim physical-device, safety, scientific, or regulatory certification. Such claims require externally supplied trusted evidence and are never inferred from software tests.
