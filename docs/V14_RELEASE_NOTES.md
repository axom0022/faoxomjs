# FaoxomJS 14 release notes

FaoxomJS 14 completes the M0–M21 architecture and delivery program for its declared local CPU, headless-browser and clean-consumer profiles. All 51 registered capabilities now meet the production evidence policy.

## Highlights

- Persistent project state, deterministic simulation, browser-backed atomic generations, bounded memory/causality and telemetry foundations.
- Production geometry, modifiers, Geometry Nodes, sculpt/retopology, UV/paint/bake/color and coherent material authoring.
- Unified realtime and offline rendering profiles, character animation, multiphysics, VFX and production audio.
- World/gameplay/UI, online security/modding, cinematics, XR policy, asset streaming, platform QA and bounded research-world profiles.
- Plugin, schema and shader/material/node authoring SDKs with six executable reference workflows.
- Complete capability evidence, release governance, packed-consumer validation and seven end-to-end scenario gates.

## Compatibility and boundaries

The release consumes exactly `faoxomjs-renderer 15.1.0` and preserves exact synchronization of 203 canonical Renderer implementation bodies. Existing focused package entrypoints remain available.

Production maturity is profile-scoped. Local headless checks do not claim physical GPU or XR hardware results, public multiplayer deployment, app-store installation or scientific validation of research analogues. Publication to npm and GitHub is a separate credentialed maintainer action.

## Reproduction

Run `npm test`, `npm run certify:m1:browser-storage`, `npm run validate:v12:package`, `npm run renderer:verify -- ../renderer`, and `npm run validate:v14:release`. The release inventory is in `certification/v14-release-manifest.json`; the SPDX 2.3 SBOM is in `certification/v14-sbom.spdx.json`.
