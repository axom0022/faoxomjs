import { GeometryNodeGraph, GeometryNodeRegistry, GeometryField } from "./GeometryNodes.js";
import { ModifierStack } from "./Modifiers.js";
import { ProductionMeshRepair, TriangulateModifier, DecimateModifier } from "./ProductionMeshCore.js";
import { TopologyMesh } from "./TopologyMesh.js";

const cloneData = value => typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value));
const typeCompatible = (source, target) => !source || !target || source === "any" || target === "any" || source === target || source === "integer" && target === "float";

class GeometryNodeDefinitionRegistry {
    constructor(options = {}) { this.definitions = new Map; this.categories = new Map; this.revision = 0; if (options.installCore !== false) this.installCore(); }
    register(definition) {
        if (!definition || !definition.type) throw new TypeError("Geometry node definition requires a type");
        const type = String(definition.type); if (this.definitions.has(type) && !definition.replace) throw new Error(`Geometry node definition already exists: ${type}`);
        const normalize = sockets => Object.fromEntries(Object.entries(sockets || {}).map(([ name, descriptor ]) => [ name, typeof descriptor === "string" ? { type: descriptor } : { type: "any", ...descriptor } ]));
        const record = { type, label: String(definition.label || type), category: String(definition.category || "Utility"), description: String(definition.description || ""), inputs: normalize(definition.inputs), outputs: normalize(definition.outputs || { value: "any" }), parameters: cloneData(definition.parameters || {}), tags: Array.from(new Set(definition.tags || [])).map(String).sort(), version: Number(definition.version || 1), extension: definition.extension || null };
        this.definitions.set(type, record); if (!this.categories.has(record.category)) this.categories.set(record.category, new Set); this.categories.get(record.category).add(type); this.revision++; return this;
    }
    unregister(type) { type = String(type); const record = this.definitions.get(type); if (!record) return false; this.definitions.delete(type); this.categories.get(record.category)?.delete(type); this.revision++; return true; }
    get(type) { return this.definitions.get(String(type)) || null; }
    search(query = {}) { const text = String(query.text || "").toLowerCase(), category = query.category && String(query.category), tags = new Set(query.tags || []); return Array.from(this.definitions.values()).filter(item => (!category || item.category === category) && (!text || `${item.type} ${item.label} ${item.description} ${item.tags.join(" ")}`.toLowerCase().includes(text)) && Array.from(tags).every(tag => item.tags.includes(tag))).sort((a, b) => a.category.localeCompare(b.category) || a.label.localeCompare(b.label)); }
    installCore() {
        const definitions = [
            { type: "value", category: "Input", outputs: { value: "any" } }, { type: "input", category: "Input", outputs: { value: "any" } }, { type: "output", category: "Output", inputs: { geometry: "any", value: "any" }, outputs: { value: "any" } },
            { type: "merge", label: "Join Geometry", category: "Geometry", inputs: { geometries: "geometry" }, outputs: { geometry: "geometry" } }, { type: "transform", category: "Geometry", inputs: { geometry: "geometry" }, outputs: { geometry: "geometry" } },
            { type: "subdivide", category: "Mesh", inputs: { geometry: "geometry" }, outputs: { geometry: "geometry" } }, { type: "bevel", category: "Mesh", inputs: { geometry: "geometry" }, outputs: { geometry: "geometry" } }, { type: "solidify", category: "Mesh", inputs: { geometry: "geometry" }, outputs: { geometry: "geometry" } },
            { type: "repairGeometry", category: "Mesh", inputs: { geometry: "geometry" }, outputs: { geometry: "geometry" }, tags: [ "repair", "manifold" ] }, { type: "triangulateGeometry", category: "Mesh", inputs: { geometry: "geometry" }, outputs: { geometry: "geometry" } }, { type: "decimateGeometry", category: "Mesh", inputs: { geometry: "geometry" }, outputs: { geometry: "geometry" } },
            { type: "math", category: "Utilities", inputs: { a: "float", b: "float" }, outputs: { value: "float" } }, { type: "vectorMath", category: "Utilities", inputs: { a: "vector3", b: "vector3" }, outputs: { value: "vector3" } }, { type: "compare", category: "Utilities", inputs: { a: "any", b: "any" }, outputs: { value: "boolean" } }, { type: "switch", category: "Utilities", inputs: { condition: "boolean", false: "any", true: "any" }, outputs: { value: "any" } }, { type: "mapRange", category: "Utilities", inputs: { value: "float" }, outputs: { value: "float" } },
            { type: "namedAttribute", category: "Attributes", outputs: { field: "field" } }, { type: "captureAttribute", category: "Attributes", inputs: { geometry: "geometry", field: "field" }, outputs: { geometry: "geometry" } }, { type: "setPosition", category: "Geometry", inputs: { geometry: "geometry", position: "field", offset: "field" }, outputs: { geometry: "geometry" } },
            { type: "instanceOnPoints", category: "Instances", inputs: { instance: "geometry", points: "geometry", selection: "field", scale: "field" }, outputs: { instances: "instances" } }, { type: "realizeInstances", category: "Instances", inputs: { instances: "instances" }, outputs: { geometry: "geometry" } },
            { type: "repeatZone", category: "Simulation", inputs: { value: "any" }, outputs: { value: "any" } }, { type: "simulationZone", category: "Simulation", inputs: { initial: "any" }, outputs: { value: "any" } }, { type: "group", category: "Group", inputs: {}, outputs: { value: "any" } }
        ]; definitions.forEach(definition => this.register(definition)); return this;
    }
}

