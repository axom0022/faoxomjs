import { Geometry } from "../geometries/Geometry.js";

const edgeKey = (a, b) => a < b ? `${a}:${b}` : `${b}:${a}`;
const directedKey = (a, b) => `${a}:${b}`;
function topologyTriangulateLoop(loop,vertices,tolerance=1e-14){if(loop.length===3)return[loop.slice()];var normal=[0,0,0];for(var index=0;index<loop.length;index++){var a=vertices[loop[index]].position,b=vertices[loop[(index+1)%loop.length]].position;normal[0]+=(a[1]-b[1])*(a[2]+b[2]);normal[1]+=(a[2]-b[2])*(a[0]+b[0]);normal[2]+=(a[0]-b[0])*(a[1]+b[1]);}var absolute=normal.map(Math.abs),axis=absolute.indexOf(Math.max(...absolute)),project=point=>axis===0?[point[1],point[2]]:axis===1?[point[0],point[2]]:[point[0],point[1]],points=new Map(loop.map(id=>[id,project(vertices[id].position)])),area=0;for(var index=0;index<loop.length;index++){var a=points.get(loop[index]),b=points.get(loop[(index+1)%loop.length]);area+=a[0]*b[1]-a[1]*b[0];}var orientation=area>=0?1:-1,remaining=loop.slice(),triangles=[],orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),inside=(point,a,b,c)=>{var x=orientation*orient(a,b,point),y=orientation*orient(b,c,point),z=orientation*orient(c,a,point);return x>=-tolerance&&y>=-tolerance&&z>=-tolerance;},guard=0;while(remaining.length>3&&guard++<loop.length*loop.length){var clipped=false;for(var cursor=0;cursor<remaining.length;cursor++){var previous=remaining[(cursor+remaining.length-1)%remaining.length],current=remaining[cursor],next=remaining[(cursor+1)%remaining.length],a=points.get(previous),b=points.get(current),c=points.get(next);if(orientation*orient(a,b,c)<=tolerance)continue;var occupied=false;for(var candidate of remaining)if(candidate!==previous&&candidate!==current&&candidate!==next&&inside(points.get(candidate),a,b,c)){occupied=true;break;}if(occupied)continue;triangles.push([previous,current,next]);remaining.splice(cursor,1);clipped=true;break;}if(!clipped)break;}if(remaining.length===3)triangles.push(remaining.slice());if(triangles.length!==loop.length-2){triangles=[];for(var index=2;index<loop.length;index++)triangles.push([loop[0],loop[index-1],loop[index]]);}return triangles;}

const copyValue = value => Array.isArray(value) ? value.slice() : value && typeof value === "object" ? { ...value } : value;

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
        const faces = this.faces.filter(f => !f.deleted).map(f => ({ indices: this.faceVertices(f.id).map(v => remap.get(v)), materialIndex: f.materialIndex, attributes: f.attributes }));
        const fresh = new TopologyMesh({ userData: this.userData });
        vertices.forEach(v => fresh.addVertex(v.position, v.attributes)); faces.forEach(f => fresh.addFace(f.indices, f));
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
        if (options.normals !== false) geometry.computeVertexNormals(); geometry.computeBounds(); geometry.userData = { ...this.userData, topology: this.validate({ allowNonManifold: true }) }; return geometry;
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
    weld(tolerance = 1e-6) {
        const scale = 1 / Math.max(Number.EPSILON, tolerance), map = new Map(), remap = new Map(), output = new TopologyMesh({ userData: this.userData });
        for (const vertex of this.vertices) if (!vertex.deleted) {
            const key = vertex.position.map(x => Math.round(x * scale)).join(":" ); let id = map.get(key);
            if (id === undefined) { id = output.addVertex(vertex.position, vertex.attributes); map.set(key, id); } remap.set(vertex.id, id);
        }
        for (const face of this.faces) if (!face.deleted) { const loop = this.faceVertices(face.id).map(id => remap.get(id)); if (new Set(loop).size === loop.length && loop.length >= 3) output.addFace(loop, { materialIndex: face.materialIndex, attributes: face.attributes }); }
        return output;
    }
}

export { TopologyMesh, TopologyVertex, TopologyHalfEdge, TopologyEdge, TopologyFace, edgeKey };
