import { TopologyMesh, edgeKey } from "./TopologyMesh.js";

const add = (a, b) => a.map((x, i) => x + b[i]);
const sub = (a, b) => a.map((x, i) => x - b[i]);
const mul = (a, s) => a.map(x => x * s);
const cross = (a, b) => [ a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0] ];
const normalize = a => { const d = Math.hypot(...a) || 1; return mul(a, 1 / d); };
const numericArray = value => Array.isArray(value) || ArrayBuffer.isView(value);

function interpolateAttributes(values, weights) {
    const result = {}, names = new Set(); values.forEach(value => Object.keys(value || {}).forEach(name => names.add(name)));
    for (const name of names) {
        const samples = values.map(value => value?.[name]); const example = samples.find(value => value !== undefined);
        if (numericArray(example)) { const output = new Array(example.length).fill(0); samples.forEach((value, index) => { if (!numericArray(value)) return; for (let component = 0; component < output.length; component++) output[component] += (+value[component] || 0) * weights[index]; }); result[name] = output; }
        else if (typeof example === "number") result[name] = samples.reduce((sum, value, index) => sum + (+value || 0) * weights[index], 0);
        else result[name] = example;
    }
    return result;
}
function faceNormal(mesh, faceId) { const loop = mesh.faceVertices(faceId), origin = mesh.vertices[loop[0]].position; let normal = [ 0, 0, 0 ]; for (let i = 1; i + 1 < loop.length; i++) normal = add(normal, cross(sub(mesh.vertices[loop[i]].position, origin), sub(mesh.vertices[loop[i + 1]].position, origin))); return normalize(normal); }
function centroid(mesh, ids) { return mul(ids.reduce((sum, id) => add(sum, mesh.vertices[id].position), [ 0, 0, 0 ]), 1 / ids.length); }
function description(mesh, omittedFaces = new Set()) { return { vertices: mesh.vertices.filter(v => !v.deleted).map(v => ({ position: v.position.slice(), attributes: structuredCloneSafe(v.attributes) })), faces: mesh.faces.filter(f => !f.deleted && !omittedFaces.has(f.id)).map(f => ({ indices: mesh.faceVertices(f.id), materialIndex: f.materialIndex, attributes: structuredCloneSafe(f.attributes) })) }; }
function structuredCloneSafe(value) { if (typeof structuredClone === "function") return structuredClone(value); return JSON.parse(JSON.stringify(value || {})); }
function fromDescription(data, userData = {}) { const output = new TopologyMesh({ userData }); data.vertices.forEach(v => output.addVertex(v.position, v.attributes)); data.faces.forEach(f => { if (new Set(f.indices).size >= 3) output.addFace(f.indices, f); }); return output; }