class GeometryNodeExecutionPlan {
    constructor(graph, definitions = GeometryNodeExecutionPlan.definitions) { if (!(graph instanceof GeometryNodeGraph)) throw new TypeError("Execution plan requires GeometryNodeGraph"); this.graph = graph; this.definitions = definitions; this.revision = graph.revision; this.order = []; this.reachable = new Set; this.errors = []; this.warnings = []; this.compile(); }
    compile() {
        const graph = this.graph, incoming = new Map(Array.from(graph.nodes.keys(), id => [ id, [] ])), outgoing = new Map(Array.from(graph.nodes.keys(), id => [ id, [] ])), socketLinks = new Set;
        for (const link of graph.links) {
            if (!graph.nodes.has(link.from) || !graph.nodes.has(link.to)) { this.errors.push({ code: "unknown-node", link }); continue; }
            const key = `${link.to}:${link.input}`; if (socketLinks.has(key)) this.errors.push({ code: "duplicate-input", node: link.to, input: link.input }); socketLinks.add(key); incoming.get(link.to).push(link); outgoing.get(link.from).push(link);
            const sourceDefinition = this.definitions.get(graph.nodes.get(link.from).type), targetDefinition = this.definitions.get(graph.nodes.get(link.to).type), sourceType = sourceDefinition?.outputs[link.output || "value"]?.type || sourceDefinition?.outputs.geometry?.type, targetType = targetDefinition?.inputs[link.input]?.type;
            if (!typeCompatible(sourceType, targetType)) this.errors.push({ code: "socket-type", from: link.from, to: link.to, output: link.output, input: link.input, sourceType, targetType });
        }
        for (const node of graph.nodes.values()) if (!graph.registry.types.has(node.type)) this.errors.push({ code: "unknown-type", node: node.id, type: node.type });
        if (!graph.output || !graph.nodes.has(graph.output)) this.errors.push({ code: "missing-output" });
        const visitReachable = id => { if (this.reachable.has(id)) return; this.reachable.add(id); for (const link of incoming.get(id) || []) visitReachable(link.from); }; if (graph.output) visitReachable(graph.output);
        for (const id of graph.nodes.keys()) if (!this.reachable.has(id)) this.warnings.push({ code: "unreachable", node: id });
        const state = new Map, visit = id => { const status = state.get(id) || 0; if (status === 1) { this.errors.push({ code: "cycle", node: id }); return; } if (status === 2) return; state.set(id, 1); for (const link of incoming.get(id) || []) visit(link.from); state.set(id, 2); this.order.push(id); }; if (graph.output) visit(graph.output);
        return this;
    }
    get valid() { return this.errors.length === 0; }
    assertValid() { if (!this.valid) throw new Error(`Geometry node compilation failed: ${JSON.stringify(this.errors)}`); return this; }
    async evaluate(context = {}) { if (this.graph.revision !== this.revision) throw new Error("Geometry node execution plan is stale"); this.assertValid(); return this.graph.evaluate(context); }
    report() { return { valid: this.valid, revision: this.revision, nodes: this.graph.nodes.size, links: this.graph.links.length, reachable: this.reachable.size, order: this.order.slice(), errors: cloneData(this.errors), warnings: cloneData(this.warnings) }; }
}
GeometryNodeExecutionPlan.definitions = new GeometryNodeDefinitionRegistry;

