# M6 — UV, Painting, Baking, Procedural Textures, and Color

Status: **production certified**. The aggregate local CPU/headless gate, package-wide suite, typecheck, and packed-consumer validation cover every M6 roadmap deliverable and exit criterion.

## UV production workflow

The UV system provides seam-aware unwrap, live transforms, pins, overlap and flip detection, distortion metrics, texel-density analysis, stacking/alignment workflows, UDIM placement, and deterministic atlas packing. Smart projection, conformal, true LSCM, angle-based, and constrained ABF++ solvers retain explicit convergence diagnostics. MaxRects-style packing reports utilization, rotation, density constraints, overlap, and free rectangles.

## Layered painting

`ProductionPaintDocument` supports texture, vertex, weight, mask, projection, and PBR-channel painting. Texture layers span UDIM tiles and expose opacity, enable state, normal/add/multiply/erase blending, bounded undo/redo, deterministic compositing, and canonical interchange. Vertex-domain painting writes explicit geometry attributes.

The permanent channel registry covers base color, normal, roughness, metalness, emission, alpha, height, AO, curvature, thickness, ID, material, mask, and weight.

## Baking

`ProductionBakeSuite` composes the selected-to-active cage/raycast baker and geometry-map baker. It produces normal, AO, curvature, height, thickness, ID, position, material, and PBR-channel maps with padding and UDIM handling. Reports expose projected samples, ray misses, UV overlaps/degeneracy, per-map coverage, and reference RMS/maximum error.

## Procedural textures

`TextureGraphCompiler` validates a bounded acyclic graph and compiles deterministic CPU evaluation for 2D/3D seeded noise, checker patterns, arithmetic, mixing, clamping, and external inputs. Node and execution-time limits are explicit.

## Color management

`ColorManagementPipeline` provides linear-sRGB and sRGB transfer functions, Display P3 and ACEScg matrix transforms, HDR/wide-gamut validation, and registered OCIO adapters. OCIO support is an adapter boundary rather than a bundled configuration claim.

The float-surface export preserves dimensions, channel names, color-space metadata, and Float32 data in an EXR-oriented envelope. It is not claimed as a complete OpenEXR file codec.

## Exit-gate results

The permanent corpus validates three UV assets, two UDIM tiles, and 14,336 painted samples with zero serialization loss. The baker comparison covers 14,400 values with zero deterministic reference error and separate forced ray-miss and UV-overlap fixtures.

Run:

```sh
npm run validate:m6:production
npm run validate:m6
```

The machine-readable coverage matrix is `certification/m6-audit.json`. Measurements are local CPU/headless results.
