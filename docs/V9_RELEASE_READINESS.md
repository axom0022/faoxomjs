# FaoxomJS v9 production release readiness

Date: 2026-10-07

## Scope completed

- [x] Thirty documented v9 architecture milestones are implemented.
- [x] Existing `Scene`, `Mesh`, and `Vector3` APIs remain exported.
- [x] Handle-based and structure-of-arrays paths are additive.
- [x] Runtime, world, audio, XR, animation, texture, camera, and root namespace exports are represented in declarations.
- [x] Explicit limitations are documented for hardware, distributed, security, and device-dependent behavior.

## Local automated gates

- [x] Every tracked `tests/*.test.mjs` suite passes through `tools/run_test_suite.mjs`.
- [x] The integrated v9 soak test covers scene commands, permission policy, CRDT state, crowds, portals, procedural Foley, workflows, telemetry, and archives.
- [x] Repository-wide TypeScript checking passes.
- [x] Full bundle generation passes.
- [x] General benchmark execution passes.
- [x] The v9 runtime benchmark produces deterministic functional values and environment-specific timing output.
- [x] Source, modular ESM, declaration, and rebuilt root-bundle export auditing passes.
- [x] Browser validations cover every completed milestone, including combined-system validation.
- [x] Package packing and clean temporary-consumer import validation pass.
- [x] `git diff --check` passes.
- [x] Local dependency, source-pattern, security-boundary, and privacy-boundary review is documented; it does not replace independent application review.

## Final local validation record

Validated on 2026-10-07 in the local release-hardening environment after synchronizing `v9-gpu-driven` with `main` at `7e10f2e`:

- `npm run validate:v9`: passed end to end on the synchronized tree.
- Node suites: 51 files passed, including the eight-system integration soak, fail-closed external-evidence audit tests, and remote-decoder security tests.
- v9 release audit: 112 checks passed with zero errors.
- v9 browser suite: nine Chromium runners passed.
- Clean package consumer: 10 imports passed from the packed tarball; runtime version was `v9`.
- Package validation: `faoxomjs-9.0.0.tgz` passed clean-consumer checks with 721 files; the validator emits packed/unpacked sizes and a SHA-256 digest for each candidate artifact.
- v9 benchmark functional checksum: `a3807953`; timings are environment-specific and are not universal performance claims.
- General `npm test`: typecheck, all 51 Node suites, and the general benchmark passed.
- `git diff --check`: passed.

Re-run these gates for the exact release commit and release environment before publication.

## Packaging and compatibility

- [x] Package version, runtime version, and `VERSION` are consistently stable `9.0.0` identifiers.
- [x] `README.md` identifies the stable v9 target while distinguishing branch integration from a tagged and published release.
- [x] Migration guidance preserves existing object-oriented usage and documents additive v9 entry points.
- [x] Package exports and type declarations resolve from a clean packed installation.
- [x] Release audit records bundle sizes and hashes.

## External gates that cannot be completed in this local environment

The executable evidence contract is documented in `docs/V9_PRODUCTION_VALIDATION.md`. `npm run audit:external:v9` remains blocked until reviewed evidence records exist for all seven gates; therefore v9 must not yet be represented as production-complete.

- [ ] Validate depth sensing, tracked anchors, room meshes, hand tracking, and passthrough on named physical WebXR devices.
- [ ] Validate calibrated display walls and frame behavior on actual multi-screen hardware.
- [ ] Repeat GPU-specific benchmarks on named physical WebGPU adapters before making hardware performance claims.
- [ ] Conduct an application-specific privacy review for captured spatial data and intelligence-provider payloads.
- [ ] Conduct a server-side security review for identity, authorization enforcement, CRDT transport, and authority.
- [ ] Validate selected local and cloud intelligence providers with real credentials, moderation policy, consent, and billing controls.
- [ ] Run downstream application compatibility suites maintained outside this repository.

## Release decisions still required

- [x] Set the production target to stable `9.0.0`.
- [x] Document the stable API surface and mark additive v9 systems experimental in `docs/V9_SUPPORT_POLICY.md`.
- [x] Prepare release notes, support policy, and rollback runbook for review.
- [x] Push the v9 commit series to `v9-gpu-driven`.
- [ ] Create a signed tag if project policy requires one.
- [ ] Publish the npm package.
- [ ] Create the GitHub release.
- [ ] Deploy documentation or examples.

No push, tag, publication, GitHub release, or deployment is authorized by this checklist alone.
