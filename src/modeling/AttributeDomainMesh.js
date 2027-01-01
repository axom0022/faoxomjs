import { Geometry } from "../geometries/Geometry.js";
import { TopologyMesh, topologyTriangulateLoop } from "./TopologyMesh.js";
import { TopologyEditor } from "./TopologyEditing.js";

const DOMAINS = Object.freeze([ "point", "edge", "face", "corner", "instance" ]);
const cloneValue = value => Array.isArray(value) || ArrayBuffer.isView(value) ? Array.from(value) : value && typeof value === "object" ? structuredClone(value) : value;
const keyOf = (domain, name) => `${domain}:${name}`;

function defaultValue(definition) {
    if ("default" in definition) return cloneValue(definition.default);
    if (definition.itemSize > 1) return new Array(definition.itemSize).fill(0);
    if (definition.type === "string") return "";
    if (definition.type === "bool") return false;
    return 0;
}
function normalizeValue(value, definition) {
    const size = definition.itemSize, type = definition.type;
    let result = size === 1 ? value : Array.from(value || []);
    if (size > 1 && result.length !== size) throw new RangeError(`${definition.domain}:${definition.name} requires ${size} components`);
    const convert = item => {
        if (type === "string") return String(item);
        if (type === "bool") return !!item;
        const number = Number(item); if (!Number.isFinite(number)) throw new TypeError(`${definition.domain}:${definition.name} rejects non-finite values`);
        if (type === "int") return Math.trunc(number);
        if (type === "uint") return Math.max(0, Math.trunc(number));
        return number;
    };
    result = size === 1 ? convert(result) : result.map(convert);
    if (definition.normalized && size > 1) { const length = Math.hypot(...result); if (length > 0) result = result.map(component => component / length); }
    return result;
}
function interpolateValue(values, weights, definition) {
    const available = values.map((value, index) => ({ value, weight: Number(weights[index] || 0), index })).filter(sample => sample.value !== undefined);
    if (!available.length) return defaultValue(definition);
    if (definition.interpolation === "nearest" || definition.interpolation === "discrete" || definition.type === "string" || definition.type === "bool") return cloneValue(available.sort((a, b) => b.weight - a.weight || a.index - b.index)[0].value);
    const size = definition.itemSize, output = new Array(size).fill(0), total = available.reduce((sum, sample) => sum + sample.weight, 0) || 1;
    for (const sample of available) { const source = size === 1 ? [ sample.value ] : sample.value; for (let component = 0; component < size; component++) output[component] += Number(source[component] || 0) * sample.weight / total; }
    let value = size === 1 ? output[0] : output;
    if (definition.interpolation === "normalized" && size > 1) { const length = Math.hypot(...value); if (length > 0) value = value.map(component => component / length); }
    return normalizeValue(value, definition);
}

class AttributeDefinition {
    constructor(name, options = {}) {
        this.name = String(name); this.domain = String(options.domain || "point");
        if (!DOMAINS.includes(this.domain)) throw new Error(`Unknown attribute domain: ${this.domain}`);
        this.type = String(options.type || "float"); if (![ "float", "int", "uint", "bool", "string" ].includes(this.type)) throw new Error(`Unknown attribute type: ${this.type}`);
        this.itemSize = Math.max(1, Number(options.itemSize || (Array.isArray(options.default) ? options.default.length : 1)) | 0);
        this.interpolation = String(options.interpolation || (this.type === "float" ? "linear" : "nearest"));
        if (![ "linear", "normalized", "nearest", "discrete" ].includes(this.interpolation)) throw new Error(`Unknown interpolation: ${this.interpolation}`);
        this.normalized = options.normalized === true; this.required = options.required !== false; this.outputName = String(options.outputName || this.name); this.default = normalizeValue(defaultValue({ ...options, itemSize: this.itemSize, type: this.type, domain: this.domain, name: this.name }), this);
        Object.freeze(this.default); Object.freeze(this);
    }
}

