import { Geometry } from "../geometries/Geometry.js";

const edgeKey = (a, b) => a < b ? `${a}:${b}` : `${b}:${a}`;
const directedKey = (a, b) => `${a}:${b}`;
function topologyTriangulateLoop(loop, vertices, tolerance = 1e-14) {
    if (loop.length === 3) return [ loop.slice() ];
    const normal = [ 0, 0, 0 ];
    for (let index = 0; index < loop.length; index++) {
        const a = vertices[loop[index]].position, b = vertices[loop[(index + 1) % loop.length]].position;
        normal[0] += (a[1] - b[1]) * (a[2] + b[2]); normal[1] += (a[2] - b[2]) * (a[0] + b[0]); normal[2] += (a[0] - b[0]) * (a[1] + b[1]);
    }
    const absolute = normal.map(Math.abs), axis = absolute.indexOf(Math.max(...absolute));
    const project = point => axis === 0 ? [ point[1], point[2] ] : axis === 1 ? [ point[0], point[2] ] : [ point[0], point[1] ];
    const points = new Map(loop.map(id => [ id, project(vertices[id].position) ]));
    const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const coordinates = Array.from(points.values()), extent = Math.max(...[0,1].map(component => Math.max(...coordinates.map(point => point[component])) - Math.min(...coordinates.map(point => point[component]))), 1);
    const areaTolerance = Math.max(tolerance, Number.EPSILON * extent * extent * 32);
    const simplified = loop.slice(), removed = [];
    let changed = true;
    while (changed && simplified.length > 3) {
        changed = false;
        for (let index = 0; index < simplified.length; index++) {
            const previous = simplified[(index + simplified.length - 1) % simplified.length], current = simplified[index], next = simplified[(index + 1) % simplified.length];
            const a = points.get(previous), b = points.get(current), c = points.get(next), determinant = orient(a, b, c);
            const dot = (b[0] - a[0]) * (b[0] - c[0]) + (b[1] - a[1]) * (b[1] - c[1]);
            if (Math.abs(determinant) <= areaTolerance && dot <= areaTolerance) { removed.push(current); simplified.splice(index, 1); changed = true; break; }
        }
    }
    let area = 0;
    for (let index = 0; index < simplified.length; index++) { const a = points.get(simplified[index]), b = points.get(simplified[(index + 1) % simplified.length]); area += a[0] * b[1] - a[1] * b[0]; }
    const orientation = area >= 0 ? 1 : -1, remaining = simplified.slice(), triangles = [];
    const inside = (point, a, b, c) => { const x = orientation * orient(a, b, point), y = orientation * orient(b, c, point), z = orientation * orient(c, a, point); return x >= -areaTolerance && y >= -areaTolerance && z >= -areaTolerance; };
    let guard = 0;
    while (remaining.length > 3 && guard++ < simplified.length * simplified.length) {
        let clipped = false;
        for (let cursor = 0; cursor < remaining.length; cursor++) {
            const previous = remaining[(cursor + remaining.length - 1) % remaining.length], current = remaining[cursor], next = remaining[(cursor + 1) % remaining.length];
            const a = points.get(previous), b = points.get(current), c = points.get(next);
            if (orientation * orient(a, b, c) <= areaTolerance) continue;
            let occupied = false;
            for (const candidate of remaining) if (candidate !== previous && candidate !== current && candidate !== next && inside(points.get(candidate), a, b, c)) { occupied = true; break; }
            if (occupied) continue;
            triangles.push([ previous, current, next ]); remaining.splice(cursor, 1); clipped = true; break;
        }
        if (!clipped) break;
    }
    if (remaining.length === 3 && Math.abs(orient(points.get(remaining[0]), points.get(remaining[1]), points.get(remaining[2]))) > areaTolerance) triangles.push(remaining.slice());
    if (triangles.length !== simplified.length - 2) { triangles.length = 0; for (let index = 2; index < simplified.length; index++) triangles.push([ simplified[0], simplified[index - 1], simplified[index] ]); }
    // Reinsert collinear boundary vertices by splitting the containing triangle edge.
    for (const id of loop) {
        if (!removed.includes(id)) continue;
        const point = points.get(id); let inserted = false;
        for (let triangleIndex = 0; triangleIndex < triangles.length && !inserted; triangleIndex++) {
            const triangle = triangles[triangleIndex];
            for (let edge = 0; edge < 3; edge++) {
                const start = triangle[edge], end = triangle[(edge + 1) % 3], opposite = triangle[(edge + 2) % 3], a = points.get(start), b = points.get(end);
                const lengthSquared = (b[0]-a[0])**2 + (b[1]-a[1])**2, t = lengthSquared ? ((point[0]-a[0])*(b[0]-a[0]) + (point[1]-a[1])*(b[1]-a[1])) / lengthSquared : -1;
                if (t > areaTolerance && t < 1 - areaTolerance && Math.abs(orient(a, b, point)) <= areaTolerance) {
                    triangles.splice(triangleIndex, 1, [ start, id, opposite ], [ id, end, opposite ]); inserted = true; break;
                }
            }
        }
    }
    return triangles;
}

