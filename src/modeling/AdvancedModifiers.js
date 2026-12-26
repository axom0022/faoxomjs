import { ModelingModifier, ModifierStack } from "./Modifiers.js";
import { TopologyMesh } from "./TopologyMesh.js";
import { ProceduralDisplacement } from "./ProceduralSurface.js";
import { AdvancedCSG } from "./AdvancedCSG.js";

class DisplaceModifier extends ModelingModifier {
    constructor(options = {}) { super("proceduralDisplace", options); this.displacement = new ProceduralDisplacement(options); }
    evaluate(input) { const geometry = input instanceof TopologyMesh ? input.toGeometry() : input; return TopologyMesh.fromGeometry(this.displacement.apply(geometry), { weldTolerance: this.options.weldTolerance ?? 1e-7 }); }
}
class BooleanModifier extends ModelingModifier {
    constructor(options = {}) { super("boolean", options); this.operation = options.operation || "union"; this.operand = options.operand; }
    evaluate(input) { if (!this.operand) throw new TypeError("BooleanModifier requires an operand"); const geometry = input instanceof TopologyMesh ? input.toGeometry() : input, operand = this.operand instanceof TopologyMesh ? this.operand.toGeometry() : this.operand; return TopologyMesh.fromGeometry(AdvancedCSG.boolean(geometry, operand, this.operation, this.options), { weldTolerance: this.options.weldTolerance ?? 1e-6 }); }
    toJSON() { const result = super.toJSON(); delete result.options.operand; result.externalOperand = true; return result; }
}
class SmoothModifier extends ModelingModifier {
    constructor(options = {}) { super("laplacianSmooth", options); this.iterations = Math.max(1, Math.floor(options.iterations || 1)); this.factor = options.factor ?? .5; }
    evaluate(input) { const mesh = input instanceof TopologyMesh ? input.clone() : TopologyMesh.fromGeometry(input); for (let iteration = 0; iteration < this.iterations; iteration++) { const positions = mesh.vertices.map(vertex => { const neighbors = mesh.adjacentVertices(vertex.id); if (!neighbors.length || (this.options.preserveBoundary !== false && mesh.vertexEdges(vertex.id).some(id => mesh.edges[id].boundary))) return vertex.position.slice(); const average = neighbors.reduce((sum, id) => sum.map((x, axis) => x + mesh.vertices[id].position[axis]), [ 0, 0, 0 ]).map(x => x / neighbors.length); return vertex.position.map((x, axis) => x + (average[axis] - x) * this.factor); }); mesh.vertices.forEach((vertex, id) => { vertex.position = positions[id]; }); } mesh.revision++; return mesh; }
}
class WeldModifier extends ModelingModifier { constructor(options = {}) { super("topologyWeld", options); } evaluate(input) { return (input instanceof TopologyMesh ? input : TopologyMesh.fromGeometry(input)).weld(this.options.tolerance ?? 1e-6); } }

ModifierStack.register("proceduralDisplace", DisplaceModifier);
ModifierStack.register("displace", DisplaceModifier);
ModifierStack.register("boolean", BooleanModifier);
ModifierStack.register("laplacianSmooth", SmoothModifier);
ModifierStack.register("smooth", SmoothModifier);
ModifierStack.register("topologyWeld", WeldModifier);
ModifierStack.register("weld", WeldModifier);

export { DisplaceModifier, BooleanModifier, SmoothModifier, WeldModifier };
