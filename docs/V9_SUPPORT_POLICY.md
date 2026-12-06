# FaoxomJS v9 API and support policy

## Stable 9.x surface

The following established object-oriented surface is stable for the v9 major line:

- Root package imports and namespace access for `Scene`, `Object3D`, `Mesh`, `Vector2`, `Vector3`, `Vector4`, matrices, quaternions, cameras, common geometries, common materials, textures, lights, loaders, controls, animation primitives, and WebGL/WebGPU renderer entry points.
- Existing scene-graph construction, traversal, transforms, renderer calls, and event patterns.
- Published package export paths listed in `package.json`.
- Type declarations corresponding to the stable root and modular exports.

Within 9.x, incompatible changes to this surface require a documented deprecation path unless needed to fix a security issue, data-loss defect, or platform removal outside project control.

## Experimental v9 systems

The following additive systems are production-usable only after application-specific evaluation and remain experimental in 9.0:

- GPU-driven visibility, virtual geometry, indirect-command, virtual-texture, clipmap, frame-synthesis, ray-query, radiance-cascade, sparse-voxel, deformable, cloud, and advanced lighting foundations.
- Neural motion, procedural in-painting, geometric acoustics, procedural Foley, crowds, portals, and multi-screen orchestration.
- WebXR depth, room mesh, anchor persistence abstraction, hand/plane/light/haptics integrations, and passthrough-dependent behavior.
- CRDT state/presence, intelligence providers, scene commands, runtime permission policy, telemetry, archives, and workflow graphs.

Experimental APIs may gain options, stricter validation, or replacement paths in minor releases. Removal or incompatible change requires release-note visibility and a migration path when practical. Experimental does not mean untested; it means that hardware, provider, distributed-systems, or policy contracts cannot be made universal by the library.

## Security and trust boundaries

- Client-side permission policy is not identity infrastructure or server-side authorization.
- Scene commands are validated mutations, not a code sandbox.
- CRDT state does not provide authentication, transport security, persistence, moderation, or server authority.
- Intelligence orchestration does not provide credentials, provider compliance, moderation policy, consent, or billing controls.
- Archive checksums detect accidental corruption and are not signatures.
- Telemetry and workflows are in-process foundations, not durable hosted services.

Applications must enforce trust decisions on infrastructure they control.

## Compatibility and deprecation

- Deprecated stable APIs remain documented for at least one minor release before removal and are normally removed only in a future major version.
- Bug fixes may reject input that was already invalid, unsafe, non-finite, or outside documented limits.
- Platform-dependent features must expose capability checks and controlled unavailable behavior.
- Package consumers should pin exact versions for reproducible production builds.

## Supported environments

Support claims are limited to environments represented by retained release evidence. Browsers, GPUs, XR devices, operating systems, providers, and downstream applications not present in the evidence matrix are best-effort until validated.

## Reporting

Compatibility and security defects should include the FaoxomJS version, backend, browser/runtime, operating system, hardware, minimal reproduction, expected behavior, and observed behavior. Do not include credentials, private models, customer data, or sensitive spatial captures.
