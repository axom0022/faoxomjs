import { Matrix4, Vector3 } from "../math/index.js";
import { Geometry } from "../geometries/Geometry.js";
import { TopologyMesh, edgeKey } from "./TopologyMesh.js";
import { interpolateAttributes } from "./TopologyEditing.js";

const add = (a, b) => [ a[0] + b[0], a[1] + b[1], a[2] + b[2] ];
const sub = (a, b) => [ a[0] - b[0], a[1] - b[1], a[2] - b[2] ];
const mul = (a, s) => [ a[0] * s, a[1] * s, a[2] * s ];
const mix = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
const length = a => Math.hypot(a[0], a[1], a[2]);
const normalize = a => { const d = length(a) || 1; return mul(a, 1 / d); };
const average = values => values.length ? mul(values.reduce(add, [ 0, 0, 0 ]), 1 / values.length) : [ 0, 0, 0 ];
const cross = (a, b) => [ a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0] ];
const cloneInput = input => input instanceof TopologyMesh ? input.clone() : input.clone ? input.clone() : input;
const topology = (input, options = {}) => input instanceof TopologyMesh ? input : TopologyMesh.fromGeometry(input, options);

function vertexNormals(mesh) {
    const normals = mesh.vertices.map(() => [ 0, 0, 0 ]);
    for (const face of mesh.faces) if (!face.deleted) {
        const loop = mesh.faceVertices(face.id), p0 = mesh.vertices[loop[0]].position;
        let normal = [ 0, 0, 0 ];
        for (let i = 1; i + 1 < loop.length; i++) normal = add(normal, cross(sub(mesh.vertices[loop[i]].position, p0), sub(mesh.vertices[loop[i + 1]].position, p0)));
        loop.forEach(id => { normals[id] = add(normals[id], normal); });
    }
    return normals.map(normalize);
}

class ModelingModifier {
    constructor(type, options = {}) { this.type = type; this.enabled = options.enabled !== false; this.name = options.name || type; this.options = { ...options }; delete this.options.enabled; delete this.options.name; }
    evaluate(input) { return cloneInput(input); }
    toJSON() { return { type: this.type, enabled: this.enabled, name: this.name, options: { ...this.options } }; }
}