class GeometryNodeEditorModel {
    constructor(graph = new GeometryNodeGraph, options = {}) { this.graph = graph; this.definitions = options.definitions || GeometryNodeExecutionPlan.definitions; this.positions = new Map; this.selection = new Set; this.history = []; this.future = []; this.maximumHistory = Math.max(1, Number(options.maximumHistory || 64) | 0); }
    snapshot(label) { this.history.push({ label, graph: this.graph.toJSON(), positions: Array.from(this.positions), selection: Array.from(this.selection) }); if (this.history.length > this.maximumHistory) this.history.shift(); this.future.length = 0; return this; }
    restore(state) { this.graph = GeometryNodeGraph.fromJSON(state.graph, { registry: this.graph.registry }); this.positions = new Map(state.positions); this.selection = new Set(state.selection); return this; }
    transaction(label, operation) { const state = { label, graph: this.graph.toJSON(), positions: Array.from(this.positions), selection: Array.from(this.selection) }; this.snapshot(label); try { operation(this); new GeometryNodeExecutionPlan(this.graph, this.definitions).assertValid(); return this; } catch (error) { this.history.pop(); this.restore(state); throw error; } }
    addNode(id, type, parameters = {}, position = [ 0, 0 ]) { return this.transaction("addNode", editor => { if (!editor.graph.registry.types.has(String(type))) throw new Error(`Unknown geometry node type ${type}`); editor.graph.addNode(id, type, parameters); editor.positions.set(String(id), [ Number(position[0]) || 0, Number(position[1]) || 0 ]); }); }
    removeNode(id) { id = String(id); return this.transaction("removeNode", editor => { if (!editor.graph.nodes.has(id)) throw new Error(`Unknown geometry node ${id}`); editor.graph.nodes.delete(id); editor.graph.links = editor.graph.links.filter(link => link.from !== id && link.to !== id); editor.positions.delete(id); editor.selection.delete(id); if (editor.graph.output === id) editor.graph.output = editor.graph.nodes.keys().next().value || null; editor.graph.revision++; editor.graph.cache.clear(); }); }
    connect(from, to, input = "geometry", output = null) { return this.transaction("connect", editor => editor.graph.connect(from, to, input, output)); }
    disconnect(to, input) { return this.transaction("disconnect", editor => { const length = editor.graph.links.length; editor.graph.links = editor.graph.links.filter(link => !(link.to === String(to) && link.input === String(input))); if (editor.graph.links.length === length) throw new Error("Geometry node link not found"); editor.graph.revision++; editor.graph.cache.clear(); }); }
    setPosition(id, position) { if (!this.graph.nodes.has(String(id))) throw new Error(`Unknown geometry node ${id}`); this.positions.set(String(id), [ Number(position[0]) || 0, Number(position[1]) || 0 ]); return this; }
    select(ids, options = {}) { if (!options.extend) this.selection.clear(); for (const id of ids) if (this.graph.nodes.has(String(id))) this.selection.add(String(id)); return this; }
    duplicate(ids = this.selection, options = {}) { const selected = Array.from(ids, String), suffix = String(options.suffix || "_copy"), offset = options.offset || [ 32, 32 ]; return this.transaction("duplicate", editor => { const remap = new Map; for (const id of selected) { const node = editor.graph.nodes.get(id); if (!node) continue; let next = id + suffix, counter = 2; while (editor.graph.nodes.has(next)) next = id + suffix + counter++; remap.set(id, next); editor.graph.addNode(next, node.type, cloneData(node.parameters)); const position = editor.positions.get(id) || [ 0, 0 ]; editor.positions.set(next, [ position[0] + offset[0], position[1] + offset[1] ]); } for (const link of editor.graph.links.slice()) if (remap.has(link.from) && remap.has(link.to)) editor.graph.connect(remap.get(link.from), remap.get(link.to), link.input, link.output); editor.selection = new Set(remap.values()); }); }
    undo() { const state = this.history.pop(); if (!state) return false; this.future.push({ label: state.label, graph: this.graph.toJSON(), positions: Array.from(this.positions), selection: Array.from(this.selection) }); this.restore(state); return true; }
    redo() { const state = this.future.pop(); if (!state) return false; this.history.push({ label: state.label, graph: this.graph.toJSON(), positions: Array.from(this.positions), selection: Array.from(this.selection) }); this.restore(state); return true; }
    toJSON() { return { format: "faoxom-geometry-node-workbench-1", graph: this.graph.toJSON(), positions: Array.from(this.positions), selection: Array.from(this.selection) }; }
    static fromJSON(data, options = {}) { if (!data || data.format !== "faoxom-geometry-node-workbench-1") throw new Error("Unsupported geometry node workbench"); const editor = new GeometryNodeEditorModel(GeometryNodeGraph.fromJSON(data.graph, options), options); editor.positions = new Map(data.positions || []); editor.selection = new Set(data.selection || []); return editor; }
}

