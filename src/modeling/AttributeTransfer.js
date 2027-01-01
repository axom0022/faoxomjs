import { TriangleBVH } from "./SpatialGeometry.js";
import { AttributeDefinition, AttributeDomainMesh } from "./AttributeDomainMesh.js";
import { topologyTriangulateLoop } from "./TopologyMesh.js";

const distanceSquared = (a, b) => (a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2;
const midpoint = (a, b) => [ (a[0]+b[0])*.5, (a[1]+b[1])*.5, (a[2]+b[2])*.5 ];
const centroid = points => [0,1,2].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
const clone = value => value && typeof value === "object" ? structuredClone(value) : value;

class AttributeTransfer {
    constructor(source, options = {}) {
        if (!(source instanceof AttributeDomainMesh)) throw new TypeError("AttributeTransfer requires an AttributeDomainMesh source");
        this.source = source; this.maximumDistance = Number(options.maximumDistance ?? Infinity); this.geometry = source.toGeometry({ normals: false }); this.bvh = new TriangleBVH(this.geometry, options.bvh);
        this.triangleFaces = []; for (const face of source.mesh.faces) if (!face.deleted) { const loop = source.mesh.faceVertices(face.id), count = topologyTriangulateLoop(loop, source.mesh.vertices).length; for (let index = 0; index < count; index++) this.triangleFaces.push(face.id); }
        this.edgeSamples = source.mesh.edges.filter(edge => !edge.deleted).map(edge => ({ id: edge.id, point: midpoint(source.mesh.vertices[edge.vertices[0]].position, source.mesh.vertices[edge.vertices[1]].position) }));
        this.lastReport = null;
    }
    nearest(point) { const hit = this.bvh.nearest(point, this.maximumDistance); return hit && hit.distance <= this.maximumDistance ? hit : null; }
    sampledValue(definition, hit) {
        const attribute = this.geometry.attributes[definition.outputName]; if (!attribute || !hit) return undefined;
        if (definition.interpolation === "nearest" || definition.interpolation === "discrete" || definition.type !== "float") { let corner = 0; for (let index=1;index<3;index++) if (hit.barycentric[index] > hit.barycentric[corner]) corner = index; const id = hit.triangle.ids[corner], value = Array.from({ length: attribute.itemSize }, (_, component) => attribute.array[id * attribute.itemSize + component]); return attribute.itemSize === 1 ? value[0] : value; }
        const value = this.bvh.interpolate(hit, definition.outputName); return definition.itemSize === 1 ? value[0] : value;
    }
    transfer(target, options = {}) {
        if (!(target instanceof AttributeDomainMesh)) throw new TypeError("AttributeTransfer target must be an AttributeDomainMesh");
        const output = target.clone(), requested = options.attributes ? new Set(options.attributes) : null, domains = options.domains ? new Set(options.domains) : null, definitions = [...this.source.definitions.values()].filter(definition => (!requested || requested.has(definition.name) || requested.has(`${definition.domain}:${definition.name}`)) && (!domains || domains.has(definition.domain))), stats = { definitions: 0, samples: 0, rejected: 0, domains: {} };
        for (const sourceDefinition of definitions) {
            const definition = new AttributeDefinition(sourceDefinition.name, sourceDefinition), key = `${definition.domain}:${definition.name}`, existing = output.definitions.get(key);
            if (existing && JSON.stringify(existing) !== JSON.stringify(definition)) { if (options.schemaConflict !== "replace") throw new Error(`Attribute transfer schema conflict: ${key}`); output.definitions.delete(key); }
            if (!output.definitions.has(key)) output.define(definition.name, definition); stats.definitions++; stats.domains[definition.domain] = (stats.domains[definition.domain] || 0) + 1;
            if (definition.domain === "point" || definition.domain === "corner") {
                for (const element of output.elements(definition.domain)) { const id = element.id, point = definition.domain === "point" ? output.mesh.vertices[id].position : output.mesh.vertices[output.mesh.halfEdges[id].vertex].position, hit = this.nearest(point), value = this.sampledValue(definition, hit); if (value === undefined) { stats.rejected++; continue; } output.set(definition.domain, definition.name, id, value); stats.samples++; }
            } else if (definition.domain === "face") {
                for (const face of output.mesh.faces) if (!face.deleted) { const point = centroid(output.mesh.faceVertices(face.id).map(id => output.mesh.vertices[id].position)), hit = this.nearest(point); if (!hit) { stats.rejected++; continue; } const sourceFace = this.triangleFaces[Math.floor(hit.triangle.offset / 3)], value = this.source.get("face", definition.name, sourceFace); output.set("face", definition.name, face.id, value); stats.samples++; }
            } else if (definition.domain === "edge") {
                for (const edge of output.mesh.edges) if (!edge.deleted) { const point = midpoint(output.mesh.vertices[edge.vertices[0]].position, output.mesh.vertices[edge.vertices[1]].position); let nearest = null, best = this.maximumDistance ** 2; for (const sample of this.edgeSamples) { const distance = distanceSquared(point, sample.point); if (distance < best || distance === best && sample.id < nearest?.id) { best = distance; nearest = sample; } } if (!nearest) { stats.rejected++; continue; } output.set("edge", definition.name, edge.id, this.source.get("edge", definition.name, nearest.id)); stats.samples++; }
            } else if (definition.domain === "instance") {
                while (output.instances.length < this.source.instances.length) output.addInstance(); for (let id=0;id<output.instances.length;id++) { const sourceId = Math.min(id, this.source.instances.length - 1); if (sourceId < 0) { stats.rejected++; continue; } output.set("instance", definition.name, id, this.source.get("instance", definition.name, sourceId)); stats.samples++; }
            }
        }
        const validation = output.validate(); if (!validation.valid) throw new Error(`Attribute transfer produced invalid output: ${validation.errors.join("; ")}`); this.lastReport = { method: "nearest-surface-domain-transfer", source: this.source.report().topology, target: target.report().topology, ...stats, maximumDistance: this.maximumDistance, valid: true }; output.mesh.userData.attributeTransfer = clone(this.lastReport); return output;
    }
    report() { return this.lastReport ? clone(this.lastReport) : null; }
    static transfer(source, target, options = {}) { const transfer = new AttributeTransfer(source, options); const output = transfer.transfer(target, options); return options.report ? { output, report: transfer.report() } : output; }
}

export { AttributeTransfer };