class CatmullClarkModifier extends ModelingModifier {
    constructor(options = {}) { super("catmullClark", options); this.levels = Math.max(0, Math.floor(options.levels ?? 1)); this.boundary = options.boundary || "crease"; }
    evaluate(input, context = {}) {
        let mesh = topology(input, { weldTolerance: this.options.weldTolerance ?? 1e-7 });
        const levels = context.preview && this.options.previewLevels !== undefined ? this.options.previewLevels : this.levels;
        for (let level = 0; level < levels; level++) mesh = this.step(mesh);
        return mesh;
    }
    step(mesh) {
        const output = new TopologyMesh({ userData: mesh.userData });
        const facePoints = mesh.faces.map(face => face.deleted ? null : average(mesh.faceVertices(face.id).map(id => mesh.vertices[id].position)));
        const edgePoints = mesh.edges.map(edge => {
            if (edge.deleted) return null;
            const [ a, b ] = edge.vertices.map(id => mesh.vertices[id].position), midpoint = mix(a, b, .5), faces = mesh.edgeFaces(edge.id);
            if (faces.length !== 2) return midpoint;
            const smooth = mul(add(add(a, b), add(facePoints[faces[0]], facePoints[faces[1]])), .25);
            return mix(smooth, midpoint, edge.crease);
        });
        const vertexPoints = mesh.vertices.map(vertex => {
            if (vertex.deleted) return null;
            const edgeIds = mesh.vertexEdges(vertex.id), faceIds = mesh.vertexFaces(vertex.id), p = vertex.position;
            const sharpEdges = edgeIds.filter(id => mesh.edges[id].boundary || mesh.edges[id].crease > 0);
            const sharpNeighbors = sharpEdges.map(id => { const e = mesh.edges[id]; return mesh.vertices[e.vertices[0] === vertex.id ? e.vertices[1] : e.vertices[0]].position; });
            let creasePoint = p;
            if (sharpNeighbors.length >= 3) creasePoint = p;
            else if (sharpNeighbors.length === 2) creasePoint = mul(add(mul(p, 6), add(sharpNeighbors[0], sharpNeighbors[1])), 1 / 8);
            const n = Math.max(1, faceIds.length), f = average(faceIds.map(id => facePoints[id])), r = average(edgeIds.map(id => { const e = mesh.edges[id]; return mix(mesh.vertices[e.vertices[0]].position, mesh.vertices[e.vertices[1]].position, .5); }));
            const smooth = mul(add(add(f, mul(r, 2)), mul(p, n - 3)), 1 / n);
            if (sharpNeighbors.length >= 2) {
                const weight = sharpEdges.reduce((sum, id) => sum + (mesh.edges[id].boundary ? 1 : mesh.edges[id].crease), 0) / sharpEdges.length;
                return mix(smooth, creasePoint, Math.min(1, weight));
            }
            return smooth;
        });
        const vertexMap = vertexPoints.map((point, id) => point ? output.addVertex(point, mesh.vertices[id].attributes) : -1);
        const edgeMap = edgePoints.map((point, id) => point ? output.addVertex(point, { ...interpolateAttributes(mesh.edges[id].vertices.map(vertex => mesh.vertices[vertex].attributes), [ .5, .5 ]), subdivisionRole: [ 1 ] }) : -1);
        const faceMap = facePoints.map((point, id) => { if (!point) return -1; const vertices = mesh.faceVertices(id); return output.addVertex(point, { ...interpolateAttributes(vertices.map(vertex => mesh.vertices[vertex].attributes), vertices.map(() => 1 / vertices.length)), subdivisionRole: [ 2 ] }); });
        for (const face of mesh.faces) if (!face.deleted) {
            const halfEdges = mesh.faceHalfEdges(face.id);
            for (const halfEdgeId of halfEdges) {
                const h = mesh.halfEdges[halfEdgeId], previous = mesh.halfEdges[h.prev];
                const id = output.addFace([ vertexMap[h.vertex], edgeMap[h.edge], faceMap[face.id], edgeMap[previous.edge] ], { materialIndex: face.materialIndex, attributes: face.attributes });
                const newEdges = output.faceHalfEdges(id).map(x => output.halfEdges[x].edge);
                output.edges[newEdges[0]].crease = mesh.edges[h.edge].crease;
                output.edges[newEdges[3]].crease = mesh.edges[previous.edge].crease;
            }
        }
        return output;
    }
}

class SolidifyModifier extends ModelingModifier {
    constructor(options = {}) { super("solidify", options); this.thickness = +(options.thickness ?? .1); this.offset = Math.max(-1, Math.min(1, +(options.offset ?? 0))); }
    evaluate(input) {
        const mesh = topology(input), normals = vertexNormals(mesh), output = new TopologyMesh({ userData: mesh.userData });
        const outer = [], inner = [], outerDistance = this.thickness * (.5 + this.offset * .5), innerDistance = this.thickness * (.5 - this.offset * .5);
        mesh.vertices.forEach((vertex, id) => { outer[id] = output.addVertex(add(vertex.position, mul(normals[id], outerDistance)), vertex.attributes); inner[id] = output.addVertex(sub(vertex.position, mul(normals[id], innerDistance)), vertex.attributes); });
        for (const face of mesh.faces) if (!face.deleted) { const loop = mesh.faceVertices(face.id); output.addFace(loop.map(id => outer[id]), { materialIndex: face.materialIndex }); output.addFace(loop.slice().reverse().map(id => inner[id]), { materialIndex: this.options.innerMaterialIndex ?? face.materialIndex }); }
        for (const edge of mesh.edges) if (!edge.deleted && (edge.boundary || this.options.rimAllEdges)) {
            const [ a, b ] = edge.vertices; output.addFace([ outer[a], inner[a], inner[b], outer[b] ], { materialIndex: this.options.rimMaterialIndex ?? 0 });
        }
        return output;
    }
}

