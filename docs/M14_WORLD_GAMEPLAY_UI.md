# M14 world, gameplay, AI, and spatial UI

M14 certifies deterministic local CPU/headless contracts for large-coordinate partitioned worlds, gameplay state, symbolic crowd/story direction, localization, and accessible spatial UI.

Existing `WorldPartition`, `UnifiedSpatialDatabase`, `PlanetToPebbleCoordinates`, large-world Renderer coordinators, and streaming/residency systems remain the production world foundation. Certification covers exact reconstruction at trillion-unit coordinates and predictive partition selection; it does not claim unlimited precision or unbounded residency.

`GameplayRuntime` provides fixed-tick systems, entities and components, queued actions, bounded events, deterministic ordering, and serializable state. `AbilityQuestSystem` adds resources, cooldowns, guarded quest transitions, and state restoration. It is a framework contract rather than a complete game-specific ability library.

`SymbolicCrowdStoryDirector` combines facts, deterministic priority rules, bounded story beats, and distance-tiered crowd representations. Existing navmesh crowd, hierarchical crowd, procedural director, and semantic-world systems remain available for steering and world integration. This is deterministic symbolic orchestration, not a claim of general intelligence or unrestricted natural-language generation.

`LocalizationCatalog` provides locale fallback, plural selection, and named interpolation. `SpatialUIModel` provides directional focus, activation, preference propagation, and a serializable accessibility tree. It integrates with the existing DOM-backed `SpatialAccessibilityTree`. Full assistive-technology behavior still depends on the host browser and device.

Permanent certification is local CPU/headless. Physical-device, browser assistive-technology, and massive distributed-world results remain excluded unless real hardware or deployment evidence is supplied.