class TopologyEditor {
    constructor(mesh, options = {}) { if (!(mesh instanceof TopologyMesh)) throw new TypeError("TopologyEditor requires a TopologyMesh"); this.mesh = mesh.clone(); this.history = []; this.future = []; this.maximumHistory = options.maximumHistory || 64; }
    snapshot(label) { this.history.push({ label, mesh: this.mesh.clone() }); if (this.history.length > this.maximumHistory) this.history.shift(); this.future.length = 0; return this; }
    commit(mesh, label) { const report = mesh.validate({ allowNonManifold: false }); if (!report.valid) throw new Error(`Topology edit ${label} failed: ${report.errors.join("; ")}`); this.mesh = mesh; return this; }
    transaction(label, operation) { this.snapshot(label); try { const result = operation(this.mesh.clone()) || this.mesh; return this.commit(result, label); } catch (error) { this.mesh = this.history.pop().mesh; throw error; } }
    undo() { const entry = this.history.pop(); if (!entry) return false; this.future.push({ label: entry.label, mesh: this.mesh.clone() }); this.mesh = entry.mesh; return true; }
    redo() { const entry = this.future.pop(); if (!entry) return false; this.history.push({ label: entry.label, mesh: this.mesh.clone() }); this.mesh = entry.mesh; return true; }
    splitEdge(edgeId, t = .5) { return this.transaction("splitEdge", mesh => {
        const edge = mesh.edges[edgeId]; if (!edge || edge.deleted) throw new RangeError("Unknown edge"); t = Math.max(0, Math.min(1, t)); const data = description(mesh), [ a, b ] = edge.vertices, position = add(mul(mesh.vertices[a].position, 1 - t), mul(mesh.vertices[b].position, t)), attributes = interpolateAttributes([ mesh.vertices[a].attributes, mesh.vertices[b].attributes ], [ 1 - t, t ]), id = data.vertices.length; data.vertices.push({ position, attributes });
        data.faces.forEach(face => { const result = []; for (let i = 0; i < face.indices.length; i++) { const current = face.indices[i], next = face.indices[(i + 1) % face.indices.length]; result.push(current); if ((current === a && next === b) || (current === b && next === a)) result.push(id); } face.indices = result; }); return fromDescription(data, mesh.userData);
    }); }
    collapseEdge(edgeId, t = .5) { return this.transaction("collapseEdge", mesh => {
        const edge = mesh.edges[edgeId]; if (!edge || edge.deleted) throw new RangeError("Unknown edge"); const [ keep, remove ] = edge.vertices, data = description(mesh), a = data.vertices[keep], b = data.vertices[remove]; a.position = add(mul(a.position, 1 - t), mul(b.position, t)); a.attributes = interpolateAttributes([ a.attributes, b.attributes ], [ 1 - t, t ]); data.faces.forEach(face => { face.indices = face.indices.map(id => id === remove ? keep : id).filter((id, index, list) => id !== list[(index + list.length - 1) % list.length]); }); data.faces = data.faces.filter(face => new Set(face.indices).size >= 3); data.vertices[remove].position = a.position.slice(); return fromDescription(data, mesh.userData).weld(1e-12);
    }); }
    insetFaces(faceIds, amount = .1, options = {}) { const selected = new Set(faceIds); return this.transaction("insetFaces", mesh => {
        const data = description(mesh, selected); for (const faceId of selected) { const face = mesh.faces[faceId]; if (!face || face.deleted) continue; const loop = mesh.faceVertices(faceId), center = centroid(mesh, loop), inner = loop.map(id => { const source = mesh.vertices[id], target = add(source.position, mul(sub(center, source.position), amount)); const result = data.vertices.length; data.vertices.push({ position: target, attributes: structuredCloneSafe(source.attributes) }); return result; }); data.faces.push({ indices: inner, materialIndex: face.materialIndex, attributes: structuredCloneSafe(face.attributes) }); for (let i = 0; i < loop.length; i++) data.faces.push({ indices: [ loop[i], loop[(i + 1) % loop.length], inner[(i + 1) % loop.length], inner[i] ], materialIndex: options.sideMaterialIndex ?? face.materialIndex, attributes: {} }); } return fromDescription(data, mesh.userData); }); }
    extrudeFaces(faceIds, distance = 1, options = {}) { const selected = new Set(faceIds); return this.transaction("extrudeFaces", mesh => {
        const data = description(mesh, selected), selectedVertices = new Set(), normals = new Map(); for (const id of selected) { const normal = faceNormal(mesh, id); normals.set(id, normal); mesh.faceVertices(id).forEach(vertex => selectedVertices.add(vertex)); }
        const vertexNormals = new Map(); for (const id of selectedVertices) { const faces = mesh.vertexFaces(id).filter(face => selected.has(face)), normal = normalize(faces.reduce((sum, face) => add(sum, normals.get(face)), [ 0, 0, 0 ])); vertexNormals.set(id, normal); }
        const duplicate = new Map(); selectedVertices.forEach(id => { const source = mesh.vertices[id], target = data.vertices.length; duplicate.set(id, target); data.vertices.push({ position: add(source.position, mul(vertexNormals.get(id), distance)), attributes: structuredCloneSafe(source.attributes) }); });
        for (const id of selected) { const face = mesh.faces[id], loop = mesh.faceVertices(id); data.faces.push({ indices: loop.map(vertex => duplicate.get(vertex)), materialIndex: options.capMaterialIndex ?? face.materialIndex, attributes: structuredCloneSafe(face.attributes) }); }
        for (const edge of mesh.edges) { const incident = mesh.edgeFaces(edge.id), selectedCount = incident.filter(face => selected.has(face)).length; if (selectedCount !== 1) continue; const halfEdge = mesh.halfEdges[edge.halfEdges.find(id => selected.has(mesh.halfEdges[id].face))], a = halfEdge.vertex, b = mesh.halfEdges[halfEdge.next].vertex; data.faces.push({ indices: [ a, b, duplicate.get(b), duplicate.get(a) ], materialIndex: options.sideMaterialIndex ?? 0, attributes: {} }); }
        return fromDescription(data, mesh.userData);
    }); }
    triangulate(faceIds = this.mesh.faces.map(face => face.id)) { const selected = new Set(faceIds); return this.transaction("triangulate", mesh => { const data = description(mesh, selected); for (const id of selected) { const face = mesh.faces[id]; if (!face || face.deleted) continue; const loop = mesh.faceVertices(id); for (let i = 2; i < loop.length; i++) data.faces.push({ indices: [ loop[0], loop[i - 1], loop[i] ], materialIndex: face.materialIndex, attributes: structuredCloneSafe(face.attributes) }); } return fromDescription(data, mesh.userData); }); }
    fillHole(loop, options = {}) { return this.transaction("fillHole", mesh => { const output = mesh.clone(); output.addFace(Array.from(loop), { materialIndex: options.materialIndex || 0 }); return output; }); }
    bridgeLoops(loopA, loopB, options = {}) { return this.transaction("bridgeLoops", mesh => { if (loopA.length !== loopB.length || loopA.length < 2) throw new RangeError("Bridge loops require equal non-empty vertex counts"); const output = mesh.clone(), offset = options.offset || 0; for (let i = 0; i < loopA.length; i++) { const next = (i + 1) % loopA.length; output.addFace([ loopA[i], loopA[next], loopB[(next + offset + loopB.length) % loopB.length], loopB[(i + offset + loopB.length) % loopB.length] ], { materialIndex: options.materialIndex || 0 }); } return output; }); }
    edgeLoop(startEdgeId) { const result = [], visited = new Set(); let edgeId = startEdgeId; while (edgeId >= 0 && !visited.has(edgeId)) { visited.add(edgeId); result.push(edgeId); const edge = this.mesh.edges[edgeId], faceId = this.mesh.edgeFaces(edgeId).find(face => this.mesh.faceVertices(face).length === 4); if (faceId === undefined) break; const loop = this.mesh.faceHalfEdges(faceId), halfIndex = loop.findIndex(id => this.mesh.halfEdges[id].edge === edgeId), opposite = this.mesh.halfEdges[loop[(halfIndex + 2) % 4]].edge; edgeId = opposite; } return result; }
    edgeRing(startEdgeId) { return this.edgeLoop(startEdgeId); }
    result() { return this.mesh; }
}

export { TopologyEditor, interpolateAttributes, faceNormal };
