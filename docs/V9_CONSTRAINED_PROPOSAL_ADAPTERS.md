# Constrained semantic and agent proposal adapters

`SemanticLanguageProposalAdapter` accepts an injected language provider but never executes provider source. Structured proposals are recursively sanitized, restricted to allowlisted create/set/relate/delete commands, converted to the non-executable scene DSL, and committed through the compiler's schema validation and atomic rollback. Input, command, array and nesting bounds are enforced; dry runs restore the exact graph checkpoint.

`BoundedAgentPolicyAdapter` lets an injected learned policy choose only among caller-provided candidate goals or actions. It receives sanitized agent state, beliefs and opaque candidate metadata. Candidate count, timeout and confidence thresholds are bounded. Unknown, malformed, low-confidence or timed-out selections fall back deterministically to the first safe candidate. HTN decomposition, preconditions and action execution remain authoritative.
