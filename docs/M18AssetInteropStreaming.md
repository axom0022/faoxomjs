# M18 asset interoperability, streaming, and live operations

M18 certifies local CPU/headless contracts for glTF structural round-trip auditing, a bounded USD composition model, deterministic asset cooking, progressive range loading, offline overlays, atomic signed-patch adapters, generation recovery, and pinned remote configuration.

`GLTFRoundTripAuditor` inventories glTF 2.0 scenes, nodes, meshes, materials, textures, images, animations, skins, cameras, and declared extensions. It reports count changes, removed extensions, unsupported required extensions, version mismatches, and stable document fingerprints. This is structural and declared-extension auditing-not a claim of universal image, mesh-compression, animation, or vendor-extension codec fidelity.

`USDCompositionStage` models layers, references, deferred payloads, strength ordering, overrides, variant selections, and schema metadata. Snapshot/restore is versioned. It is a JSON-native composition subset and does not claim compatibility with Pixar OpenUSD, USD crate files, USDA parsing, USDZ, Hydra, a schema registry, or a WASM OpenUSD build.

`ProgressiveAssetRepository` validates bounded range reads, cache hits, offline snapshots, immutable overlay generations, caller-verified patch signatures, interruption before atomic promotion, integrity checks, session-pinned configuration, and generation recovery. Existing asset registries, deterministic cooking, streamable packages, content-addressed graphs, predictive streaming, and atomic release plans remain canonical.

Production cryptographic trust requires an application-supplied signature verifier and trust roots. Browser OPFS/IndexedDB persistence requires a storage adapter. Permanent tests use in-memory range and snapshot adapters; they make no public-CDN throughput, browser durability, remote-signing-service, OpenUSD-library, Alembic, MaterialX, or legally isolated FBX converter certification claim.
