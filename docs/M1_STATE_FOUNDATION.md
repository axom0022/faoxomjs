# M1 State Foundation

The M1 state foundation is the common substrate for later creation, simulation, networking, save, replay, and tooling milestones. It is exposed from `faoxomjs/runtime` and the complete engine root.

## Components

### `VersionedSchemaRegistry`

- Positive integer schema versions
- Strict field validation, defaults, enums, nested array descriptors, and custom validators
- Ordered one-version-at-a-time migrations
- Validation before and after migration
- Machine-readable schema and migration manifest

### `PersistentProjectStore`

- SHA-256-addressed immutable project nodes
- Named branches and stable content hashes
- Parent history
- Canonical diffs and patches with base and target fingerprint checks
- Three-way merge with explicit conflicts and programmable resolution
- Reachability pruning and explicit node budgets
- Defensive canonical cloning on input and checkout

The project store is for authoring and durable state. Compiled runtime data structures remain separate so authoring immutability does not impose per-frame allocation.

### `DeterministicTickRuntime`

- Integer-microsecond fixed ticks
- Stable system ordering by priority and identifier
- Seeded deterministic RNG owned by the runtime
- Tick-addressed input snapshots
- Idempotent event keys
- Bounded frame delta and substep count
- Checkpoint/restore including RNG, event history, accumulator, and registered subsystem state
- Canonical state fingerprints for replay verification

The deterministic profile guarantees repeatability only when registered systems use deterministic operations. WebGPU floating-point work is not automatically bitwise deterministic across vendors.

### `TraceRing`

- Bounded zero-growth ring after construction
- Events and spans
- Injected clock for deterministic tests
- Dropped-record accounting
- Disabled no-op path

### `AtomicGenerationStore`

- Write, verify, publish-pointer generation protocol
- SHA-256 payload verification
- Previous-generation preservation when a write fails
- Recovery by scanning valid manifests and payloads
- Memory, OPFS, and IndexedDB backends
- Canonical payload encoding and metadata

The protocol provides recoverable generation publication. Browser storage durability still follows the guarantees of the selected browser backend and underlying filesystem.

## Canonical state rules

Canonical values support:

- null, booleans, finite numbers, strings, undefined and bigint
- plain objects and arrays
- typed arrays and ArrayBuffer
- Date, Map, and Set

Object keys and unordered collections are sorted deterministically. Cycles, functions, symbols, invalid dates, and non-finite numbers are rejected rather than silently changed.

## Validation

`npm run validate:m1:state` permanently covers:

- Schema defaults, strict validation, and migration
- Canonical ordering and typed-value cloning
- Immutable commits and content deduplication
- Diff/apply equivalence
- Disjoint merge, conflict detection, and resolution
- Reachability pruning
- Checkpoint/restore replay identity
- RNG restoration and idempotent event behavior
- Frame clamping and bounded substeps
- Trace overflow accounting
- Interrupted save preservation
- Corruption detection and previous-generation recovery
- Runtime package export availability

## Advanced memory and causality layer

### `CopyOnWritePageArena`

- Configurable fixed-size pages and explicit physical/virtual budgets
- Zero-copy branch creation through shared page tables
- Page-granular copy-on-write
- Reference-counted reclamation
- Branch fingerprints and sharing telemetry

### `GenerationalHandlePool`

- Stable external `{ index, generation }` handles
- Dense internal storage with swap removal
- Stale-handle rejection
- Safe slot reuse through generation increments
- Snapshot and restore

### `DirtyHierarchy`

- Bounded bitset-backed dirty state
- Deterministic depth order
- Parent-to-descendant invalidation
- Cycle detection and explicit consumption

### `MortonSpatialIndex`

- Signed 21-bit-per-axis Morton cells
- Stable entity identifiers independent of memory order
- Radius queries with exact final distance checks
- Explicit query-cell budgets
- Deterministic Morton-order traversal

### `CausalMutationGraph`

- Actor Lamport clocks
- Content fingerprints and explicit dependencies
- Descendant impact discovery
- Selective deterministic replay
- Bounded mutation storage and leaf compaction hooks

### Memory budgets and quality fallback

`MemoryBudgetLedger` rejects allocations or resizes that cross declared category budgets and records high-water marks. `QualityFallbackController` selects ordered quality tiers using frame time, memory pressure, dwell periods, and asymmetric downgrade/upgrade hysteresis.

`npm run validate:m1:memory` covers page isolation, physical-page sharing, stale handles, dense compaction, hierarchical invalidation, Morton queries, 10,000 linked causal mutations, selective replay, budget rejection, and quality degradation/recovery.

## Endurance and browser-backed certification

`npm run validate:m1:endurance` executes two independent 240,000-tick deterministic runs, 5,000 copy-on-write branch cycles, 200,000 handle create/remove cycles, and 480,000 bounded trace events. The gate requires matching state fingerprints, complete branch-page reclamation, no live handles, less than 16 MiB retained heap after explicit garbage collection, and completion within 30 seconds.

`npm run certify:m1:browser-storage` runs in a real local headless Chromium instance rather than a mocked storage API. It writes 64 generations independently through IndexedDB and OPFS, verifies the latest payload, corrupts it, rejects the corruption, recovers generation 62, and confirms that an incomplete temporary write cannot alter the published generation.

`npm run certify:m1` aggregates all state, memory, endurance, IndexedDB, and OPFS gates. M1 is production-certified for its declared local and headless-browser environments. Packed-consumer and program-release certification are recorded in `certification/program-release-audit.json`; physical-device and additional-browser results are not claimed.
