# M5 - Production Sculpting, Remeshing, and Retopology

Status: **production certified**. The aggregate local CPU/headless gate, package-wide suite, typecheck, and packed-consumer validation cover every M5 roadmap deliverable and exit criterion.

## Sculpt hierarchy and remeshing

The existing multiresolution hierarchy preserves editable base topology and per-level detail grids. Dynamic topology supports deterministic split/collapse adaptation, bounded batches, asynchronous execution, worker classification, rollback, and cancellation. Voxel and adaptive dual-contour remeshing retain explicit cell budgets and manifold validation.

## Production stroke engine

`ProductionSculptSession` uses a deterministic spatial index so a stroke visits local candidates rather than scanning the complete asset. The production brush set is:

- push, pull, draw, inflate, crease, smooth, flatten, scrape, and clay;
- grab, snake, pose, cloth, and elastic;
- mask, face-set, and texture.

Stroke samples carry position, pressure, tilt, and time. Fixed-spacing interpolation makes input-device sampling independent of frame segmentation. XYZ symmetry, smooth/linear/sharp falloff, procedural brush textures, masks, and face sets are permanent behavior.

Sculpt layers store independent displacements over an immutable persistent base. Layers have opacity and enable state. Bounded undo/redo records only changed vertices. `SculptStrokeRecord` provides canonical JSON, integrity fingerprints, and deterministic replay.

## Retopology

`ProductionRetopologySession` composes the triangle BVH and editable topology kernel for projection, iterative relaxation, patch filling, loop completion, and quad-dominant edits. Existing cross fields, separatrix tracing, patch layouts, pole/T-junction templates, and patch assembly remain the automatic quad-retopology path.

Every production report includes manifold and closed state, production readiness, quad ratio, pole count, edge-length variation, mean/maximum aspect distortion, and mean/maximum source-projection error.

## High-poly and out-of-core operation

The permanent scale workload builds a spatially indexed two-million-vertex asset and executes a pressure/tilt clay stroke under explicit local latency, resident-byte, heap-growth, visited-element, and trace budgets. The retained out-of-core system limits resident pages and supports memory, IndexedDB, and filesystem adapters with integrity checks, durable manifests, resume, quota retry, and permission-failure propagation.

The measured budgets are local CPU/headless certification results, not universal device guarantees.

## Permanent validation

Run:

```sh
npm run validate:m5:production
npm run validate:m5
```

The machine-readable coverage matrix is `certification/m5-audit.json`. The aggregate gate combines the two-million-element workload with the existing multiresolution, dynamic-topology, remeshing, out-of-core, retopology, workflow, and modeling-fuzz suites.
