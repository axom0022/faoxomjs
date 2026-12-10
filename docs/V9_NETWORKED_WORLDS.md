# FaoxomJS v9 networked-world tranche

## Zero-config multiplayer

`ZeroConfigMultiplayer` accepts any transport exposing `send` and either `subscribe` or browser-style message events. It provides schemas, quantized deltas, ownership, snapshot sequencing, stale-packet rejection, interest filtering, bandwidth budgets, history, interpolation, and statistics. WebSocket, WebTransport, WebRTC, loopback, and server transports can share the same contract.

“Zero-config” means that basic replication does not require an application-specific protocol. Authentication, encryption, matchmaking, durable identity, anti-cheat, and production relay infrastructure remain deployment responsibilities.

## Network-aware scene graph

`NetworkAwareSceneGraph` records ownership, authority mode, replication priority, relevance radius, bandwidth estimate, tags, dirty versions, and spatial relevance. Selection is deterministic and budget-aware.

## Rollback physics

`RollbackPhysicsCoordinator` partitions simulation into independently rewindable islands backed by the existing `RollbackSimulation`. Inputs and corrections affect only the relevant island. State hashes, bounded history, correction metrics, and entity migration are exposed. Cross-browser floating-point bit identity is not claimed.

## Edge-distributed cells

`EdgeDistributedWorldCells` assigns cells by worker capacity/load and migrates state through a two-endpoint transfer contract. Migration commits ownership only after transfer succeeds; failures leave the source authoritative. Concurrency limits, versions, worker liveness, and load accounting are explicit.

## Replay as a URL

`ReplayAsURL` stores compact replay bytes in a URL fragment, preventing normal HTTP requests from sending replay contents to a server. It supports JSON or binary replay data, base64url encoding, custom fragment keys, and strict size limits. Large replays should use an application-owned object store and a signed identifier rather than oversized URLs.

## Collaborative runtime editing

`CollaborativeRuntimeEditor` composes the existing operation-based CRDT and presence systems with allowlisted command handlers, permission checks, transactions, rollback, undo, and remote operation application. Arbitrary code execution is not permitted by the API. Authentication and durable CRDT persistence remain server integrations.
