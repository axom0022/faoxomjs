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
    flipEdge(edgeId) { return this.transaction("flipEdge", mesh => {
        const edge = mesh.edges[edgeId]; if (!edge || edge.deleted || edge.halfEdges.length !== 2) throw new Error("Edge flip requires one manifold interior edge");
        const faces = mesh.edgeFaces(edgeId), left = mesh.faceVertices(faces[0]), right = mesh.faceVertices(faces[1]);
        if (left.length !== 3 || right.length !== 3) throw new Error("Edge flip requires two triangular faces");
        const [ a, b ] = edge.vertices, c = left.find(id => id !== a && id !== b), d = right.find(id => id !== a && id !== b);
        if (c === undefined || d === undefined || c === d || mesh._edgeMap.has(edgeKey(c, d))) throw new Error("Edge flip would create a duplicate or degenerate edge");
        const data = description(mesh, new Set(faces)), half = mesh.halfEdges[edge.halfEdges[0]], forward = half.vertex === a;
        data.faces.push({ indices: forward ? [ c, d, b ] : [ c, d, a ], materialIndex: mesh.faces[faces[0]].materialIndex, attributes: structuredCloneSafe(mesh.faces[faces[0]].attributes) });
        data.faces.push({ indices: forward ? [ d, c, a ] : [ d, c, b ], materialIndex: mesh.faces[faces[1]].materialIndex, attributes: structuredCloneSafe(mesh.faces[faces[1]].attributes) });
        return fromDescription(data, mesh.userData);
    }); }
    dissolveEdge(edgeId) { return this.transaction("dissolveEdge", mesh => {
        const edge = mesh.edges[edgeId]; if (!edge || edge.deleted || edge.halfEdges.length !== 2) throw new Error("Edge dissolve requires one manifold interior edge");
        const faces = mesh.edgeFaces(edgeId), boundary = [];
        for (const faceId of faces) { const loop = mesh.faceVertices(faceId); for (let index = 0; index < loop.length; index++) { const a = loop[index], b = loop[(index + 1) % loop.length]; if (edgeKey(a, b) !== edgeKey(...edge.vertices)) boundary.push([ a, b ]); } }
        const polygon = [ boundary[0][0] ], remaining = boundary.slice(); let current = polygon[0];
        while (remaining.length) { const index = remaining.findIndex(pair => pair[0] === current); if (index < 0) throw new Error("Edge dissolve boundary is not orientable"); const pair = remaining.splice(index, 1)[0]; current = pair[1]; if (current !== polygon[0]) polygon.push(current); }
        if (polygon.length < 3 || current !== polygon[0]) throw new Error("Edge dissolve produced an open boundary");
        const data = description(mesh, new Set(faces)); data.faces.push({ indices: polygon, materialIndex: mesh.faces[faces[0]].materialIndex, attributes: structuredCloneSafe(mesh.faces[faces[0]].attributes) }); return fromDescription(data, mesh.userData);
    }); }
    pokeFace(faceId, options = {}) { return this.transaction("pokeFace", mesh => {
        const face = mesh.faces[faceId]; if (!face || face.deleted) throw new RangeError("Unknown face"); const loop = mesh.faceVertices(faceId), data = description(mesh, new Set([ faceId ])), weights = new Array(loop.length).fill(1 / loop.length), center = centroid(mesh, loop), attributes = interpolateAttributes(loop.map(id => mesh.vertices[id].attributes), weights), centerId = data.vertices.length;
        data.vertices.push({ position: options.position ? Array.from(options.position) : center, attributes });
        for (let index = 0; index < loop.length; index++) data.faces.push({ indices: [ loop[index], loop[(index + 1) % loop.length], centerId ], materialIndex: options.materialIndex ?? face.materialIndex, attributes: structuredCloneSafe(face.attributes) });
        return fromDescription(data, mesh.userData);
    }); }
    deleteFaces(faceIds, options = {}) { const selected = new Set(faceIds); return this.transaction("deleteFaces", mesh => {
        const data = description(mesh, selected); if (options.removeOrphans !== false) { const used = new Set(data.faces.flatMap(face => face.indices)), remap = new Map(), vertices = []; data.vertices.forEach((vertex, id) => { if (used.has(id)) { remap.set(id, vertices.length); vertices.push(vertex); } }); data.vertices = vertices; data.faces.forEach(face => { face.indices = face.indices.map(id => remap.get(id)); }); } return fromDescription(data, mesh.userData);
    }); }
    duplicateFaces(faceIds, options = {}) { const selected = new Set(faceIds), offset = options.offset || [ 0, 0, 0 ]; return this.transaction("duplicateFaces", mesh => {
        const data = description(mesh), duplicate = new Map; for (const faceId of selected) { const face = mesh.faces[faceId]; if (!face || face.deleted) continue; const loop = mesh.faceVertices(faceId).map(id => { if (!duplicate.has(id)) { const source = mesh.vertices[id]; duplicate.set(id, data.vertices.length); data.vertices.push({ position: add(source.position, offset), attributes: structuredCloneSafe(source.attributes) }); } return duplicate.get(id); }); data.faces.push({ indices: loop, materialIndex: options.materialIndex ?? face.materialIndex, attributes: structuredCloneSafe(face.attributes) }); } return fromDescription(data, mesh.userData);
    }); }
    bisectPlane(point, normal, options = {}) { return this.transaction("bisectPlane", mesh => {
        point = Array.from(point || [ 0, 0, 0 ]); normal = normalize(Array.from(normal || [ 1, 0, 0 ])); const epsilon = Math.max(Number.EPSILON, Number(options.epsilon || 1e-9)), data = description(mesh), intersections = new Map, capSegments = [], outputFaces = [];
        const distance = id => { const position = mesh.vertices[id].position; return (position[0] - point[0]) * normal[0] + (position[1] - point[1]) * normal[1] + (position[2] - point[2]) * normal[2]; };
        const intersection = (a, b, da, db) => { const key = edgeKey(a, b); if (intersections.has(key)) return intersections.get(key); const t = Math.max(0, Math.min(1, da / (da - db))), id = data.vertices.length; data.vertices.push({ position: add(mul(mesh.vertices[a].position, 1 - t), mul(mesh.vertices[b].position, t)), attributes: interpolateAttributes([ mesh.vertices[a].attributes, mesh.vertices[b].attributes ], [ 1 - t, t ]) }); intersections.set(key, id); return id; };
        const clip = (loop, positive) => { const result = [], cuts = []; for (let index = 0; index < loop.length; index++) { const a = loop[index], b = loop[(index + 1) % loop.length], da = distance(a), db = distance(b), insideA = positive ? da >= -epsilon : da <= epsilon, insideB = positive ? db >= -epsilon : db <= epsilon; if (insideA) result.push(a); if (insideA !== insideB) { const id = intersection(a, b, da, db); result.push(id); cuts.push(id); } } return { loop: result.filter((id, index, list) => id !== list[(index + list.length - 1) % list.length]), cuts }; };
        for (const face of mesh.faces) if (!face.deleted) { const loop = mesh.faceVertices(face.id), positive = clip(loop, true), negative = clip(loop, false), faceData = { materialIndex: face.materialIndex, attributes: structuredCloneSafe(face.attributes) }; if (!options.clearPositive && new Set(positive.loop).size >= 3) outputFaces.push({ ...faceData, indices: positive.loop }); if (!options.clearNegative && new Set(negative.loop).size >= 3) outputFaces.push({ ...faceData, indices: negative.loop }); const cuts = Array.from(new Set(positive.cuts)); if (cuts.length === 2) capSegments.push(cuts); }
        data.faces = outputFaces;
        if (options.cap && options.clearPositive !== options.clearNegative && capSegments.length) { const unused = capSegments.slice(), loops = []; while (unused.length) { const segment = unused.pop(), loop = [ segment[0], segment[1] ]; let current = segment[1]; while (current !== loop[0]) { const index = unused.findIndex(pair => pair[0] === current || pair[1] === current); if (index < 0) break; const next = unused.splice(index, 1)[0]; current = next[0] === current ? next[1] : next[0]; if (current !== loop[0]) loop.push(current); } if (current === loop[0] && loop.length >= 3) loops.push(loop); } for (const loop of loops) { if (!options.clearPositive) data.faces.push({ indices: loop.slice().reverse(), materialIndex: options.capMaterialIndex || 0, attributes: {} }); if (!options.clearNegative) data.faces.push({ indices: loop, materialIndex: options.capMaterialIndex || 0, attributes: {} }); } }
        return fromDescription(data, mesh.userData);
    }); }
    extrudeEdges(edgeIds, offset = [ 0, 0, 0 ], options = {}) { const selected = new Set(edgeIds); return this.transaction("extrudeEdges", mesh => {
        const data = description(mesh), duplicate = new Map, edges = Array.from(selected, id => mesh.edges[id]).filter(Boolean); for (const edge of edges) for (const id of edge.vertices) if (!duplicate.has(id)) { const source = mesh.vertices[id]; duplicate.set(id, data.vertices.length); data.vertices.push({ position: add(source.position, offset), attributes: structuredCloneSafe(source.attributes) }); }
        for (const edge of edges) { const [ a, b ] = edge.vertices; data.faces.push({ indices: [ a, b, duplicate.get(b), duplicate.get(a) ], materialIndex: options.materialIndex || 0, attributes: {} }); } return fromDescription(data, mesh.userData);
    }); }
    mergeVertices(vertexIds, options = {}) { return this.transaction("mergeVertices", mesh => {
        const ids = Array.from(new Set(vertexIds)).filter(id => mesh.vertices[id] && !mesh.vertices[id].deleted); if (ids.length < 2) throw new Error("Merge vertices requires at least two valid vertices");
        const keep = ids[0], weights = options.weights || new Array(ids.length).fill(1 / ids.length), data = description(mesh), position = options.position ? Array.from(options.position) : ids.reduce((sum, id, index) => add(sum, mul(mesh.vertices[id].position, weights[index] || 0)), [ 0, 0, 0 ]);
        data.vertices[keep].position = position; data.vertices[keep].attributes = interpolateAttributes(ids.map(id => mesh.vertices[id].attributes), weights); const remove = new Set(ids.slice(1));
        data.faces.forEach(face => { face.indices = face.indices.map(id => remove.has(id) ? keep : id).filter((id, index, list) => id !== list[(index + list.length - 1) % list.length]); }); data.faces = data.faces.filter(face => new Set(face.indices).size >= 3);
        return fromDescription(data, mesh.userData).weld(options.weldTolerance || 1e-12);
    }); }
    separateFaces(faceIds) { const selected = new Set(faceIds); return this.transaction("separateFaces", mesh => {
        const data = description(mesh), duplicate = new Map; for (const face of data.faces) if (selected.has(face.indices === undefined ? -1 : data.faces.indexOf(face))) face.indices = face.indices.map(id => { if (!duplicate.has(id)) { duplicate.set(id, data.vertices.length); data.vertices.push({ position: data.vertices[id].position.slice(), attributes: structuredCloneSafe(data.vertices[id].attributes) }); } return duplicate.get(id); }); return fromDescription(data, mesh.userData);
    }); }
    ripVertex(vertexId, faceIds) { return this.transaction("ripVertex", mesh => {
        if (!mesh.vertices[vertexId] || mesh.vertices[vertexId].deleted) throw new RangeError("Unknown vertex"); const selected = new Set(faceIds || mesh.vertexFaces(vertexId).slice(0, 1)), data = description(mesh), source = data.vertices[vertexId], duplicate = data.vertices.length; data.vertices.push({ position: source.position.slice(), attributes: structuredCloneSafe(source.attributes) }); data.faces.forEach((face, id) => { if (selected.has(id)) face.indices = face.indices.map(value => value === vertexId ? duplicate : value); }); return fromDescription(data, mesh.userData);
    }); }
    loopCut(startEdgeId, t = .5) { const ring = new Set(this.edgeRing(startEdgeId)); return this.transaction("loopCut", mesh => {
        const selectedKeys = new Set(Array.from(ring, id => edgeKey(...mesh.edges[id].vertices))), data = description(mesh), split = new Map; for (const edge of mesh.edges) if (selectedKeys.has(edgeKey(...edge.vertices))) { const [ a, b ] = edge.vertices, id = data.vertices.length; data.vertices.push({ position: add(mul(mesh.vertices[a].position, 1 - t), mul(mesh.vertices[b].position, t)), attributes: interpolateAttributes([ mesh.vertices[a].attributes, mesh.vertices[b].attributes ], [ 1 - t, t ]) }); split.set(edgeKey(a, b), id); }
        const outputFaces = []; for (const face of data.faces) { const expanded = []; for (let index = 0; index < face.indices.length; index++) { const a = face.indices[index], b = face.indices[(index + 1) % face.indices.length]; expanded.push(a); const id = split.get(edgeKey(a, b)); if (id !== undefined) expanded.push(id); } const cuts = expanded.filter(id => Array.from(split.values()).indexOf(id) >= 0); if (cuts.length === 2) { const a = expanded.indexOf(cuts[0]), b = expanded.indexOf(cuts[1]), first=[], second=[]; let cursor=a; do { first.push(expanded[cursor]); cursor=(cursor+1)%expanded.length; } while(cursor!==(b+1)%expanded.length); cursor=b; do { second.push(expanded[cursor]); cursor=(cursor+1)%expanded.length; } while(cursor!==(a+1)%expanded.length); if (new Set(first).size>=3&&new Set(second).size>=3) { outputFaces.push({ ...face, indices:first }, { ...face, indices:second }); } else outputFaces.push({ ...face, indices:expanded }); } else outputFaces.push({ ...face, indices:expanded }); } data.faces=outputFaces; return fromDescription(data, mesh.userData);
    }); }
    edgeLoop(startEdgeId) { const result = [], visited = new Set(); let edgeId = startEdgeId; while (edgeId >= 0 && !visited.has(edgeId)) { visited.add(edgeId); result.push(edgeId); const edge = this.mesh.edges[edgeId], faceId = this.mesh.edgeFaces(edgeId).find(face => this.mesh.faceVertices(face).length === 4); if (faceId === undefined) break; const loop = this.mesh.faceHalfEdges(faceId), halfIndex = loop.findIndex(id => this.mesh.halfEdges[id].edge === edgeId), opposite = this.mesh.halfEdges[loop[(halfIndex + 2) % 4]].edge; edgeId = opposite; } return result; }
    edgeRing(startEdgeId) { return this.edgeLoop(startEdgeId); }
    result() { return this.mesh; }
}

export { TopologyEditor, interpolateAttributes, faceNormal };
