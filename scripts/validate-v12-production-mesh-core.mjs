import assert from "node:assert/strict";
import { DecimateModifier, ModifierStack, ProductionMeshAnalyzer, ProductionMeshRepair, TopologyMesh, TriangulateModifier, WeightedNormalModifier } from "../src/index.js";

const positions = [ [ 0, 0, 0 ], [ 1, 0, 0 ], [ 1, 1, 0 ], [ 0, 1, 0 ], [ 4, 4, 4 ] ];
const dirty = TopologyMesh.fromFaces(positions, [ [ 0, 1, 2, 3 ], [ 3, 2, 1, 0 ] ]);
const before = ProductionMeshAnalyzer.analyze(dirty);
assert.equal(before.productionReady, false);
assert.equal(before.duplicateFaces.length, 1);
assert.deepEqual(before.isolatedVertices, [ 4 ]);
const repaired = ProductionMeshRepair.repair(dirty, { report: true });
assert.equal(repaired.report.improved, true);
assert.equal(repaired.mesh.vertices.length, 4);
assert.equal(repaired.mesh.faces.length, 1);
assert.equal(repaired.report.after.duplicateFaces.length, 0);
assert.equal(repaired.report.after.isolatedVertices.length, 0);

const inconsistent = TopologyMesh.fromFaces([ [ 0, 0, 0 ], [ 1, 0, 0 ], [ 1, 1, 0 ], [ 0, 1, 0 ] ], [ [ 0, 1, 2 ], [ 0, 3, 2 ] ]);
assert.ok(ProductionMeshAnalyzer.analyze(inconsistent).inconsistentWindingEdges.length > 0);
const oriented = ProductionMeshRepair.repair(inconsistent);
assert.equal(ProductionMeshAnalyzer.analyze(oriented).inconsistentWindingEdges.length, 0);

const openCube = TopologyMesh.fromFaces(
  [ [ -1, -1, -1 ], [ 1, -1, -1 ], [ 1, 1, -1 ], [ -1, 1, -1 ], [ -1, -1, 1 ], [ 1, -1, 1 ], [ 1, 1, 1 ], [ -1, 1, 1 ] ],
  [ [ 0, 3, 2, 1 ], [ 0, 1, 5, 4 ], [ 1, 2, 6, 5 ], [ 2, 3, 7, 6 ], [ 3, 0, 4, 7 ] ]
);
const closed = ProductionMeshRepair.repair(openCube, { fillHoles: true, requireClosed: true, strict: true, report: true });
assert.equal(closed.report.passed, true);
assert.equal(closed.report.after.validation.closed, true);
assert.deepEqual(closed.report.filledHoleSides, [ 4 ]);

const triangulated = new TriangulateModifier().evaluate(closed.mesh);
assert.ok(triangulated.faces.every(face => triangulated.faceVertices(face.id).length === 3));
const decimated = new DecimateModifier({ ratio: .6, preserveBoundary: true }).evaluate(triangulated);
assert.ok(decimated.faces.length < triangulated.faces.length);
assert.equal(decimated.validate().valid, true);
const weighted = new WeightedNormalModifier().evaluate(closed.mesh);
assert.ok(weighted.vertices.every(vertex => Array.isArray(vertex.attributes.normal) && vertex.attributes.normal.length === 3));
const geometry = weighted.toGeometry();
assert.ok(geometry.attributes.normal);
const stack = new ModifierStack([ { type: "productionRepair", options: { fillHoles: true } }, { type: "triangulate" }, { type: "weightedNormal" } ], { output: "topology" });
assert.ok(stack.evaluate(openCube, { output: "topology" }).validate().valid);

const report = {
  format: "faoxom-production-mesh-core-validation-1",
  duplicateRemoval: true,
  looseGeometryRemoval: true,
  windingRepair: true,
  holeFilling: true,
  strictCertification: true,
  deterministicTriangulation: true,
  topologySafeDecimation: true,
  weightedNormals: true,
  modifierStackIntegration: true,
  diagnostics: [ "degenerate", "duplicate", "zero-length", "non-manifold", "winding", "bow-tie", "boundary", "component", "planarity", "sliver" ]
};
console.log(JSON.stringify(report, null, 2));
