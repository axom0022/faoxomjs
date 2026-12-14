# Semantic scene graph and constrained scene compilation

`SemanticSceneGraph` stores typed entities, validated properties, spatial positions, and schema-constrained relations. Ontologies support inheritance, required properties, primitive types, numeric ranges, enumerations, and relation target types. Queries filter by semantic type, exact properties, or spatial radius.

`ConstrainedSceneCompiler` accepts a deliberately non-executable scene language: `CREATE id:type AT x y z`, `SET id.property = value`, `RELATE source predicate target`, and `DELETE id`. It never evaluates JavaScript or invokes arbitrary constructors. Every command is checked against the ontology.

Compilation is atomic by default. Any invalid command restores the complete graph checkpoint and returns line-specific diagnostics. Non-atomic mode is available for editor workflows that want accepted commands retained alongside diagnostics. Command ceilings bound hostile or accidental input.

Canonical snapshots and deterministic hashes support captures, content addressing, network comparison, and `RealityKernel` integration. This is the constrained semantic foundation for later natural-language planners: a language model may propose this DSL, but only the deterministic compiler can mutate authoritative scene state.
