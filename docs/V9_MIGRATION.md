# Migrating to FaoxomJS v9

FaoxomJS v9 preserves the established object API. Existing `Scene`, `Mesh`, `Vector3`, cameras, materials, renderer calls, and scene-graph traversal remain valid. New high-performance and systems APIs are additive.

## Version and release status

- Package version: `9.0.0`
- Runtime version: `v9`
- Development branch: `v9-gpu-driven`
- v9 is prepared for a stable release but is not yet merged, tagged, or published.

Do not use the public `main` CDN URL as proof that v9 has shipped. Pin a commit or consume a locally packed release candidate while evaluating it.

## Existing applications

No migration is required for basic scene construction:

```js
import { Scene, Mesh, Vector3 } from "faoxomjs";

const scene = new Scene();
const position = new Vector3(1, 2, 3);
```

Continue using the object API unless profiling demonstrates a reason to adopt a handle-based subsystem.

## New modular entry points

```js
import { WorkflowRuntime, RuntimeTelemetry } from "faoxomjs/runtime";
import { CRDTDocument, NavmeshCrowd, PortalSystem } from "faoxomjs/world";
import { AcousticRayTracer, ProceduralFoley } from "faoxomjs/audio";
import { WebXRAnchorStore, WebXRDepthSensing } from "faoxomjs/xr";
import { UVTexturePainter } from "faoxomjs/textures";
```

All features are also exposed through the root namespace bundle.

## Adoption guidance

1. Upgrade in a branch and keep existing rendering code unchanged.
2. Run `npm run typecheck` and the application test suite.
3. Adopt one v9 subsystem at a time.
4. Set explicit budgets for ray counts, crowd capacity, archive size, workflow retries, telemetry retention, and asset residency.
5. Treat XR meshes, anchors, and depth as optional device capabilities.
6. Keep intelligence providers, tools, and scene commands behind explicit permission and approval policy.
7. Keep multiplayer transport and authority outside `CRDTDocument`; it provides convergence, not authentication or networking.
8. Validate generated archives and command payloads before crossing trust boundaries.

## Remote decoder security

Embedded Meshopt, Draco, and Basis decoders remain the default. Fetching executable decoder JavaScript or decoder WASM from the network is disabled unless `allowRemoteDecoders: true` is set. Cross-origin decoder resources must also match an entry in `trustedDecoderOrigins`; credential-bearing URLs, redirects, non-HTTPS cross-origin URLs, and relative URLs outside a browser are rejected.

```js
const loader = new AssetLoader({
  allowRemoteDecoders: true,
  trustedDecoderOrigins: ["https://static.example.com"]
});
```

Only trust origins controlled by the application. Embedded decoder JavaScript is bundled code but still requires an environment whose Content Security Policy permits its evaluation.

## Important baseline limitations

- Portable WebGPU has no universal multi-draw-indirect call.
- Multi-screen rendering is sequential and does not provide hardware frame lock.
- Acoustic tracing is a CPU geometric-acoustics baseline without diffraction or phase.
- Crowd steering does not implement ORCA or dynamic navmesh carving.
- Portal support provides spatial transforms and visibility orchestration, not a complete stencil renderer.
- Serialized XR anchors restore as virtual poses, not native persistent anchors.
- Intelligence orchestration does not store credentials or choose security and moderation policy.
- State archive checksums are non-cryptographic.
- Workflow execution is in-process and does not guarantee exactly-once external effects.

See `docs/V9_ARCHITECTURE.md` and `docs/V9_RELEASE_READINESS.md` for the complete feature and release status.
