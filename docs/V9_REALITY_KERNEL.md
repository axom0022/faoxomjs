# FaoxomJS v9 reality kernel

`RealityKernel` is the shared causal substrate for temporal levels of reality, counterfactual simulation, uncertainty-aware state, world invariants, conservation, observer-relative projections, and causal compression.

## Atomic world transactions

World changes are collected in `RealityTransaction` command buffers. A commit clones the current entity state, applies every command, measures conserved quantities, evaluates all registered invariants, and publishes only if the complete transaction succeeds. Rejected transactions leave the live world unchanged.

Commands cover entity creation/removal, nested state writes/deletes, causal events, and representation-level transitions. Every accepted transaction receives a deterministic event and state hash.

## Temporal levels of reality

Numeric representation levels register materialization and compression adapters. Canonical truth remains independent from its current representation payload. Promotion and demotion can therefore change agent, physics, rendering, or statistical detail without discarding identity or authoritative state. Representation validators and conservation laws run across transitions.

## Conservation and invariants

Conservation laws measure arbitrary quantities over the world, define tolerances, and can explicitly authorize deltas for transactions such as minting, spawning, or external transfers. Invariants inspect the complete draft world before publication and can reject impossible state.

## Uncertainty-native evidence

`UncertainValue` stores scalar or vector means, variances, and provenance metadata. Independent evidence fuses by precision weighting. Observations update entity truth, retain uncertainty records, rematerialize the active representation, and append causal evidence events.

## Counterfactual worlds

A fork receives a copy of canonical state, constraints, conservation laws, and representation adapters while maintaining an independent event timeline. `counterfactual()` executes alternatives concurrently and scores them without mutating the source world. Branch merges require an unchanged base version or an explicit conflict resolver.

## Multi-observer consistency

Observers define filters and projection functions over canonical entities. Each view receives a version, tick, uncertainty declaration, deterministic hash, and observer-specific entity projection without mutating shared truth.

## Causal compression

Checkpoints store hash-verified world snapshots. `compress()` emits a deterministic seed, optional base checkpoint, causal events after the base, and a hashed head. This is a foundation for generator-plus-delta streaming rather than transmitting only disconnected final state.

## Certification boundary

Tests cover atomic rejection, nested commands, conservation, invariants, representation promotion/demotion, uncertainty fusion, observer projections, snapshots, causal packages, forks, conflicts, merges, and ranked counterfactuals. This kernel supplies consistency semantics; specialized renderers, physics solvers, networks, and world generators remain responsible for interpreting representation payloads.