class ModelingExtensionHost {
    constructor(options = {}) { this.nodeRegistry = options.nodeRegistry || GeometryNodeGraph.registry; this.definitions = options.definitions || GeometryNodeExecutionPlan.definitions; this.extensions = new Map; this.codecs = new Map; this.validators = new Map; this.revision = 0; }
    install(extension) {
        const manifest = extension?.manifest || extension; if (!manifest?.id) throw new TypeError("Modeling extension requires a manifest id"); const id = String(manifest.id); if (this.extensions.has(id)) throw new Error(`Modeling extension already installed: ${id}`);
        for (const dependency of manifest.requires || []) if (!this.extensions.has(String(dependency))) throw new Error(`Missing modeling extension dependency: ${dependency}`);
        const rollback = [], contribution = extension.contributes || manifest.contributes || {};
        try {
            for (const node of contribution.nodes || []) { if (!node.type || typeof node.evaluate !== "function") throw new TypeError("Extension node requires type and evaluate"); const previous = this.nodeRegistry.types.get(String(node.type)); this.nodeRegistry.register(node.type, node.evaluate); rollback.push(() => previous ? this.nodeRegistry.register(node.type, previous) : this.nodeRegistry.types.delete(String(node.type))); if (node.definition) { this.definitions.register({ ...node.definition, type: node.type, extension: id, replace: !!node.definition.replace }); rollback.push(() => this.definitions.unregister(node.type)); } }
            for (const modifier of contribution.modifiers || []) { if (!modifier.type || typeof modifier.Modifier !== "function") throw new TypeError("Extension modifier requires type and Modifier"); const previous = ModifierStack.resolve(modifier.type); ModifierStack.register(modifier.type, modifier.Modifier); rollback.push(() => previous ? ModifierStack.register(modifier.type, previous) : ModifierStack.unregister(modifier.type)); }
            for (const codec of contribution.codecs || []) { if (!codec.format || typeof codec.decode !== "function" || typeof codec.encode !== "function") throw new TypeError("Extension codec requires format, decode, and encode"); if (this.codecs.has(codec.format)) throw new Error(`Modeling codec already registered: ${codec.format}`); this.codecs.set(codec.format, codec); rollback.push(() => this.codecs.delete(codec.format)); }
            for (const validator of contribution.validators || []) { if (!validator.name || typeof validator.validate !== "function") throw new TypeError("Extension validator requires name and validate"); if (this.validators.has(validator.name)) throw new Error(`Modeling validator already registered: ${validator.name}`); this.validators.set(validator.name, validator.validate); rollback.push(() => this.validators.delete(validator.name)); }
            const record = { id, version: String(manifest.version || "0.0.0"), requires: Array.from(manifest.requires || [], String), extension, rollback }; this.extensions.set(id, record); extension.activate?.(this); this.revision++; return record;
        } catch (error) { for (const action of rollback.reverse()) action(); throw error; }
    }
    uninstall(id) { id = String(id); const dependents = Array.from(this.extensions.values()).filter(record => record.requires.includes(id)); if (dependents.length) throw new Error(`Cannot uninstall ${id}; required by ${dependents.map(item => item.id).join(", ")}`); const record = this.extensions.get(id); if (!record) return false; record.extension.deactivate?.(this); for (const action of record.rollback.reverse()) action(); this.extensions.delete(id); this.revision++; return true; }
    async import(format, source, options = {}) { const codec = this.codecs.get(String(format)); if (!codec) throw new Error(`Unknown modeling format ${format}`); return codec.decode(source, options); }
    async export(format, value, options = {}) { const codec = this.codecs.get(String(format)); if (!codec) throw new Error(`Unknown modeling format ${format}`); return codec.encode(value, options); }
    validate(value, options = {}) { const reports = []; for (const [ name, validator ] of this.validators) reports.push({ name, result: validator(value, options) }); return reports; }
    report() { return { revision: this.revision, extensions: Array.from(this.extensions.values()).map(({ id, version, requires }) => ({ id, version, requires })), nodes: this.nodeRegistry.types.size, definitions: this.definitions.definitions.size, codecs: Array.from(this.codecs.keys()).sort(), validators: Array.from(this.validators.keys()).sort() }; }
}

