# Content-addressed assets and proofs

`ContentAddressedAssetGraph` is a deterministic asset build graph backed by Web Crypto SHA-256. Sources deduplicate by bytes, content type, and metadata. Derived assets deduplicate by transform version, dependency identities, and canonical parameters, so build names do not change identity.

Transforms run once for an identical derivation, can validate output before publication, declare byte ceilings and content types, and emit proof claims. Concurrent identical builds share one in-flight promise.

Every `ProofCarryingAsset` includes its content hash, derivation key, dependency keys, transform/version, metadata, claims, and a proof hash over that immutable manifest. Built-in verification covers bytes, dependency availability, byte ceilings, content types, finite values, and bounds. Applications can register domain-specific asynchronous claim verifiers and signature verification without adding a core dependency.

`provenance()` returns the complete reachable derivation DAG. Eviction refuses to remove assets still referenced by another asset. `manifest()` serializes graph metadata without embedding asset bytes.

The proof establishes reproducibility and declared software invariants. It does not constitute physical-device, scientific, safety, or regulatory certification unless a separate trusted verifier supplies that evidence.
