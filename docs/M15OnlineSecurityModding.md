# M15 online, security, and modding

M15 certifies local CPU/headless contracts for rollback networking, distributed world-cell migration, opt-in attestation validation, and capability-based modding.

Existing rollback simulation, physics islands, RPC schemas, replay protection, secure packet channels, replication schemas, authority policy, and edge world cells remain canonical. Certification covers late-input rollback, replayed ticks, state hashes, mismatch detection, deterministic shard selection, versioned migration, and bounded migration failures. It does not claim public-Internet latency, universal cross-platform floating-point identity, or production datacenter throughput.

`OptInAttestationValidator` is disabled unless requested by policy. When used, it validates issuer trust, freshness, nonces, artifact hashes, and signatures through caller-injected cryptographic adapters. It does not collect device identity or silently enable remote attestation. Trust roots, signing keys, artifact hashing, and user consent remain application responsibilities.

`CapabilityManifestPolicy` validates explicit allowlisted capabilities and quotas. Existing `RuntimeModSandbox` never evaluates source strings and exposes only granted APIs; untrusted JavaScript uses the existing dedicated Worker or sandboxed iframe adapters. Certification covers capability denial and quotas, but does not claim that pre-imported same-realm modules are isolated from their host-the Worker/iframe boundary is required for hostile code.

Permanent certification is local CPU/headless. Physical networks, remote attestation services, browsers, and hostile-code penetration testing remain unavailable exclusions.
