# FaoxomJS V12 procedural modeling

FaoxomJS 12.0.0 includes a zero-runtime-dependency procedural modeling kernel. Import the complete API from `faoxomjs/modeling` or the package root.

## Topology kernel

`TopologyMesh` is a mutable radial half-edge mesh. It stores explicit vertices, directed half-edges, undirected edges, faces, radial cycles, twins, boundary state, material assignments, corner data, edge creases, and bevel weights. Faces may be triangles, quads, or n-gons.

```js
import { TopologyMesh } from "faoxomjs/modeling";

const cage = TopologyMesh.fromFaces(positions, quadFaces);
cage.setEdgeCrease(vertexA, vertexB, 1);
cage.setEdgeBevelWeight(edgeId, 0.75);
const report = cage.validate({ closed: true });
const geometry = cage.toGeometry();
```

`TopologyMesh.fromGeometry()` imports indexed or non-indexed triangle geometry. Use `weldTolerance` when the source duplicates vertices at UV or normal seams. For subdivision cages where quad flow matters, construct the topology from quad/n-gon faces rather than importing an already-triangulated GPU mesh.

## Topology editing and transactions

`TopologyEditor` adds validated, undoable edit transactions over a `TopologyMesh`. It includes edge split/collapse, face inset and region extrusion, equal-count loop bridging, boundary filling, triangulation, and loop/ring traversal. UVs, colors, skin data, morph targets, and numeric custom attributes are interpolated through edits and Catmull-Clark generation.

## Non-destructive modifier stack

`ModifierStack` evaluates ordered modifiers without changing its input. It supports enable/disable state, viewport/render policy, preview levels, cached intermediate stages, reordering, invalidation, JSON serialization, custom modifier registration, and geometry or topology output.

Built-in modifiers:

- `CatmullClarkModifier`
- `BevelModifier`
- `SolidifyModifier`
- `MirrorModifier`
- `ArrayModifier`
- `DisplaceModifier`
- `BooleanModifier`
- `SmoothModifier`
- `WeldModifier`

```js
const stack = new ModifierStack([
  { type: "mirror", options: { axes: ["x"], merge: true } },
  { type: "bevel", options: { width: 0.02, segments: 3, weighted: true } },
  { type: "catmullClark", options: { levels: 2, previewLevels: 1 } }
]);
const finalGeometry = stack.evaluate(cage, { render: true });
```

Catmull-Clark handles arbitrary face valence, boundaries, corners, and continuously weighted edge creases. Beveling supports selection callbacks, edge weights, multiple profile segments, custom profile callbacks, material assignment, and corner caps. Solidify creates inner/outer shells and boundary rims. Mirror supports multiple axes, origins, optional plane bisection, seam welding, and winding correction. Array supports translation, rotation, scale, fit-length counts, radial distribution, curve-path distribution with tangent alignment, and optional welding.

## Boolean and implicit modeling

`AdvancedCSG` defaults to a pure-JavaScript signed-distance backend. It provides closed manifold output for union, subtraction, intersection, smooth union, and smooth subtraction. `smoothRadius` or `filletRadius` controls an implicit blend/fillet at the Boolean seam. `resolution` controls extraction quality.

```js
const cut = AdvancedCSG.subtract(body, cutter, {
  resolution: 48,
  filletRadius: 0.015
});
```

Set `manifold: false` to select the faster legacy BSP polygon backend when exact source-surface interpolation is more important than closed implicit output. The zero-dependency backend uses marching tetrahedra and topology validation; no native or WASM dependency is required.

Mesh distance and ray queries are accelerated by the public `TriangleBVH`. Extracted implicit surfaces use field-gradient normals and transfer source UV and material identifiers from the nearest source surface.

`SignedDistanceField` and `SDFMesher` are public for direct implicit modeling. Sphere, rounded box, capsule, mesh conversion, hard/smooth Boolean operations, offset surfaces, and custom sample functions are supported.

## Sweeps, extrusion, lofting, and lathes

