# FaoxomJS v9 world-simulation tranche

## Planet-to-pebble coordinates

`PlanetToPebbleCoordinates` represents positions as integer world cells plus bounded local coordinates. It supports normalization, exact cell-relative differences, origin rebasing, and high/low float splitting for GPU upload. It complements `FloatingOrigin` and the WGS84/ECEF geospatial camera rather than replacing either system.

## Deterministic simulation and time travel

`DeterministicWorldSimulation` provides ordered fixed-step systems, seeded random streams, tick-addressed immutable input copies, snapshots, restoration, and checksums. `TimeTravelDebugger` keeps bounded snapshots and input history, supports rewind/replay and branch creation, and reports history eviction explicitly.

Determinism is guaranteed only when registered systems use the provided tick, delta, inputs, and random source and avoid nondeterministic browser APIs. Cross-engine floating-point bit identity is not claimed.

## Procedural world direction

`ProceduralWorldDirector` schedules deterministic weighted rules under cooldown, count, condition, and per-update budget constraints. Rule execution is application-owned and can return asynchronous work tracked by the director.

## Million-agent hierarchy

`HierarchicalCrowdSystem` supports a capacity of one million by separating explicit agents from aggregate population cells. Explicit agents dynamically move between full, reduced-frequency, and statistical tiers according to observer distance. It does not allocate one million heavyweight scene objects or claim one million full navigation/animation simulations.

## Destruction graph

`DestructionGraph` models supports, structural nodes, breakable bonds, local damage, connected-support propagation, collapse, snapshots, and restoration. Geometry fracture generation and rigid-body debris remain integrations with existing CSG, `DestructionBody`, and physics systems.

## Unified fields

`UnifiedFieldSimulation` stores sparse chunked scalar or vector channels for wind, smoke, temperature, moisture, water, snow, sand, or application-defined quantities. It provides negative-coordinate-safe addressing, sparse allocation, sampling, dissipation, and reporting. GPU solvers can consume the same channel/chunk contract.

## Living ecosystems

`LivingEcosystemSimulator` tracks species populations by world cell with seeded state, logistic growth, mortality, environment-dependent capacity, snapshots, and reporting. Individual animals can be promoted into the hierarchical crowd system near players.

## Universal vehicles

`UniversalVehicleFramework` composes force-producing modules over a shared deterministic integrator. Built-in module factories cover propulsion/steering, buoyancy, and aerodynamics. Existing raycast-wheel `Vehicle` remains the specialized road-vehicle implementation; tracked, hover, marine, and spacecraft behavior can be composed through modules without changing the integrator contract.
