# V12 code-first production modeling

FaoxomJS 12.1 extends the procedural modeling stack so high-detail assets can be authored entirely from code without importing a source model.

## Production surface modeling

- `WeightedNURBSCurve` evaluates rational B-spline curves with weighted control points, analytic domains, tangents, uniform sampling, and curvature-sensitive adaptive sampling.
- `WeightedNURBSSurface` evaluates rational tensor-product surfaces and emits indexed, UV-mapped, smooth-normal geometry at configurable final tessellation.
- Existing half-edge editing, Catmull–Clark subdivision, weighted creases, multi-segment bevels, sweeps, lofts, lathes, solidification, mirroring, arrays, and CSG remain composable.

## UV and tangent workflow

`SmartUVUnwrapper` builds angle-bounded connected charts, chooses a projection from each chart’s aggregate normal, applies deterministic atlas packing and padding, and emits seam-safe vertices. `TangentSpaceGenerator` creates orthonormal four-component tangent frames with handedness for normal mapping.

## Retopology and sculpting

`QuadRetopologizer` pairs compatible triangle regions into consistently ordered quads, optionally relaxes the result, and projects relaxed vertices back to the source BVH. `SculptSession` supports draw/inflate, smooth, flatten, pinch, grab, and crease brushes with smooth, linear, or sharp falloff, symmetry, bounded history, undo, normal regeneration, and bounds regeneration. `MultiresolutionSculpt` stores subdivision levels and level-local detail offsets.

## Geometry nodes

`GeometryNodeGraph` is a serializable, cacheable, cycle-checked procedural graph. Built-in nodes cover input/value/output, transforms, merge, subdivision, bevel, solidify, arrays, Booleans, and mapped subgraphs. `GeometryNodeRegistry` permits application-defined nodes without expanding the kernel.

## Hair and grooming

`HairGroom` distributes deterministic roots over a surface by area, interpolates guide strands, applies length, gravity, and curl controls, and emits either tapered tube geometry or realtime hair cards.

## Procedural asset generators

`ProceduralAssetFactory` supplies parameterized production examples for gears, multi-segment beveled panels, staircases, lathed hollow vessels, and modular facades. These generators demonstrate import-free hard-surface, architectural, and product workflows.

## Avoiding rounded or faceted output

1. Use explicit topology, NURBS, sweeps, lathes, and lofts for primary forms.
2. Use crease-aware Catmull–Clark and multi-segment bevels for manufactured surfaces.
3. Reserve SDF remeshing for organic blends or intentionally rounded transitions.
4. Set final NURBS/sweep/lathe tessellation from the intended screen and bake resolution.
5. Unwrap final topology, generate tangent frames, and bake normal, curvature, cavity, AO, bent-normal, and thickness maps.
6. Use multiresolution detail or displacement for secondary and tertiary forms rather than forcing all detail into the base cage.

## Certification

`npm run validate:v12:code-modeling` permanently validates weighted NURBS evaluation, a 1,681-vertex smooth surface, UV charting and tangent generation, complete triangle-to-quad pairing on the reference mesh, symmetric sculpt strokes and undo, two multiresolution levels, cached geometry-node execution, guide interpolation, card/tube hair output, and five procedural asset families.