const copyValue = value => Array.isArray(value) ? value.map(copyValue) : ArrayBuffer.isView(value) ? Array.from(value) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([ key, item ]) => [ key, copyValue(item) ])) : value;
function mergeTopologyAttributes(records, policy = "average") {
    const sources = records.filter(Boolean), result = {}, names = new Set(sources.flatMap(record => Object.keys(record)));
    for (const name of names) { const values = sources.map(record => record[name]).filter(value => value !== undefined); if (!values.length) continue; if (policy === "error" && values.some(value => JSON.stringify(value) !== JSON.stringify(values[0]))) throw new Error(`Attribute conflict for ${name}`); if (policy === "last") { result[name] = copyValue(values.at(-1)); continue; } if (policy === "first" || typeof values[0] !== "number" && !Array.isArray(values[0]) && !ArrayBuffer.isView(values[0])) { result[name] = copyValue(values[0]); continue; } if (typeof values[0] === "number") result[name] = values.reduce((sum, value) => sum + Number(value || 0), 0) / values.length; else { const size = values[0].length, output = new Array(size).fill(0); for (const value of values) for (let component = 0; component < size; component++) output[component] += Number(value[component] || 0) / values.length; result[name] = output; } }
    return result;
}

class TopologyVertex {
    constructor(id, position, attributes = {}) {
        this.id = id;
        this.position = [ +position[0] || 0, +position[1] || 0, +position[2] || 0 ];
        this.attributes = { ...attributes };
        this.halfEdge = -1;
        this.deleted = false;
    }
}

class TopologyHalfEdge {
    constructor(id, vertex, face) {
        this.id = id;
        this.vertex = vertex;
        this.face = face;
        this.next = -1;
        this.prev = -1;
        this.twin = -1;
        this.radialNext = id;
        this.edge = -1;
        this.cornerAttributes = {};
        this.deleted = false;
    }
}

class TopologyEdge {
    constructor(id, a, b) {
        this.id = id;
        this.vertices = a < b ? [ a, b ] : [ b, a ];
        this.halfEdge = -1;
        this.halfEdges = [];
        this.crease = 0;
        this.bevelWeight = 0;
        this.attributes = {};
        this.deleted = false;
    }
    get boundary() { return this.halfEdges.length === 1; }
    get manifold() { return this.halfEdges.length <= 2; }
}

class TopologyFace {
    constructor(id, halfEdge, materialIndex = 0) {
        this.id = id;
        this.halfEdge = halfEdge;
        this.materialIndex = materialIndex;
        this.attributes = {};
        this.deleted = false;
    }
}