class MirrorModifier extends ModelingModifier {
    constructor(options = {}) { super("mirror", options); this.axes = options.axes || [ options.axis || "x" ]; }
    evaluate(input) {
        let source = topology(input); const axes = Array.isArray(this.axes) ? this.axes : [ this.axes ];
        if (this.options.bisect) for (const axisName of axes) { const axis = axisName === "y" || axisName === 1 ? 1 : axisName === "z" || axisName === 2 ? 2 : 0, origin = Array.isArray(this.options.origin) ? (+this.options.origin[axis] || 0) : (+this.options.origin || 0); source = clipTopologyPlane(source, axis, origin, this.options.keepNegative ? -1 : 1); }
        let copies = [ source ];
        for (const axisName of axes) {
            const axis = axisName === "y" || axisName === 1 ? 1 : axisName === "z" || axisName === 2 ? 2 : 0, origin = Array.isArray(this.options.origin) ? (+this.options.origin[axis] || 0) : (+this.options.origin || 0);
            copies = copies.concat(copies.map(mesh => {
                const reflected = new TopologyMesh({ userData: mesh.userData });
                mesh.vertices.forEach(vertex => { const p = vertex.position.slice(); p[axis] = origin * 2 - p[axis]; reflected.addVertex(p, vertex.attributes); });
                mesh.faces.forEach(face => { if (!face.deleted) reflected.addFace(mesh.faceVertices(face.id).slice().reverse(), { materialIndex: face.materialIndex }); }); return reflected;
            }));
        }
        const output = mergeTopology(copies); return this.options.merge === false ? output : output.weld(this.options.mergeThreshold ?? 1e-6);
    }
}

function clipTopologyPlane(mesh, axis, origin, sign = 1) {
    const output = new TopologyMesh({ userData: mesh.userData }), cache = new Map(), vertexFor = (position, sourceId = -1) => { const key = position.map(value => Math.round(value * 1e9)).join(":"); let id = cache.get(key); if (id === undefined) { id = output.addVertex(position, sourceId >= 0 ? mesh.vertices[sourceId].attributes : {}); cache.set(key, id); } return id; };
    for (const face of mesh.faces) if (!face.deleted) {
        let polygon = mesh.faceVertices(face.id).map(id => ({ position: mesh.vertices[id].position.slice(), sourceId: id })), clipped = [];
        for (let i = 0; i < polygon.length; i++) { const current = polygon[i], next = polygon[(i + 1) % polygon.length], dc = (current.position[axis] - origin) * sign, dn = (next.position[axis] - origin) * sign, currentInside = dc >= -1e-9, nextInside = dn >= -1e-9; if (currentInside) clipped.push(current); if (currentInside !== nextInside) { const t = dc / (dc - dn), position = current.position.map((value, component) => value + (next.position[component] - value) * t); position[axis] = origin; clipped.push({ position, sourceId: -1 }); } }
        if (clipped.length >= 3) output.addFace(clipped.map(item => vertexFor(item.position, item.sourceId)), { materialIndex: face.materialIndex });
    }
    return output.weld(1e-9);
}

function transformPoint(point, matrix) { const v = new Vector3(...point).applyMatrix4(matrix); return [ v.x, v.y, v.z ]; }
function mergeTopology(meshes) {
    const output = new TopologyMesh();
    for (const mesh of meshes) { const map = new Map(); mesh.vertices.forEach(v => { if (!v.deleted) map.set(v.id, output.addVertex(v.position, v.attributes)); }); mesh.faces.forEach(f => { if (!f.deleted) output.addFace(mesh.faceVertices(f.id).map(id => map.get(id)), { materialIndex: f.materialIndex }); }); }
    return output;
}

