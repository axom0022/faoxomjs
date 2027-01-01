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

This subsystem remains a release candidate until the remaining M1 memory-layout, causal-state, device-storage, and long-duration gates are completed.