- `AdvancedSweepGeometry` supports NURBS, Bezier, Catmull-Rom, and custom curve paths; arbitrary closed profiles; variable radius and X/Y scale; per-path tilt; profile morphing; parallel-transport frames; closed paths; and caps.
- `AdvancedExtrudeGeometry` adds depth/path extrusion, steps, taper, twist, profile morphing, and caps.
- `LoftGeometry` morphs resampled cross-sections with per-section position, scale, and rotation.
- `AdvancedLatheGeometry` supports variable profile radii, angular ranges, and open or closed revolutions.

```js
const cable = new AdvancedSweepGeometry(path, {
  profiles: [roundProfile, { t: 1, points: flatProfile }],
  radius: t => 0.02 + t * 0.01,
  tilt: t => t * Math.PI,
  segments: 96
});
```

## Procedural surfaces and maps

`ProceduralNoise` includes deterministic value noise, multi-octave FBM, ridged noise, Worley/Voronoi distance fields, and Gabor kernels. `ProceduralDisplacement` displaces along vertex normals and can derive height, normal, roughness, and AO data. It can be used directly or as a modifier.

`GeometryMapBaker` generates normalized mean-curvature, cavity, and local ambient-occlusion attributes from mesh adjacency. `GeometryTextureBaker` rasterizes UV-space normal, curvature, cavity, ray AO, bent-normal, and thickness maps with dilation. `TextureSurface` exports standards-compliant PNG bytes or floating-point PFM bytes. `TriplanarMaterial`, `TriplanarPhysicalMaterial`, and the exported GLSL/WGSL chunks provide world-space, normal-weighted triplanar projection, including the physical-material WebGL path.

For render-time high-density displacement, combine these APIs with `MicropolygonDisplacementTessellator` or `WebGPUMicropolygonDicer`.

## Skeleton-generated geometry and pose-space deformation

`SkeletonSkinModifier` constructs a unified implicit surface around a bone hierarchy from joint positions and envelope radii, extracts a closed mesh, and creates normalized four-bone skin indices and weights.

```js
const geometry = new SkeletonSkinModifier({
  radius: (bone) => bone.userData.envelopeRadius ?? 0.1,
  jointScale: 1.15,
  smoothness: 0.04,
  resolution: 40
}).generate(skeleton);
```

Heat-diffused envelope weights are enabled with `weighting: "heat"`. `DualQuaternionSkinner` supplies CPU dual-quaternion deformation plus GLSL/WGSL contracts, while `RigModelingTools` distributes twist weights.

`PoseSpaceDeformer` supplies serializable RBF pose drivers, corrective position deltas, and procedural capsule muscles. Muscle definitions include start/end bones, radius, bulge, falloff, and an activation callback. Pose corrections and muscle deformation can be evaluated together before normal and bound regeneration.

## Production-mesh analysis and repair

`ProductionMeshAnalyzer` performs scale-aware preflight checks before destructive modeling or export. Reports cover degenerate and duplicate faces, repeated vertices, zero-length and non-manifold edges, inconsistent winding, isolated and bow-tie vertices, boundary loops, disconnected components, non-planar polygons, sliver triangles, and Euler characteristic.

```js
import { ProductionMeshAnalyzer, ProductionMeshRepair } from "faoxomjs/modeling";

const preflight = ProductionMeshAnalyzer.analyze(source, { requireClosed: true });
const { mesh, report } = ProductionMeshRepair.repair(source, {
  weldTolerance: 1e-7,
  conformTJunctions: true,
  fillHoles: true,
  maximumHoleSides: 128,
  requireClosed: true,
  strict: true,
  report: true
});
```

Repair is deterministic and preserves vertex and face attributes while rebuilding. Strict mode throws when the requested production constraints cannot be certified instead of silently returning damaged topology. Hole filling is intentionally bounded by `maximumHoleSides`; complex semantic openings should remain artist- or application-directed.

