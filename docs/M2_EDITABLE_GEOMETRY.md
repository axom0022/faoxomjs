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
- loop cut.

Exact surviving edge attributes are restored after description rebuilds. Splitting an edge inherits its edge attributes on both child edges. Existing face and point attributes remain attached to their domains. Further work remains before every M2 operator has an explicit policy, especially bridge/fill-generated data, dissolve/flip provenance, welding conflicts, and data transfer.

## Permanent validation

Run:

```sh
npm run validate:m2:attributes
```

The current validator covers:

- six typed definitions across all five domains;
- an intentional UV seam sharing topology points;
- point interpolation and corner interpolation during edge split;
- edge-crease inheritance;
- material/face preservation through triangulation;
- corner preservation through extrusion;
- topology-editor undo/redo;
- deterministic serialization and reconstruction;
- expanded render geometry and material groups;
- 128 deterministic split/serialization fuzz cases;
- a conservative five-second local runtime gate.

This gate is included in `npm test`. It supplements rather than replaces the existing topology, modeling fuzz, and production mesh-core validators.

## Remaining M2 certification work

M2 remains candidate until all roadmap exit criteria pass. Remaining work includes complete per-operator domain policies; non-manifold property suites; quadrangulation and data-transfer certification; million-element edit/undo budgets and traces; migration/interchange contracts; packed-consumer and headless tooling checks; production workloads; and final capability/release certification.
