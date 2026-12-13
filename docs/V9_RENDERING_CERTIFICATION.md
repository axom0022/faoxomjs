# v9 rendering-system certification additions

## Clustered lighting

`LightClusterGrid` now exposes explicit global and per-cluster limits, resize support, validated near/far reconfiguration, and overflow statistics. When a cluster exceeds capacity, assignments are deterministically retained in input order and excess assignments are counted rather than silently corrupting adjacent cluster ranges. Global light truncation is also reported.

Relevant statistics are input lights, active lights, globally truncated lights, index count, overflowing clusters, and dropped assignments. Applications can react by resizing the grid, increasing capacity within device limits, sorting lights by importance before submission, or selecting a fallback lighting path.

## Frame graph

Frame-graph compilation now derives hazards in declaration order:

- RAW: a read depends on the latest preceding write;
- WAW: a write follows the latest preceding write;
- WAR: a write follows all reads since the preceding write.

Pass culling starts from side-effect passes and passes that write imported outputs, then walks dependencies backward. A later unused write can no longer replace the producer required by an earlier consumer. Transient resource lifetimes continue to drive compatible non-overlapping texture and buffer aliasing.

Default transient WebGPU buffers use the valid `STORAGE` flag rather than the nonexistent `STORAGE_BINDING` name. Usage constants have numeric fallbacks for contract testing outside a browser. Tests cover WAR ordering, dead-pass elimination, aliasing, aligned buffers, execution order, submission, and resource destruction.