function installProductionGeometryNodes(registry = GeometryNodeGraph.registry) {
    registry.register("vectorMath", (inputs, parameters) => { const a = Array.from(inputs.a ?? parameters.a ?? [ 0, 0, 0 ]), b = Array.from(inputs.b ?? parameters.b ?? [ 0, 0, 0 ]), operation = parameters.operation || "add", size = Math.max(a.length, b.length, 3), value = Array.from({ length: size }, (_, index) => { const left = Number(a[index] ?? a[a.length - 1] ?? 0), right = Number(b[index] ?? b[b.length - 1] ?? 0); if (operation === "add") return left + right; if (operation === "subtract") return left - right; if (operation === "multiply") return left * right; if (operation === "divide") return right === 0 ? 0 : left / right; if (operation === "minimum") return Math.min(left, right); if (operation === "maximum") return Math.max(left, right); throw new Error(`Unknown vector math operation ${operation}`); }); if (operation === "dot") return value.reduce((sum, item, index) => sum + item * Number(b[index] ?? 0), 0); if (operation === "length") return Math.hypot(...a); if (operation === "normalize") { const length = Math.hypot(...a) || 1; return a.map(item => item / length); } return value; });
    registry.register("compare", (inputs, parameters) => { const a = inputs.a ?? parameters.a, b = inputs.b ?? parameters.b, epsilon = Number(parameters.epsilon ?? 1e-6); switch (parameters.operation || "equal") { case "equal": return typeof a === "number" && typeof b === "number" ? Math.abs(a - b) <= epsilon : a === b; case "notEqual": return a !== b; case "less": return a < b; case "lessEqual": return a <= b; case "greater": return a > b; case "greaterEqual": return a >= b; default: throw new Error(`Unknown comparison operation ${parameters.operation}`); } });
    registry.register("switch", (inputs, parameters) => (inputs.condition ?? parameters.condition) ? (inputs.true ?? parameters.true) : (inputs.false ?? parameters.false));
    registry.register("mapRange", (inputs, parameters) => { const value = Number(inputs.value ?? parameters.value ?? 0), fromMin = Number(parameters.fromMin ?? 0), fromMax = Number(parameters.fromMax ?? 1), toMin = Number(parameters.toMin ?? 0), toMax = Number(parameters.toMax ?? 1), factor = fromMax === fromMin ? 0 : (value - fromMin) / (fromMax - fromMin), mapped = toMin + factor * (toMax - toMin); return parameters.clamp === false ? mapped : Math.min(Math.max(mapped, Math.min(toMin, toMax)), Math.max(toMin, toMax)); });
    registry.register("repairGeometry", (inputs, parameters) => ProductionMeshRepair.repair(inputs.geometry, parameters).toGeometry());
    registry.register("triangulateGeometry", (inputs, parameters) => new TriangulateModifier(parameters).evaluate(inputs.geometry).toGeometry());
    registry.register("decimateGeometry", (inputs, parameters) => new DecimateModifier(parameters).evaluate(inputs.geometry).toGeometry());
    return registry;
}
installProductionGeometryNodes();

export { GeometryNodeDefinitionRegistry, GeometryNodeEditorModel, GeometryNodeExecutionPlan, ModelingExtensionHost, installProductionGeometryNodes };