class AttributeDomainMesh {
    constructor(mesh = new TopologyMesh(), options = {}) {
        if (!(mesh instanceof TopologyMesh)) throw new TypeError("AttributeDomainMesh requires a TopologyMesh");
        this.mesh = mesh; this.definitions = new Map(); this.instances = Array.from(options.instances || [], value => ({ attributes: { ...(value.attributes || {}) }, transform: value.transform ? Array.from(value.transform) : null })); this.revision = 0;
        for (const definition of options.definitions || []) this.define(definition.name, definition);
        this.revision = Number(options.revision ?? this.revision);
    }
    define(name, options = {}) {
        const definition = options instanceof AttributeDefinition ? options : new AttributeDefinition(name, options), key = keyOf(definition.domain, definition.name);
        const existing = this.definitions.get(key); if (existing && JSON.stringify(existing) !== JSON.stringify(definition)) throw new Error(`Attribute definition conflict: ${key}`);
        this.definitions.set(key, definition); this.ensure(definition.domain, definition.name); this.revision++; return this;
    }
    definition(domain, name) { const definition = this.definitions.get(keyOf(domain, name)); if (!definition) throw new Error(`Unknown attribute: ${domain}:${name}`); return definition; }
    elements(domain) {
        if (domain === "point") return this.mesh.vertices.filter(element => !element.deleted);
        if (domain === "edge") return this.mesh.edges.filter(element => !element.deleted);
        if (domain === "face") return this.mesh.faces.filter(element => !element.deleted);
        if (domain === "corner") return this.mesh.halfEdges.filter(element => !element.deleted);
        if (domain === "instance") return this.instances;
        throw new Error(`Unknown attribute domain: ${domain}`);
    }
    storage(domain, id) {
        if (domain === "point") return this.mesh.vertices[id]?.attributes;
        if (domain === "edge") return this.mesh.edges[id]?.attributes;
        if (domain === "face") return this.mesh.faces[id]?.attributes;
        if (domain === "corner") return this.mesh.halfEdges[id]?.cornerAttributes;
        if (domain === "instance") return this.instances[id]?.attributes;
    }
    ensure(domain, name) { const definition = this.definition(domain, name); for (const element of this.elements(domain)) { const storage = this.storage(domain, element.id ?? this.instances.indexOf(element)); if (!(name in storage)) storage[name] = cloneValue(definition.default); } return this; }
    get(domain, name, id) { const definition = this.definition(domain, name), storage = this.storage(domain, id); if (!storage) throw new RangeError(`Unknown ${domain} element ${id}`); return cloneValue(storage[name] ?? definition.default); }
    set(domain, name, id, value) { const definition = this.definition(domain, name), storage = this.storage(domain, id); if (!storage) throw new RangeError(`Unknown ${domain} element ${id}`); storage[name] = normalizeValue(value, definition); this.revision++; return this; }
    interpolate(domain, name, values, weights) { return interpolateValue(values, weights, this.definition(domain, name)); }
    addInstance(attributes = {}, transform = null) { const id = this.instances.length; this.instances.push({ attributes: {}, transform: transform ? Array.from(transform) : null }); for (const definition of this.definitions.values()) if (definition.domain === "instance") this.instances[id].attributes[definition.name] = normalizeValue(attributes[definition.name] ?? definition.default, definition); this.revision++; return id; }
    validate() {
        const errors = [], counts = {};
        for (const definition of this.definitions.values()) {
            const elements = this.elements(definition.domain); counts[definition.domain] = elements.length;
            for (const element of elements) { const id = element.id ?? this.instances.indexOf(element), storage = this.storage(definition.domain, id); if (!(definition.name in storage)) { if (definition.required) errors.push(`${definition.domain}:${id} missing ${definition.name}`); continue; } try { normalizeValue(storage[definition.name], definition); } catch (error) { errors.push(`${definition.domain}:${id} ${definition.name}: ${error.message}`); } }
        }
        const topology = this.mesh.validate({ allowNonManifold: true }); errors.push(...topology.errors.map(error => `topology: ${error}`));
        return { valid: errors.length === 0, errors, topology, definitions: this.definitions.size, counts };
    }
    clone() { return new AttributeDomainMesh(this.mesh.clone(), { definitions: [...this.definitions.values()], instances: structuredClone(this.instances), revision: this.revision }); }
    edit(operation) {
        const editor = new TopologyEditor(this.mesh); const result = operation(editor) || editor; const mesh = result instanceof TopologyEditor ? result.result() : result;
        if (!(mesh instanceof TopologyMesh)) throw new TypeError("Attribute-domain edit must return a TopologyEditor or TopologyMesh");
        const output = new AttributeDomainMesh(mesh, { definitions: [...this.definitions.values()], instances: structuredClone(this.instances), revision: this.revision + 1 });
        const validation = output.validate(); if (!validation.valid) throw new Error(`Attribute-domain edit failed: ${validation.errors.join("; ")}`); return output;
    }
    execute(method, ...arguments_) { return this.edit(editor => { if (typeof editor[method] !== "function") throw new Error(`Unknown topology operation: ${method}`); editor[method](...arguments_); return editor; }); }
    toGeometry(options = {}) {
        const geometry = new Geometry(), positions = [], indices = [], values = new Map(), materials = [];
        const exported = [...this.definitions.values()].filter(definition => [ "point", "corner" ].includes(definition.domain) && definition.type !== "string" && definition.type !== "bool");
        for (const definition of exported) if (!values.has(definition.outputName) || definition.domain === "corner") values.set(definition.outputName, { definition, data: [] });
        let outputIndex = 0;
        for (const face of this.mesh.faces) if (!face.deleted) {
            const loop = this.mesh.faceVertices(face.id), halfEdges = this.mesh.faceHalfEdges(face.id), cornerByVertex = new Map(loop.map((vertex, index) => [ vertex, halfEdges[index] ])), triangles = topologyTriangulateLoop(loop, this.mesh.vertices);
            for (const triangle of triangles) {
                for (const vertexId of triangle) {
                    const vertex = this.mesh.vertices[vertexId], halfEdgeId = cornerByVertex.get(vertexId); positions.push(...vertex.position); indices.push(outputIndex++);
                    for (const entry of values.values()) { const definition = entry.definition, source = definition.domain === "corner" ? this.mesh.halfEdges[halfEdgeId].cornerAttributes : vertex.attributes, value = source[definition.name] ?? definition.default; if (definition.itemSize === 1) entry.data.push(Number(value)); else entry.data.push(...value); }
                }
                materials.push(face.materialIndex);
            }
        }
        geometry.setAttribute("position", options.float64Positions ? new Float64Array(positions) : new Float32Array(positions), 3).setIndex(indices);
        for (const [name, entry] of values) geometry.setAttribute(name, new Float32Array(entry.data), entry.definition.itemSize, entry.definition.normalized);
        if (materials.length) { let start = 0, material = materials[0]; for (let index = 1; index <= materials.length; index++) if (materials[index] !== material) { geometry.addGroup(start * 3, (index - start) * 3, material); start = index; material = materials[index]; } }
        if (!geometry.attributes.normal && options.normals !== false) geometry.computeVertexNormals(); geometry.computeBounds(); geometry.userData = { ...this.mesh.userData, attributeDomains: this.manifest() }; return geometry;
    }
    manifest() { return { format: "faoxom-attribute-domain-mesh-1", revision: this.revision, definitions: [...this.definitions.values()].map(definition => ({ ...definition, default: cloneValue(definition.default) })).sort((a, b) => keyOf(a.domain, a.name).localeCompare(keyOf(b.domain, b.name))), instances: this.instances.length }; }
    toJSON() {
        const activeVertices = this.mesh.vertices.filter(vertex => !vertex.deleted), remap = new Map(activeVertices.map((vertex, index) => [ vertex.id, index ]));
        const vertices = activeVertices.map(vertex => ({ position: vertex.position.slice(), attributes: structuredClone(vertex.attributes) }));
        const edges = this.mesh.edges.filter(edge => !edge.deleted).map(edge => { const halfEdge = this.mesh.halfEdges[edge.halfEdge]; return { vertices: [ remap.get(halfEdge.vertex), remap.get(this.mesh.halfEdges[halfEdge.next].vertex) ].sort((a, b) => a - b), attributes: structuredClone(edge.attributes) }; }).sort((a, b) => a.vertices[0] - b.vertices[0] || a.vertices[1] - b.vertices[1]);
        const faces = this.mesh.faces.filter(face => !face.deleted).map(face => ({ indices: this.mesh.faceVertices(face.id).map(id => remap.get(id)), materialIndex: face.materialIndex, attributes: structuredClone(face.attributes), cornerAttributes: this.mesh.faceHalfEdges(face.id).map(id => structuredClone(this.mesh.halfEdges[id].cornerAttributes)) }));
        return { format: "faoxom-attribute-domain-mesh-1", revision: this.revision, userData: structuredClone(this.mesh.userData), definitions: this.manifest().definitions, vertices, edges, faces, instances: structuredClone(this.instances) };
    }
    serialize() {
        const canonical = value => Array.isArray(value) ? `[${value.map(canonical).join(",")}]` : value && typeof value === "object" ? `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}` : JSON.stringify(value);
        return canonical(this.toJSON());
    }
    report() { return { ...this.validate(), revision: this.revision, instances: this.instances.length, manifest: this.manifest() }; }
    static fromJSON(data) {
        if (!data || data.format !== "faoxom-attribute-domain-mesh-1") throw new Error(`Unsupported attribute-domain mesh format: ${data?.format}`);
        const topology = new TopologyMesh({ userData: data.userData });
        for (const vertex of data.vertices || []) topology.addVertex(vertex.position, vertex.attributes);
        for (const face of data.faces || []) topology.addFace(face.indices, { materialIndex: face.materialIndex, attributes: face.attributes, cornerAttributes: face.cornerAttributes });
        const edgeAttributes = new Map((data.edges || []).map(edge => [ edge.vertices.slice().sort((a, b) => a - b).join(":"), edge.attributes || {} ]));
        for (const edge of topology.edges) { const halfEdge = topology.halfEdges[edge.halfEdge], key = [ halfEdge.vertex, topology.halfEdges[halfEdge.next].vertex ].sort((a, b) => a - b).join(":"); Object.assign(edge.attributes, structuredClone(edgeAttributes.get(key) || {})); }
        const output = new AttributeDomainMesh(topology, { definitions: data.definitions || [], instances: data.instances || [], revision: data.revision || 0 }), validation = output.validate();
        if (!validation.valid) throw new Error(`Invalid serialized attribute-domain mesh: ${validation.errors.join("; ")}`); return output;
    }
    static deserialize(serialized) { return AttributeDomainMesh.fromJSON(typeof serialized === "string" ? JSON.parse(serialized) : serialized); }
    static fromGeometry(input, options = {}) {
        const geometry = input.geometry || input, position = geometry.attributes?.position; if (!position) throw new TypeError("AttributeDomainMesh.fromGeometry requires positions");
        const cornerDomains = new Set(options.cornerAttributes || [ "uv", "uv1", "uv2" ]), topology = new TopologyMesh({ userData: geometry.userData }), definitions = [];
        for (const [name, attribute] of Object.entries(geometry.attributes || {})) if (name !== "position") definitions.push(new AttributeDefinition(name, { domain: cornerDomains.has(name) ? "corner" : "point", itemSize: attribute.itemSize, normalized: attribute.normalized, type: "float", interpolation: name === "normal" || name === "tangent" ? "normalized" : "linear" }));
        for (let index = 0; index < position.count; index++) { const attributes = {}; for (const definition of definitions) if (definition.domain === "point") { const attribute = geometry.attributes[definition.name], value = Array.from({ length: attribute.itemSize }, (_, component) => attribute.array[index * attribute.itemSize + component]); attributes[definition.name] = attribute.itemSize === 1 ? value[0] : value; } topology.addVertex([ position.getX(index), position.getY(index), position.getZ(index) ], attributes); }
        const indices = geometry.index ? Array.from(geometry.index) : Array.from({ length: position.count }, (_, index) => index);
        for (let offset = 0; offset + 2 < indices.length; offset += 3) { let materialIndex = 0; for (const group of geometry.groups || []) if (offset >= group.start && offset < group.start + group.count) { materialIndex = group.materialIndex || 0; break; } const triangle = indices.slice(offset, offset + 3), corners = triangle.map(vertexId => { const attributes = {}; for (const definition of definitions) if (definition.domain === "corner") { const attribute = geometry.attributes[definition.name], value = Array.from({ length: attribute.itemSize }, (_, component) => attribute.array[vertexId * attribute.itemSize + component]); attributes[definition.name] = attribute.itemSize === 1 ? value[0] : value; } return attributes; }); topology.addFace(triangle, { materialIndex, cornerAttributes: corners }); }
        return new AttributeDomainMesh(topology, { definitions });
    }
}

export { AttributeDefinition, AttributeDomainMesh, DOMAINS, interpolateValue };
