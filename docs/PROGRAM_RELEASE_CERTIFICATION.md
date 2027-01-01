# Production release certification

The M0–M21 roadmap is implementation-complete for its declared local profiles. Release closure promotes the five M1 foundation capabilities after behavior, composition, endurance, browser-storage, documentation, interchange and packed-consumer gates have all been exercised.

## Reproducible commands

- `npm run validate:production-scenarios` executes the seven required roadmap scenarios through six deterministic reference projects.
- `npm run validate:production-release` rechecks the foundational state, memory, endurance, scenario and registry contracts.
- `npm run certify:m1:browser-storage` exercises IndexedDB and OPFS in real headless Chromium, including corruption rejection and recovery.
- `npm run validate:v12:package` builds and installs the tarball into an isolated clean consumer and tests all public entrypoints.
- `npm test` executes the complete permanent behavior and type suite.
- `npm run renderer:verify -- ../renderer` verifies exact Renderer source synchronization.

## Scope

“Production” means the checked-in capability satisfies the registry’s evidence categories in the named profile. It does not turn local simulations into physical-device, public-service, app-store or public-registry evidence. XR remains a permission/frame-policy contract without a headset result; rendering examples do not claim physical GPU execution; multiplayer does not claim an internet deployment. Public npm/GitHub release remains an explicit maintainer action requiring credentials and is excluded from local certification.

The authoritative inventory is `certification/capability-registry.json`; the release decision and exclusions are in `certification/program-release-audit.json`.
