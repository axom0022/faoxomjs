# FaoxomJS v9 production validation pack

This pack converts the remaining real-environment requirements into auditable release gates. Local simulation is not accepted as evidence for a physical device, named GPU, calibrated display wall, organizational review, real provider, or downstream application.

## Commands

```bash
npm run validate:v9
npm test
npm run audit:external:v9
npm run validate:release:v9
```

`validate:release:v9` must pass on the exact release commit before tagging or publication. External evidence belongs in `validation/v9/evidence/` and must follow `validation/v9/evidence-template.json`.

## 1. Physical XR

Gate ID: `physical-xr`

Required criteria:

- `named-devices`: record device models, OS/runtime versions, browser versions, and enabled capabilities.
- `depth`: validate availability, dimensions, transforms, CPU/GPU paths where supported, unavailable behavior, and representative accuracy.
- `anchors`: create, update, lose, remove, relocalize, and document persistence behavior.
- `room-mesh`: add/update/remove meshes, semantic labels, pose changes, malformed input handling, and privacy UX.
- `hand-tracking`: validate supported joints, loss/reacquisition, handedness, and fallback controls.
- `passthrough`: validate supported AR composition and unsupported behavior without claiming cross-device equivalence.
- `fallbacks`: confirm applications remain usable when every optional capability is absent or permission is denied.

## 2. Calibrated multi-screen hardware

Gate ID: `multi-screen`

Required criteria:

- `named-hardware`: identify computers, GPUs, outputs, displays, resolutions, refresh rates, and topology.
- `calibration`: record physical dimensions, eye/viewer position, bezel compensation, frustum continuity, and an accepted error threshold.
- `frame-pacing`: measure per-display frame pacing, tearing, drift, and the absence or presence of hardware synchronization.
- `recovery`: test display disconnect, resize, topology change, focus loss, and renderer recovery.

## 3. Named physical GPUs

Gate ID: `named-gpu`

Required criteria:

- `adapter-matrix`: identify GPU, driver, OS, browser, WebGPU/WebGL backend, limits, and enabled features.
- `performance`: retain benchmark output and representative frame captures; define budgets before testing.
- `memory-pressure`: test residency budgets, eviction, allocation failure, large scenes, and recovery.
- `device-loss`: force or observe loss where possible and verify resource recreation or controlled failure.
- `fallback`: validate WebGL or reduced-feature operation when WebGPU capabilities are missing.

Timing from one machine is not a universal performance claim.

## 4. Privacy review

Gate ID: `privacy-review`

Required criteria:

- `data-inventory`: inventory XR geometry, depth, anchors, presence, telemetry, prompts, provider responses, and archives.
- `consent`: document permission and consent UX for spatial capture and provider transmission.
- `retention-deletion`: define retention, export, deletion, backup, and incident processes.
- `telemetry`: verify minimization, redaction, access control, sampling, and retention.
- `provider-payloads`: verify disclosure, purpose limitation, regional requirements, and provider data-use terms.

Approval must come from the responsible privacy owner; the runtime does not supply legal compliance.

## 5. Server security review

Gate ID: `server-security`

Required criteria:

- `threat-model`: cover clients, servers, providers, storage, transport, malicious content, and trust boundaries.
- `identity`: validate authentication, session lifecycle, revocation, and account recovery.
- `authorization`: enforce policy on the trusted server; in-process client policy is not a security boundary.
- `crdt-authority`: validate schema, operation limits, replay handling, moderation, persistence, and authoritative conflict rules.
- `rate-limits`: test abuse controls, quotas, payload limits, timeouts, and resource exhaustion.
- `secret-handling`: review credentials, rotation, logs, builds, deployment, and incident response.
- `audit`: validate tamper resistance, access, redaction, retention, and alerting.

Approval must come from the responsible security owner.

## 6. Intelligence providers

Gate ID: `intelligence-providers`

Required criteria:

- `named-providers`: identify every enabled local/cloud provider, model, region, and version policy.
- `credential-handling`: verify server-side storage, least privilege, rotation, and no client leakage.
- `moderation`: validate input/output policy, tool authorization, prompt injection handling, and abuse response.
- `consent`: validate user disclosure and consent before transmitting content.
- `billing`: enforce budgets, quotas, alerts, and denial behavior.
- `failure-fallback`: test timeout, malformed output, provider refusal, outage, fallback, cancellation, and retries.

Do not store provider secrets or sensitive prompts in committed evidence.

## 7. Downstream applications

Gate ID: `downstream-apps`

Required criteria:

- `application-matrix`: list applications, owners, pinned before/after versions, and environments.
- `migration`: validate existing `Scene`, `Mesh`, `Vector3`, renderer, loader, material, and control usage.
- `regression`: run each application's automated and manual critical-path suites.
- `performance`: compare application-defined budgets and retain environment-specific results.
- `rollback`: demonstrate rollback to the prior supported version and document data/archive compatibility.

## Release decision

A stable target in `package.json` is not evidence that production gates passed. Do not tag, publish, deploy, or call v9 production-complete until:

1. `npm run validate:release:v9` passes on the exact intended release commit.
2. Required owners approve privacy and security evidence.
3. The public API and experimental-feature support policy are approved.
4. Release notes, rollback plan, package provenance, and publication permissions are approved.