/** Mutable radial half-edge mesh. Faces may be triangles, quads, or n-gons. */
class TopologyMesh {
    constructor(options = {}) {
        this.vertices = [];
        this.halfEdges = [];
        this.edges = [];
        this.faces = [];
        this.userData = { ...(options.userData || {}) };
        this.revision = 0;
        this._edgeMap = new Map();
        this._directedMap = new Map();
        this._vertexHalfEdges = [];
    }
    addVertex(position, attributes = {}) {
        const vertex = new TopologyVertex(this.vertices.length, position, attributes);
        this.vertices.push(vertex); this._vertexHalfEdges.push([]); this.revision++; return vertex.id;
    }
    addFace(indices, options = {}) {
        const loop = Array.from(indices || [], Number);
        if (loop.length < 3) throw new RangeError("Topology face requires at least three vertices");
        if (new Set(loop).size !== loop.length) throw new Error("Topology face contains a repeated vertex");
        for (const index of loop) if (!this.vertices[index] || this.vertices[index].deleted) throw new RangeError(`Invalid topology vertex ${index}`);
        const faceId = this.faces.length, start = this.halfEdges.length;
        const face = new TopologyFace(faceId, start, options.materialIndex || 0);
        face.attributes = { ...(options.attributes || {}) }; this.faces.push(face);
        for (let i = 0; i < loop.length; i++) {
            const halfEdge = new TopologyHalfEdge(start + i, loop[i], faceId);
            halfEdge.next = start + (i + 1) % loop.length;
            halfEdge.prev = start + (i + loop.length - 1) % loop.length;
            halfEdge.cornerAttributes = { ...((options.cornerAttributes || [])[i] || {}) };
            this.halfEdges.push(halfEdge);
            this._vertexHalfEdges[loop[i]].push(halfEdge.id);
            if (this.vertices[loop[i]].halfEdge < 0) this.vertices[loop[i]].halfEdge = halfEdge.id;
        }
        this._connectFace(start, loop.length); this.revision++; return faceId;
    }
    _connectFace(start, count) {
        for (let i = 0; i < count; i++) {
            const halfEdge = this.halfEdges[start + i];
            const a = halfEdge.vertex, b = this.halfEdges[halfEdge.next].vertex;
            const key = edgeKey(a, b);
            let edgeId = this._edgeMap.get(key);
            if (edgeId === undefined) {
                edgeId = this.edges.length; const edge = new TopologyEdge(edgeId, a, b);
                this.edges.push(edge); this._edgeMap.set(key, edgeId);
            }
            const edge = this.edges[edgeId]; halfEdge.edge = edgeId;
            if (edge.halfEdge < 0) edge.halfEdge = halfEdge.id;
            edge.halfEdges.push(halfEdge.id);
            const opposite = this._directedMap.get(directedKey(b, a));
            if (opposite !== undefined) {
                halfEdge.twin = opposite;
                if (this.halfEdges[opposite].twin < 0) this.halfEdges[opposite].twin = halfEdge.id;
            }
            this._directedMap.set(directedKey(a, b), halfEdge.id);
            const radial = edge.halfEdges;
            for (let r = 0; r < radial.length; r++) this.halfEdges[radial[r]].radialNext = radial[(r + 1) % radial.length];
        }
    }
    faceHalfEdges(faceId) {
        const face = this.faces[faceId]; if (!face || face.deleted) return [];
        const result = [], first = face.halfEdge; let current = first, guard = 0;
        do { result.push(current); current = this.halfEdges[current].next; if (++guard > this.halfEdges.length) throw new Error("Corrupt half-edge cycle"); } while (current !== first);
        return result;
    }
    faceVertices(faceId) { return this.faceHalfEdges(faceId).map(id => this.halfEdges[id].vertex); }
    vertexHalfEdges(vertexId) {
        const incidence = this._vertexHalfEdges[vertexId] || [];
        return incidence.filter(id => !this.halfEdges[id].deleted);
    }
    vertexEdges(vertexId) {
        const result = new Set();
        for (const id of this.vertexHalfEdges(vertexId)) {
            const halfEdge = this.halfEdges[id]; result.add(halfEdge.edge);
            const incoming = this.halfEdges[halfEdge.prev]; if (incoming && !incoming.deleted) result.add(incoming.edge);
        }
        return Array.from(result);
    }
    vertexFaces(vertexId) {
        const result = new Set(); for (const id of this.vertexHalfEdges(vertexId)) result.add(this.halfEdges[id].face); return Array.from(result);
    }
    adjacentVertices(vertexId) {
        const result = new Set();
        for (const edgeId of this.vertexEdges(vertexId)) { const edge = this.edges[edgeId]; result.add(edge.vertices[0] === vertexId ? edge.vertices[1] : edge.vertices[0]); }
        return Array.from(result);
    }
    edgeFaces(edgeId) { return (this.edges[edgeId]?.halfEdges || []).map(id => this.halfEdges[id].face); }
    boundaryLoops() {
        const remaining = new Set(this.edges.filter(edge => !edge.deleted && edge.boundary).map(edge => edge.id)), loops = [];
        while (remaining.size) {
            const firstEdgeId = remaining.values().next().value, firstEdge = this.edges[firstEdgeId], start = firstEdge.vertices[0], loop = [ start ]; let current = firstEdge.vertices[1]; remaining.delete(firstEdgeId);
            while (current !== start && loop.length <= this.edges.length) {
                loop.push(current); let nextEdgeId = -1;
                for (const edgeId of remaining) { const edge = this.edges[edgeId]; if (edge.vertices[0] === current || edge.vertices[1] === current) { nextEdgeId = edgeId; break; } }
                if (nextEdgeId < 0) break; const edge = this.edges[nextEdgeId]; remaining.delete(nextEdgeId); current = edge.vertices[0] === current ? edge.vertices[1] : edge.vertices[0];
            }
            loops.push(loop);
        }
        return loops;
    }
    setEdgeCrease(edgeOrA, valueOrB, maybeValue) {
        let edge;
        if (maybeValue === undefined) edge = this.edges[edgeOrA];
        else edge = this.edges[this._edgeMap.get(edgeKey(edgeOrA, valueOrB))];
        if (!edge) throw new RangeError("Unknown topology edge");
        edge.crease = Math.max(0, Math.min(1, +(maybeValue === undefined ? valueOrB : maybeValue) || 0)); this.revision++; return this;
    }
    setEdgeBevelWeight(edgeId, value) {
        if (!this.edges[edgeId]) throw new RangeError("Unknown topology edge");
        this.edges[edgeId].bevelWeight = Math.max(0, Math.min(1, +value || 0)); this.revision++; return this;
    }
    rebuild() {
        const vertices = this.vertices.filter(v => !v.deleted).map(v => ({ position: v.position, attributes: v.attributes }));
        const remap = new Map(); let cursor = 0; this.vertices.forEach(v => { if (!v.deleted) remap.set(v.id, cursor++); });
        const faces = this.faces.filter(f => !f.deleted).map(f => ({ indices: this.faceVertices(f.id).map(v => remap.get(v)), materialIndex: f.materialIndex, attributes: f.attributes, cornerAttributes: this.faceHalfEdges(f.id).map(id => copyValue(this.halfEdges[id].cornerAttributes)) })), edges = this.edges.filter(edge => !edge.deleted && remap.has(edge.vertices[0]) && remap.has(edge.vertices[1])).map(edge => ({ vertices: edge.vertices.map(id => remap.get(id)), crease: edge.crease, bevelWeight: edge.bevelWeight, attributes: copyValue(edge.attributes) }));
        const fresh = new TopologyMesh({ userData: this.userData });
        vertices.forEach(v => fresh.addVertex(v.position, v.attributes)); faces.forEach(f => fresh.addFace(f.indices, f)); for (const edge of edges) { const target = fresh.edges[fresh._edgeMap.get(edgeKey(...edge.vertices))]; if (target) { target.crease = edge.crease; target.bevelWeight = edge.bevelWeight; target.attributes = copyValue(edge.attributes); } }
        Object.assign(this, fresh); this.revision++; return this;
    }
    clone() {
        const copy = new TopologyMesh({ userData: this.userData });
        this.vertices.forEach(v => { const id = copy.addVertex(v.position, Object.fromEntries(Object.entries(v.attributes).map(([k, x]) => [ k, copyValue(x) ]))); copy.vertices[id].deleted = v.deleted; });
        this.faces.forEach(f => { if (!f.deleted) copy.addFace(this.faceVertices(f.id), { materialIndex: f.materialIndex, attributes: f.attributes, cornerAttributes: this.faceHalfEdges(f.id).map(id => this.halfEdges[id].cornerAttributes) }); });
        for (const edge of this.edges) { const target = copy.edges[copy._edgeMap.get(edgeKey(...edge.vertices))]; if (target) { target.crease = edge.crease; target.bevelWeight = edge.bevelWeight; target.attributes = { ...edge.attributes }; } }
        copy.revision = this.revision; return copy;
    }
    validate(options = {}) {
        const errors = [], warnings = [];
        for (const face of this.faces) if (!face.deleted) {
            const loop = this.faceHalfEdges(face.id); if (loop.length < 3) errors.push(`Face ${face.id} has fewer than three corners`);
            for (const id of loop) { const h = this.halfEdges[id]; if (this.halfEdges[h.next].prev !== id || this.halfEdges[h.prev].next !== id) errors.push(`Broken cycle at half-edge ${id}`); }
        }
        for (const edge of this.edges) if (!edge.deleted) {
            if (edge.halfEdges.length > 2) (options.allowNonManifold ? warnings : errors).push(`Edge ${edge.id} has ${edge.halfEdges.length} incident faces`);
            if (!edge.halfEdges.length) errors.push(`Edge ${edge.id} is orphaned`);
        }
        const boundaryEdges = this.edges.filter(edge => !edge.deleted && edge.boundary).length;
        if (options.closed && boundaryEdges) errors.push(`Mesh has ${boundaryEdges} boundary edges`);
        return { valid: errors.length === 0, manifold: this.edges.every(edge => edge.deleted || edge.manifold), closed: boundaryEdges === 0, errors, warnings, vertices: this.vertices.filter(v => !v.deleted).length, edges: this.edges.filter(e => !e.deleted).length, faces: this.faces.filter(f => !f.deleted).length, boundaryEdges };
    }
    toGeometry(options = {}) {
        const geometry = new Geometry(), positions = [], indices = [], materials = [];
        const active = this.vertices.filter(v => !v.deleted), remap = new Map();
        active.forEach((vertex, index) => { remap.set(vertex.id, index); positions.push(...vertex.position); });
        for (const face of this.faces) if (!face.deleted) {
            const sourceLoop = this.faceVertices(face.id), triangles = topologyTriangulateLoop(sourceLoop, this.vertices);
            for (const triangle of triangles) { indices.push(...triangle.map(id => remap.get(id))); materials.push(face.materialIndex); }
        }
        geometry.setAttribute("position", options.float64Positions ? new Float64Array(positions) : new Float32Array(positions), 3).setIndex(indices);
        const attributeNames = new Set(); active.forEach(v => Object.keys(v.attributes).forEach(name => attributeNames.add(name)));
        for (const name of attributeNames) {
            if (name.startsWith("$morph:")) continue;
            const example = active.find(v => v.attributes[name] !== undefined)?.attributes[name]; const itemSize = Array.isArray(example) || ArrayBuffer.isView(example) ? example.length : 1, values = [];
            active.forEach(v => { const value = v.attributes[name] ?? new Array(itemSize).fill(0); if (itemSize === 1) values.push(+value || 0); else values.push(...value); });
            geometry.setAttribute(name, new Float32Array(values), itemSize);
        }
        const morphKinds = new Map();
        for (const name of attributeNames) if (name.startsWith("$morph:")) { const [, kind, targetText] = name.split(":"), target = Number(targetText), example = active.find(v => v.attributes[name] !== undefined)?.attributes[name], itemSize = Array.isArray(example) || ArrayBuffer.isView(example) ? example.length : 3, values = new Float32Array(active.length * itemSize); active.forEach((vertex, index) => { const value = vertex.attributes[name] || new Array(itemSize).fill(0); values.set(value, index * itemSize); }); if (!morphKinds.has(kind)) morphKinds.set(kind, []); morphKinds.get(kind)[target] = { array: values, itemSize, normalized: false }; }
        for (const [ kind, targets ] of morphKinds) geometry.setMorphAttribute(kind, targets);
        geometry.morphTargetsRelative = this.userData.morphTargetsRelative !== false;
        if (options.groups !== false && materials.length) {
            let start = 0, material = materials[0];
            for (let i = 1; i <= materials.length; i++) if (materials[i] !== material) { geometry.addGroup(start * 3, (i - start) * 3, material); start = i; material = materials[i]; }
        }
        if (options.normals !== false && !geometry.attributes.normal) geometry.computeVertexNormals(); geometry.computeBounds(); geometry.userData = { ...this.userData, topology: this.validate({ allowNonManifold: true }) }; return geometry;
    }
    static fromFaces(positions, faces, options = {}) {
        const mesh = new TopologyMesh(options); positions.forEach(position => mesh.addVertex(position)); faces.forEach(face => mesh.addFace(face)); return mesh;
    }
    static fromGeometry(input, options = {}) {
        const geometry = input.geometry || input, position = geometry.attributes?.position;
        if (!position) throw new TypeError("TopologyMesh.fromGeometry requires positions");
        const mesh = new TopologyMesh({ userData: { ...(geometry.userData || {}), morphTargetsRelative: !!geometry.morphTargetsRelative } });
        const attributes = Object.keys(geometry.attributes).filter(name => name !== "position" && name !== "normal" && name !== "tangent");
        for (let i = 0; i < position.count; i++) {
            const data = {}; for (const name of attributes) { const attribute = geometry.attributes[name], value = []; for (let c = 0; c < attribute.itemSize; c++) value.push(attribute.array[i * attribute.itemSize + c]); data[name] = value; }
            for (const kind of Object.keys(geometry.morphAttributes || {})) for (let target = 0; target < geometry.morphAttributes[kind].length; target++) { const attribute = geometry.morphAttributes[kind][target], value = []; for (let c = 0; c < attribute.itemSize; c++) value.push(attribute.array[i * attribute.itemSize + c]); data[`$morph:${kind}:${target}`] = value; }
            mesh.addVertex([ position.getX(i), position.getY(i), position.getZ(i) ], data);
        }
        const index = geometry.index || Array.from({ length: position.count }, (_, i) => i);
        for (let i = 0; i + 2 < index.length; i += 3) {
            let materialIndex = 0; for (const group of geometry.groups || []) if (i >= group.start && i < group.start + group.count) { materialIndex = group.materialIndex || 0; break; }
            mesh.addFace([ index[i], index[i + 1], index[i + 2] ], { materialIndex });
        }
        if (options.weldTolerance > 0) return mesh.weld(options.weldTolerance); return mesh;
    }
    weld(tolerance = 1e-6, options = {}) {
        tolerance = Math.max(Number.EPSILON, Number(tolerance)); const scale = 1 / tolerance, cells = new Map(), remap = new Map(), output = new TopologyMesh({ userData: this.userData }), limit = tolerance * tolerance, groups = new Map(), pointPolicy = options.pointPolicy || options.attributePolicy || "average", cornerPolicy = options.cornerPolicy || "average", edgePolicy = options.edgePolicy || options.attributePolicy || "average";
        for (const vertex of this.vertices) if (!vertex.deleted) { const base = vertex.position.map(value => Math.floor(value * scale)), candidates = []; for (let x=-1;x<=1;x++) for (let y=-1;y<=1;y++) for (let z=-1;z<=1;z++) for (const id of cells.get([base[0]+x,base[1]+y,base[2]+z].join(":")) || []) { const point = output.vertices[id].position, distance = (point[0]-vertex.position[0])**2 + (point[1]-vertex.position[1])**2 + (point[2]-vertex.position[2])**2; if (distance <= limit) candidates.push({ id, distance }); } candidates.sort((a,b)=>a.distance-b.distance||a.id-b.id); let id = candidates[0]?.id; if (id === undefined) { id = output.addVertex(vertex.position, {}); const key = base.join(":"); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(id); groups.set(id, []); } groups.get(id).push(vertex); remap.set(vertex.id, id); }
        for (const [ id, vertices ] of groups) { output.vertices[id].attributes = mergeTopologyAttributes(vertices.map(vertex => vertex.attributes), pointPolicy); if (options.positionPolicy === "average") output.vertices[id].position = [0,1,2].map(axis => vertices.reduce((sum, vertex) => sum + vertex.position[axis], 0) / vertices.length); }
        for (const face of this.faces) if (!face.deleted) { const sourceLoop = this.faceVertices(face.id), sourceCorners = this.faceHalfEdges(face.id).map(id => this.halfEdges[id].cornerAttributes), clean = [], corners = []; for (let index=0;index<sourceLoop.length;index++) { const id = remap.get(sourceLoop[index]), corner = sourceCorners[index]; if (clean.at(-1) === id) corners[corners.length-1] = mergeTopologyAttributes([corners.at(-1), corner], cornerPolicy); else { clean.push(id); corners.push(copyValue(corner)); } } if (clean.length>1 && clean[0]===clean.at(-1)) { corners[0] = mergeTopologyAttributes([corners[0], corners.at(-1)], cornerPolicy); clean.pop(); corners.pop(); } if (new Set(clean).size===clean.length && clean.length>=3) output.addFace(clean,{materialIndex:face.materialIndex,attributes:face.attributes,cornerAttributes:corners}); }
        const edgeSources = new Map(); for (const edge of this.edges) if (!edge.deleted) { const mapped = edge.vertices.map(id => remap.get(id)); if (mapped[0] === mapped[1]) continue; const key = edgeKey(...mapped); if (!edgeSources.has(key)) edgeSources.set(key, []); edgeSources.get(key).push(edge.attributes); } for (const edge of output.edges) edge.attributes = mergeTopologyAttributes(edgeSources.get(edgeKey(...edge.vertices)) || [], edgePolicy);
        return output;
    }
}

export { TopologyMesh, TopologyVertex, TopologyHalfEdge, TopologyEdge, TopologyFace, edgeKey, topologyTriangulateLoop };