class ArrayModifier extends ModelingModifier {
    constructor(options = {}) { super("array", options); this.count = Math.max(1, Math.floor(options.count ?? 2)); }
    evaluate(input) {
        const source = topology(input), copies = [], offset = this.options.offset || [ 1, 0, 0 ], scaleStep = this.options.scaleStep || [ 1, 1, 1 ], rotationStep = this.options.rotationStep || [ 0, 0, 0 ];
        const offsetLength = Math.hypot(offset[0] || 0, offset[1] || 0, offset[2] || 0) || 1, count = this.options.fitLength > 0 ? Math.max(1, Math.floor(this.options.fitLength / offsetLength) + 1) : this.count;
        for (let i = 0; i < count; i++) {
            const mesh = source.clone(), matrix = new Matrix4();
            if (this.options.path) {
                const t = count === 1 ? 0 : i / (count - 1), path = this.options.path, target = new Vector3(), point = path.getPointAt ? path.getPointAt(t, target) : path.getPoint(t, target), tangentValue = path.getTangentAt ? path.getTangentAt(t, new Vector3()) : path.getTangent ? path.getTangent(t, new Vector3()) : new Vector3(1, 0, 0), tangent = [ tangentValue.x, tangentValue.y, tangentValue.z ], tangentLength = Math.hypot(...tangent) || 1, tx = tangent.map(value => value / tangentLength), up = this.options.up || [ 0, 1, 0 ], binormal = normalize([ tx[1] * up[2] - tx[2] * up[1], tx[2] * up[0] - tx[0] * up[2], tx[0] * up[1] - tx[1] * up[0] ]), normal = [ binormal[1] * tx[2] - binormal[2] * tx[1], binormal[2] * tx[0] - binormal[0] * tx[2], binormal[0] * tx[1] - binormal[1] * tx[0] ], origin = this.options.origin || [ 0, 0, 0 ];
                mesh.vertices.forEach(vertex => { const local = vertex.position.map((value, axis) => value - (origin[axis] || 0)); vertex.position = [ point.x + tx[0] * local[0] + normal[0] * local[1] + binormal[0] * local[2], point.y + tx[1] * local[0] + normal[1] * local[1] + binormal[1] * local[2], point.z + tx[2] * local[0] + normal[2] * local[1] + binormal[2] * local[2] ]; }); copies.push(mesh); continue;
            }
            if (this.options.radial) {
                const axis = this.options.radial.axis || "y", angle = (this.options.radial.angle ?? Math.PI * 2) * i / count, radius = +(this.options.radial.radius || 0);
                if (axis === "x") matrix.makeRotationX(angle); else if (axis === "z") matrix.makeRotationZ(angle); else matrix.makeRotationY(angle);
                const translation = new Matrix4().makeTranslation(axis === "x" ? 0 : radius, axis === "y" ? 0 : radius, axis === "z" ? 0 : 0); matrix.multiply(translation);
            } else {
                const sx = Math.pow(scaleStep[0] ?? 1, i), sy = Math.pow(scaleStep[1] ?? 1, i), sz = Math.pow(scaleStep[2] ?? 1, i);
                matrix.makeTranslation((offset[0] || 0) * i, (offset[1] || 0) * i, (offset[2] || 0) * i);
                const rotation = new Matrix4().makeRotationX((rotationStep[0] || 0) * i).multiply(new Matrix4().makeRotationY((rotationStep[1] || 0) * i)).multiply(new Matrix4().makeRotationZ((rotationStep[2] || 0) * i));
                matrix.multiply(rotation).multiply(new Matrix4().makeScale(sx, sy, sz));
            }
            mesh.vertices.forEach(v => { v.position = transformPoint(v.position, matrix); }); copies.push(mesh);
        }
        const result = mergeTopology(copies); return this.options.merge ? result.weld(this.options.mergeThreshold ?? 1e-6) : result;
    }
}