The modifier stack also accepts `productionRepair`, `triangulate`, `decimate`, and `weightedNormal`. Decimation rejects collapses that introduce non-manifold edges, bow-tie vertices, degenerate faces, or invalid topology. This favors predictable output over reaching the requested face target at any cost.

## Geometry Nodes workbench and extensions

`GeometryNodeExecutionPlan` compiles a graph before evaluation. Compilation produces deterministic execution order and diagnostics for cycles, stale plans, duplicate input links, incompatible socket types, unknown node types, and unreachable nodes.

```js
import {
  GeometryNodeGraph,
  GeometryNodeExecutionPlan,
  GeometryNodeEditorModel
} from "faoxomjs/modeling";

const graph = new GeometryNodeGraph();
graph.addNode("source", "input", { name: "geometry" });
graph.addNode("repair", "repairGeometry", { fillHoles: true });
graph.addNode("decimate", "decimateGeometry", { ratio: 0.5 });
graph.connect("source", "repair", "geometry");
graph.connect("repair", "decimate", "geometry");
graph.setOutput("decimate");

const plan = new GeometryNodeExecutionPlan(graph).assertValid();
const result = await plan.evaluate({ inputs: { geometry } });
const editor = new GeometryNodeEditorModel(graph);
```

`GeometryNodeEditorModel` provides serializable node positions and selection plus transactional add, remove, connect, disconnect, duplicate, undo, and redo operations. Invalid edits roll back rather than leaving a partially corrupted graph.

`ModelingExtensionHost` installs dependency-declared modeling extensions atomically. Extensions may contribute node evaluators and definitions, modifiers, import/export codecs, and validators. Failed installation rolls back all contributions; uninstallation is blocked while another installed extension depends on it.

```js
const host = new ModelingExtensionHost();
host.install({
  manifest: { id: "studio.mesh-tools", version: "1.0.0" },
  contributes: {
    nodes: [{ type: "studioNode", evaluate, definition }],
    modifiers: [{ type: "studioModifier", Modifier }],
    codecs: [{ format: "studio-mesh", encode, decode }]
  }
});
```

## Interactive modeling workflows

FaoxomJS exposes code-first workbench models that applications can connect to their own viewport, pointer, keyboard, and UI layers:

- `PrecisionModelingSession` — units, grid snapping, axis/plane constraints, constrained transforms, vertex snapping, measurements, selection, and undo/redo.
- `UVEditorSession` — selection, pins, seams, transforms, pixel-grid snapping, unwrapping, packing, overlap/density diagnostics, and undo/redo.
- `RetopologyWorkbench` — vertex/edge/face selection, topology operators, BVH source-surface projection, relaxation, automatic initial retopology, and undo/redo.
- `SculptWorkbench` — named brush presets, interpolated path strokes, symmetry, dynamic topology, voxel remeshing, and workbench undo/redo.
- `HairGroomWorkbench` — strand selection, combing, cutting, length/radius editing, mirroring, deletion, and card/tube output compatibility.

These classes deliberately contain no DOM or framework dependency. They retain deterministic modeling state while the host application chooses its viewport and interaction design.

## Modeling interchange

`ModelingInterchangeRegistry` provides extensible import/export codecs. The core registry includes OBJ, STL, PLY, and topology JSON, with explicit format hints or content detection.

```js
const interchange = new ModelingInterchangeRegistry();
const geometry = await interchange.import(source, { format: "obj" });
const stl = await interchange.export(geometry, "stl");
interchange.register("studio-format", { import: decode, export: encode });
```

Interchange operates on geometry rather than requiring a scene wrapper. Topology output can be requested with `{ topology: true }` and an optional weld tolerance.

## Performance and determinism

`AsyncModifierEvaluator` evaluates modifier stages cooperatively with progress events and `AbortSignal` cancellation. Topology and implicit operations are CPU authoring operations and should normally run when content changes, not once per rendered frame. Keep low preview subdivision/SDF resolution while editing and evaluate final levels for export or final rendering. Noise sampling and topology output are deterministic for identical inputs and seeds.
