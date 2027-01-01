# M21 documentation and ecosystem completion

M21 certifies local CPU/headless ecosystem contracts: milestone documentation, the machine-readable capability/maturity matrix, focused SDKs, executable reference projects, release governance, and reproducibility metadata.

## Documentation and matrices

`docs/MASTER_ARCHITECTURE_ROADMAP.md` is the architecture book and scope policy. `docs/M1_…` through `docs/M20_…` are milestone guides with claims, limitations, recipes and diagnostics. `certification/capability-registry.json` is the authoritative feature, owner, milestone, maturity and evidence matrix. Capability maturity is never inferred from API presence.

## SDKs

- `PluginSDK` defines versioned trusted plugins, explicit permissions, bounded registration and lifecycle cleanup. It does not evaluate source; hostile plugins require the existing Worker or sandboxed-iframe boundary.
- `SchemaSDK` defines typed versioned records, defaults, diagnostics and sequential migrations.
- `AuthoringSDK` registers bounded shader, material and node factories with typed inputs and artifact validation.
- `WorkflowRecipeCatalog` publishes executable recipes that must return explicit pass/fail status.
- `ReleaseGovernance` requires named release gates and environment, seed, baseline and command metadata before certification.

Existing serialization migration registries, renderer deprecation diagnostics, online-security policy, package validation, benchmark reports and unsupported-difference registries remain canonical.

## Executable reference projects

The `examples/m21` directory contains deterministic minimal projects for:

1. DCC interchange and USD composition.
2. Physical-camera sequencing and synchronized media schedules.
3. Open-world runtime and progressive assets.
4. Multiplayer capability policy and rollback setup.
5. XR permission and frame policy.
6. Offline media scheduling and visual comparison.

Run all projects with `npm run validate:m21:ecosystem`. Run the complete permanent suite with `npm test`. Validate a clean packed consumer with `npm run validate:v12:package`; this builds optimized entries, creates a package tarball, installs it into an isolated temporary consumer, imports all public entrypoints, and exercises focused APIs.

These examples are intentionally small and deterministic. They are reproducible API references, not claims of physical-device execution, public-service deployment, app-store installation, or package-registry publication.

## Governance checklist

A release requires documentation, examples, SDK validation, type checking, capability evidence, Renderer synchronization, full tests, and packed-consumer installation. Benchmark claims additionally require environment metadata, a seed where applicable, a competent baseline, the exact command, correctness comparison and checked-in evidence. Credentials and secrets must never be embedded in examples or commands.