class BevelModifier extends ModelingModifier {
    constructor(options = {}) { super("bevel", options); this.width = Math.max(0, +(options.width ?? .05)); this.segments = Math.max(1, Math.floor(options.segments ?? 1)); }
    evaluate(input) { return this.bevelStep(topology(input), this.width); }
    bevelStep(mesh, width) {
        const output = new TopologyMesh({ userData: mesh.userData }), corners = new Map(), cornerExtras = new Map(), selected = edge => {
            if (typeof this.options.select === "function") return !!this.options.select(edge, mesh);
            const weight = this.options.useWeights === false ? 1 : edge.bevelWeight || (this.options.weighted ? 0 : 1); return weight > 0;
        };
        for (const face of mesh.faces) if (!face.deleted) {
            const loop = mesh.faceVertices(face.id), faceCorners = [];
            for (let i = 0; i < loop.length; i++) {
                const id = loop[i], p = mesh.vertices[id].position, previous = mesh.vertices[loop[(i + loop.length - 1) % loop.length]].position, next = mesh.vertices[loop[(i + 1) % loop.length]].position;
                const previousEdge = mesh.edges[mesh._edgeMap.get(edgeKey(id, loop[(i + loop.length - 1) % loop.length]))], nextEdge = mesh.edges[mesh._edgeMap.get(edgeKey(id, loop[(i + 1) % loop.length]))];
                const previousWidth = selected(previousEdge) ? width * (previousEdge.bevelWeight || 1) : 0, nextWidth = selected(nextEdge) ? width * (nextEdge.bevelWeight || 1) : 0;
                const point = add(p, add(mul(normalize(sub(previous, p)), Math.min(previousWidth, length(sub(previous, p)) * .45)), mul(normalize(sub(next, p)), Math.min(nextWidth, length(sub(next, p)) * .45))));
                const corner = output.addVertex(point, mesh.vertices[id].attributes); faceCorners.push(corner); corners.set(`${face.id}:${id}`, corner);
            }
            output.addFace(faceCorners, { materialIndex: face.materialIndex });
        }
        for (const edge of mesh.edges) if (!edge.deleted && selected(edge)) {
            const faces = mesh.edgeFaces(edge.id), [ a, b ] = edge.vertices;
            if (faces.length === 2) {
                const rows = [];
                for (let segment = 0; segment <= this.segments; segment++) {
                    const t = segment / this.segments;
                    if (segment === 0) rows.push([ corners.get(`${faces[0]}:${a}`), corners.get(`${faces[0]}:${b}`) ]);
                    else if (segment === this.segments) rows.push([ corners.get(`${faces[1]}:${a}`), corners.get(`${faces[1]}:${b}`) ]);
                    else {
                        const profile = typeof this.options.profile === "function" ? this.options.profile(t) : Math.sin(Math.PI * t) * (this.options.profile ?? .25);
                        rows.push([ a, b ].map(vertexId => {
                            const side0 = output.vertices[corners.get(`${faces[0]}:${vertexId}`)].position, side1 = output.vertices[corners.get(`${faces[1]}:${vertexId}`)].position, linear = mix(side0, side1, t), target = mesh.vertices[vertexId].position;
                            const id = output.addVertex(mix(linear, target, Math.max(0, Math.min(1, profile))), mesh.vertices[vertexId].attributes);
                            if (!cornerExtras.has(vertexId)) cornerExtras.set(vertexId, []); cornerExtras.get(vertexId).push(id); return id;
                        }));
                    }
                }
                for (let segment = 0; segment < this.segments; segment++) output.addFace([ rows[segment][0], rows[segment][1], rows[segment + 1][1], rows[segment + 1][0] ], { materialIndex: this.options.materialIndex ?? 0 });
            } else if (faces.length === 1 && this.options.capBoundaries !== false) output.addFace([ corners.get(`${faces[0]}:${a}`), corners.get(`${faces[0]}:${b}`), output.addVertex(mesh.vertices[b].position, mesh.vertices[b].attributes), output.addVertex(mesh.vertices[a].position, mesh.vertices[a].attributes) ], { materialIndex: this.options.materialIndex ?? 0 });
        }
        if (this.options.capCorners !== false) {
            const loops = output.boundaryLoops();
            for (const loop of loops) if (loop.length >= 3) output.addFace(loop.slice().reverse(), { materialIndex: this.options.materialIndex ?? 0 });
        }
        return output.weld(1e-9);
    }
}

