import assert from "node:assert/strict";
import {
  BoxGeometry, GeometryNodeDefinitionRegistry, GeometryNodeEditorModel, GeometryNodeExecutionPlan, GeometryNodeGraph,
  ModelingExtensionHost, ModelingModifier, ModifierStack, ProductionMeshAnalyzer
} from "../src/index.js";

const graph = new GeometryNodeGraph;
graph.addNode("left", "value", { value: 2 }).addNode("right", "value", { value: 3 }).addNode("sum", "math", { operation: "add" }).addNode("unused", "value", { value: 99 });
graph.connect("left", "sum", "a").connect("right", "sum", "b").setOutput("sum");
const plan = new GeometryNodeExecutionPlan(graph), report = plan.report();
assert.equal(report.valid, true); assert.deepEqual(report.order, [ "left", "right", "sum" ]); assert.deepEqual(report.warnings, [ { code: "unreachable", node: "unused" } ]); assert.equal(await plan.evaluate(), 5);
graph.setParameter("left", "value", 4); await assert.rejects(() => plan.evaluate(), /stale/);

const invalid = GeometryNodeGraph.fromJSON(graph.toJSON()); invalid.connect("sum", "left", "value").setOutput("sum");
const invalidPlan = new GeometryNodeExecutionPlan(invalid); assert.equal(invalidPlan.valid, false); assert.ok(invalidPlan.errors.some(error => error.code === "cycle"));
const duplicateInput = GeometryNodeGraph.fromJSON(graph.toJSON()); duplicateInput.connect("unused", "sum", "a"); assert.ok(new GeometryNodeExecutionPlan(duplicateInput).errors.some(error => error.code === "duplicate-input"));

const editor = new GeometryNodeEditorModel(new GeometryNodeGraph);
editor.addNode("a", "value", { value: 4 }, [ 10, 20 ]).addNode("b", "value", { value: 5 }, [ 30, 20 ]).addNode("sum", "math", { operation: "add" }, [ 20, 60 ]).connect("a", "sum", "a").connect("b", "sum", "b"); editor.graph.setOutput("sum");
assert.equal(await editor.graph.evaluate(), 9); editor.select([ "a", "b", "sum" ]).duplicate(); assert.equal(editor.selection.size, 3); const count = editor.graph.nodes.size; assert.equal(editor.undo(), true); assert.ok(editor.graph.nodes.size < count); assert.equal(editor.redo(), true); assert.equal(editor.graph.nodes.size, count);
const restored = GeometryNodeEditorModel.fromJSON(editor.toJSON()); assert.equal(restored.graph.nodes.size, editor.graph.nodes.size); assert.deepEqual(restored.positions.get("a"), [ 10, 20 ]);
assert.throws(() => editor.connect("sum", "a", "value"), /compilation failed/); assert.equal(new GeometryNodeExecutionPlan(editor.graph).valid, true);

const definitions = new GeometryNodeDefinitionRegistry, search = definitions.search({ text: "repair" }); assert.ok(search.some(definition => definition.type === "repairGeometry")); assert.ok(definitions.search({ category: "Mesh" }).length >= 6);
class OffsetModifier extends ModelingModifier { constructor(options = {}) { super("fixtureOffset", options); } evaluate(input) { const geometry = input.clone(); geometry.translate(Number(this.options.x || 0), 0, 0); return geometry; } }
const host = new ModelingExtensionHost({ definitions });
const extension = {
  manifest: { id: "fixture.tools", version: "1.0.0" },
  contributes: {
    nodes: [ { type: "fixtureDouble", evaluate: (inputs, parameters) => Number(inputs.value ?? parameters.value) * 2, definition: { label: "Fixture Double", category: "Fixture", inputs: { value: "float" }, outputs: { value: "float" } } } ],
    modifiers: [ { type: "fixtureOffset", Modifier: OffsetModifier } ],
    codecs: [ { format: "fixture-json", encode: value => JSON.stringify(value), decode: source => JSON.parse(source) } ],
    validators: [ { name: "hasValue", validate: value => ({ passed: value?.value !== undefined }) } ]
  }
};
host.install(extension); assert.ok(ModifierStack.registeredTypes().includes("fixtureOffset")); assert.equal(GeometryNodeGraph.registry.evaluate("fixtureDouble", {}, { value: 6 }), 12); assert.equal(await host.export("fixture-json", { value: 7 }), '{"value":7}'); assert.deepEqual(await host.import("fixture-json", '{"value":8}'), { value: 8 }); assert.equal(host.validate({ value: 1 })[0].result.passed, true);
assert.throws(() => host.install({ manifest: { id: "dependent", requires: [ "missing" ] } }), /Missing/); assert.equal(host.uninstall("fixture.tools"), true); assert.equal(ModifierStack.resolve("fixtureOffset"), null); assert.equal(GeometryNodeGraph.registry.types.has("fixtureDouble"), false);

const geometryGraph = new GeometryNodeGraph; geometryGraph.addNode("source", "value", { value: new BoxGeometry(1, 1, 1) }).addNode("triangulate", "triangulateGeometry").addNode("decimate", "decimateGeometry", { ratio: .75 }); geometryGraph.connect("source", "triangulate", "geometry").connect("triangulate", "decimate", "geometry").setOutput("decimate");
const result = await new GeometryNodeExecutionPlan(geometryGraph).evaluate(); assert.equal(ProductionMeshAnalyzer.analyze(result).validation.valid, true);

console.log(JSON.stringify({
  format: "faoxom-geometry-node-workbench-validation-1", compiledDAG: true, stalePlanRejection: true, cycleDiagnostics: true,
  socketConflictDiagnostics: true, unreachableDiagnostics: true, editorTransactions: true, undoRedo: true, duplication: true,
  searchableDefinitions: definitions.definitions.size, extensionLifecycle: true, dependencyChecks: true, nodeExtensions: true,
  modifierExtensions: true, codecExtensions: true, validatorExtensions: true, productionMeshNodes: true
}, null, 2));
