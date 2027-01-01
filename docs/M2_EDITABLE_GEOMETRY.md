# M2 — Editable Geometry Kernel

Status: **in progress / candidate**. This document records implemented M2 increments and does not certify the complete M2 exit gate.

## Attribute-domain increment

`AttributeDomainMesh` layers a schema-controlled attribute model over `TopologyMesh`.

Supported domains:

- `point` — topological vertices;
- `edge` — undirected topology edges;
- `face` — polygons and material metadata;
- `corner` — face-loop values such as UV seams and split normals;
- `instance` — per-instance values and optional transforms.

A definition declares its scalar type (`float`, `int`, `uint`, `bool`, or `string`), component count, default, interpolation policy (`linear`, `normalized`, `nearest`, or `discrete`), required state, and geometry output name. Validation rejects missing required layers, non-finite numeric values, invalid component counts, and invalid topology.

The container supports deterministic canonical serialization, round-trip reconstruction, cloning, geometry conversion with corner expansion, material groups, typed schema manifests, and topology-editor dispatch. The serialized representation records point, edge, face, corner, and instance data independently.

## Operator preservation implemented in this increment

The rebuild-based topology editor now carries face-loop data through descriptions. Explicit corner remapping or interpolation is implemented for:

- edge split;
- edge collapse and vertex merge;
- face inset and extrusion;
- triangulation and face poke;
- duplication;
- plane bisect and knife-plane clipping;
- loop cut;
- bridge and hole-fill boundary generation;
- edge flip and edge/face/valence-two-vertex dissolve;
- edge extrusion;
- tolerance welding with configurable point, edge, and corner conflict policies.

Exact surviving edge attributes are restored after description rebuilds. Splitting or extruding an edge inherits its edge attributes on generated continuation edges. Flip moves the old diagonal data to the replacement diagonal. Dissolve supports deterministic `first`, `last`, `average`, and conflict-rejecting policies. Welding preserves face-loop attributes and independently resolves point, edge, and corner conflicts.

`AttributeTransfer` supports nearest-surface, directional/bidirectional raycast, nearest-vertex, and topology-identity correspondence. `AttributeTransferMap` caches and serializes reusable mappings with source/target revision checks and distance statistics. Point and corner numeric layers use BVH barycentric sampling, discrete layers use the dominant source corner, face layers follow the nearest source triangle, edge layers use deterministic nearest-midpoint matching, and instance layers use stable index mapping. Maximum distance, raycast fallback, schema conflict, blend weight, and `keep`/`default`/`error` miss policies are explicit.

## Versioned editable-mesh interchange

`EditableMeshInterchange` defines version 2 of the full editable-mesh envelope. It preserves schemas and all five attribute domains, topology, materials, instances, revision metadata, and user data. Canonical JSON and deterministic binary encoding are supported; binary payloads carry a magic header, bounded length, and CRC-32 corruption detection.

Import applies explicit migration from the legacy topology JSON format, direct attribute-domain documents, and version 1 envelopes. Validation runs before allocation and enforces configurable byte, vertex, face, corner, definition, and attribute-key limits. The built-in `ModelingInterchangeRegistry` exposes `editable-mesh` and `editable-mesh-json`, including automatic detection and topology-only import.

Rebuild and orphan-removal paths now retain corner layers, edge attributes, creases, and bevel weights. The interchange fuzz gate additionally runs 256 randomized non-manifold operator cases: an edit must either reject atomically or produce a manifold, internally valid result.

`EditableMeshStreamEncoder` and `EditableMeshStreamDecoder` provide framed asynchronous transfer for large documents. Frames carry independent lengths and CRC-32 checksums, sequence offsets, declared element counts, cancellation, and resource limits. Decoding accepts arbitrary byte boundaries and retains at most the caller's incoming chunk plus one incomplete frame rather than buffering the complete encoded document. The endurance workload streams 16,641 vertices, 16,384 quad faces, and 65,536 corners through 132 frames.

## Topology properties and quadrangulation

`TopologyPropertyAnalyzer` independently checks edge-incidence histograms, radial-cycle ownership, disconnected vertex fans and bow ties, orientation conflicts, connected components, and per-component Euler characteristics. Assertions can require manifold, orientable, or closed topology without weakening diagnostic analysis of intentionally non-manifold inputs.

`QuadrangulateModifier` constructs the triangle dual graph, rejects material boundaries, creases/sharp edges, corner seams, excessive normal deviation, and non-convex pairings, then performs deterministic weighted matching. Small connected components use exact dynamic-programming matching; large components use deterministic quality-ordered matching. Generated quads preserve point, face, corner, and surviving edge data and integrate with `ModifierStack`.

The permanent property suite compares 256 randomized triangle soups against an independent edge-incidence reference and checks explicit non-manifold edge fans, bow-tie vertices, orientation conflicts, radial cycles, editor rejection, seam/material/crease constraints, and an 8,192-triangle quadrangulation workload.

## Million-element paged editing

`PagedAttributeStore` provides a typed, page-addressed substrate for large editable geometry layers without allocating one JavaScript object per element. It supports lazy pages, bounded copy-on-write transactions, deterministic undo/redo, rollback on failed edits or memory-budget rejection, bounded traces, history eviction, stable fingerprints, and independently serializable pages.

The local scale workload edits position and selection data for one million elements, then verifies exact undo/redo fingerprints. This is a CPU/headless certification and does not claim physical-device or GPU performance.

## Permanent validation

Run:

```sh
npm run validate:m2:attributes
npm run validate:m2:scale
npm run validate:m2:topology
npm run validate:m2:interchange
npm run validate:m2:streaming
npm run validate:m2:production
```

The current validator covers:

- six typed definitions across all five domains;
- an intentional UV seam sharing topology points;
- point interpolation and corner interpolation during edge split;
- edge-crease inheritance;
- material/face preservation through triangulation;
- corner preservation through extrusion, fill, bridge, flip, dissolve, and loop cut;
- point/edge/corner conflict handling during weld;
- nearest-surface, raycast, nearest-vertex, and topology-identity transfer across all five domains;
- reusable mapping, blending, fallback, and explicit miss policies;
- a composed triangulation-to-quads, transfer, edit/undo/redo, binary/stream interchange, and production-analysis workload;
- topology-editor undo/redo;
- deterministic serialization and reconstruction;
- expanded render geometry and material groups;
- 128 deterministic split/serialization fuzz cases;
- one-million-element position and selection edits with exact undo/redo;
- bounded page memory, history, trace, rollback, and page interchange;
- conservative local runtime gates.

This gate is included in `npm test`. It supplements rather than replaces the existing topology, modeling fuzz, and production mesh-core validators.

## Remaining M2 certification work

M2 remains candidate until all roadmap exit criteria pass. Remaining work is final M2 certification: aggregate the permanent gates, audit every roadmap deliverable and operator policy, record any explicit exclusions, and only then promote capability maturity.
