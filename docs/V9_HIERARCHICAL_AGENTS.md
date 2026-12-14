# Hierarchical agents and sensors

`HierarchicalAgent` combines timestamped sensor beliefs with hierarchical task-network planning. Sensors define sampling intervals, ranges, confidence, and deterministic sequence numbers. New observations replace beliefs by timestamp and confidence rather than mutation order.

Primitive actions declare preconditions, predicted effects, cost, and asynchronous execution. Compound tasks provide conditional decomposition methods. Planning recursively simulates effects, rejects invalid branches, and selects the lowest-cost valid decomposition within a bounded depth.

Execution rechecks preconditions against current state and beliefs before every action. Failed or invalid actions clear the plan and trigger controlled replanning rather than applying predicted effects. Successful actions atomically apply declared and runtime effects.

`HierarchicalAgentRuntime` advances agents in stable identity order with fixed-step timing and per-tick work ceilings. Agent snapshots expose beliefs, plans, goals, execution state, and telemetry for deterministic captures and network replication.