function orderAroundVertex(mesh, ids, center) {
    const normal = normalize(ids.map(id => sub(mesh.vertices[id].position, center)).reduce((n, p, i, a) => add(n, cross(p, a[(i + 1) % a.length])), [ 0, 0, 0 ]));
    const u = normalize(sub(mesh.vertices[ids[0]].position, center)), v = cross(normal, u);
    return ids.slice().sort((a, b) => { const pa = sub(mesh.vertices[a].position, center), pb = sub(mesh.vertices[b].position, center); return Math.atan2(pa[0] * v[0] + pa[1] * v[1] + pa[2] * v[2], pa[0] * u[0] + pa[1] * u[1] + pa[2] * u[2]) - Math.atan2(pb[0] * v[0] + pb[1] * v[1] + pb[2] * v[2], pb[0] * u[0] + pb[1] * u[1] + pb[2] * u[2]); });
}

const modifierTypes = { catmullClark: CatmullClarkModifier, subdivisionSurface: CatmullClarkModifier, bevel: BevelModifier, solidify: SolidifyModifier, mirror: MirrorModifier, array: ArrayModifier };

class ModifierStack {
    constructor(modifiers = [], options = {}) { this.modifiers = []; this.cache = new Map(); this.revision = 0; this.output = options.output || "geometry"; modifiers.forEach(modifier => this.add(modifier)); }
    add(modifier, index = this.modifiers.length) { const instance = modifier instanceof ModelingModifier ? modifier : ModifierStack.create(modifier); this.modifiers.splice(index, 0, instance); this.invalidate(index); return instance; }
    remove(index) { const [ removed ] = this.modifiers.splice(index, 1); this.invalidate(index); return removed; }
    move(from, to) { const [ modifier ] = this.modifiers.splice(from, 1); this.modifiers.splice(to, 0, modifier); this.invalidate(Math.min(from, to)); return this; }
    invalidate(from = 0) { for (const key of Array.from(this.cache.keys())) if (key >= from) this.cache.delete(key); this.revision++; return this; }
    evaluate(input, context = {}) {
        let value = input, signature = `${input.id ?? "topology"}:${input.version ?? input.revision ?? 0}`;
        for (let i = 0; i < this.modifiers.length; i++) {
            const modifier = this.modifiers[i]; if (!modifier.enabled || context.render === false && modifier.options.viewport === false || context.render && modifier.options.render === false) continue;
            const key = `${signature}:${JSON.stringify(modifier.toJSON())}:${context.preview ? "preview" : "final"}`, cached = this.cache.get(i);
            if (cached?.key === key) value = cached.value.clone(); else { value = modifier.evaluate(value, context); this.cache.set(i, { key, value: value.clone() }); }
            signature = `${key}:${value.revision ?? value.id ?? i}`;
        }
        if ((context.output || this.output) === "topology") return topology(value); return value instanceof TopologyMesh ? value.toGeometry(context.geometryOptions) : value;
    }
    toJSON() { return { type: "ModifierStack", version: 1, output: this.output, modifiers: this.modifiers.map(modifier => modifier.toJSON()) }; }
    static fromJSON(data) { return new ModifierStack((data.modifiers || []).map(ModifierStack.create), { output: data.output }); }
    static create(specification) { if (specification instanceof ModelingModifier) return specification; const Type = modifierTypes[specification.type]; if (!Type) throw new Error(`Unknown modeling modifier ${specification.type}`); const modifier = new Type(specification.options || specification); if (specification.enabled === false) modifier.enabled = false; if (specification.name) modifier.name = specification.name; return modifier; }
    static register(type, ModifierType) { if (typeof ModifierType !== "function") throw new TypeError("Modifier type must be a constructor"); modifierTypes[String(type)] = ModifierType; return this; }
    static unregister(type) { type = String(type); if (!(type in modifierTypes)) return false; delete modifierTypes[type]; return true; }
    static resolve(type) { return modifierTypes[String(type)] || null; }
    static registeredTypes() { return Object.keys(modifierTypes).sort(); }
}

export { ModelingModifier, ModifierStack, CatmullClarkModifier, BevelModifier, SolidifyModifier, MirrorModifier, ArrayModifier, mergeTopology, vertexNormals };
