import { TopologyMesh, edgeKey } from "./TopologyMesh.js";
import { MeshRepair, TopologyDiagnostics, robustarea } from "./TopologyRobustness.js";
import { ModelingModifier, ModifierStack } from "./Modifiers.js";
import { TopologyEditor } from "./TopologyEditing.js";

const finite3 = point => point && point.length >= 3 && Number.isFinite(Number(point[0])) && Number.isFinite(Number(point[1])) && Number.isFinite(Number(point[2]));
const cloneAttributes = attributes => Object.fromEntries(Object.entries(attributes || {}).map(([ key, value ]) => [ key, Array.isArray(value) || ArrayBuffer.isView(value) ? Array.from(value) : value && typeof value === "object" ? { ...value } : value ]));
const distanceSquared = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

function meshScale(mesh) {
    let minimum = [ Infinity, Infinity, Infinity ], maximum = [ -Infinity, -Infinity, -Infinity ];
    for (const vertex of mesh.vertices) if (!vertex.deleted && finite3(vertex.position)) for (let axis = 0; axis < 3; axis++) {
        minimum[axis] = Math.min(minimum[axis], vertex.position[axis]); maximum[axis] = Math.max(maximum[axis], vertex.position[axis]);
    }
    const diagonal = Number.isFinite(minimum[0]) ? Math.hypot(maximum[0] - minimum[0], maximum[1] - minimum[1], maximum[2] - minimum[2]) : 0;
    return { minimum, maximum, diagonal, area: Math.max(diagonal * diagonal, 1) };
}

function canonicalLoop(loop) {
    const variants = [], add = values => { for (let offset = 0; offset < values.length; offset++) variants.push(values.slice(offset).concat(values.slice(0, offset)).join(":")); };
    add(loop); add(loop.slice().reverse()); variants.sort(); return variants[0] || "";
}

function connectedComponents(mesh) {
    const active = mesh.faces.filter(face => !face.deleted).map(face => face.id), remaining = new Set(active), components = [];
    while (remaining.size) {
        const seed = remaining.values().next().value, queue = [ seed ], faces = [], vertices = new Set(), edges = new Set(); remaining.delete(seed);
        while (queue.length) {
            const faceId = queue.pop(); faces.push(faceId);
            for (const halfId of mesh.faceHalfEdges(faceId)) {
                const half = mesh.halfEdges[halfId]; vertices.add(half.vertex); edges.add(half.edge);
                for (const adjacent of mesh.edgeFaces(half.edge)) if (remaining.delete(adjacent)) queue.push(adjacent);
            }
        }
        components.push({ faces, vertices: Array.from(vertices), edges: Array.from(edges) });
    }
    return components.sort((a, b) => b.faces.length - a.faces.length || a.faces[0] - b.faces[0]);
}

function bowTieVertices(mesh) {
    const result = [];
    for (const vertex of mesh.vertices) if (!vertex.deleted) {
        const incident = mesh.vertexFaces(vertex.id); if (incident.length < 2) continue;
        const remaining = new Set(incident), seed = remaining.values().next().value, queue = [ seed ]; remaining.delete(seed);
        while (queue.length) {
            const faceId = queue.pop();
            for (const edgeId of mesh.faceHalfEdges(faceId).map(id => mesh.halfEdges[id].edge)) {
                const edge = mesh.edges[edgeId]; if (!edge.vertices.includes(vertex.id)) continue;
                for (const adjacent of mesh.edgeFaces(edgeId)) if (remaining.delete(adjacent)) queue.push(adjacent);
            }
        }
        if (remaining.size) result.push(vertex.id);
    }
    return result;
}

class ProductionMeshAnalyzer {
    static analyze(input, options = {}) {
        const mesh = input instanceof TopologyMesh ? input : TopologyMesh.fromGeometry(input.geometry || input), scale = meshScale(mesh);
        const lengthTolerance = Math.max(Number.EPSILON, Number(options.lengthTolerance ?? scale.diagonal * 1e-9)), areaTolerance = Math.max(Number.EPSILON, Number(options.areaTolerance ?? scale.area * 1e-14));
        const diagnostics = TopologyDiagnostics.inspect(mesh, { areaTolerance }), validation = mesh.validate({ allowNonManifold: true }), zeroLengthEdges = [], nonManifoldEdges = [], boundaryEdges = [], nonPlanarFaces = [], sliverFaces = [], repeatedVertexFaces = [], duplicateFaces = [], seen = new Map();
        for (const edge of mesh.edges) if (!edge.deleted) {
            if (distanceSquared(mesh.vertices[edge.vertices[0]].position, mesh.vertices[edge.vertices[1]].position) <= lengthTolerance * lengthTolerance) zeroLengthEdges.push(edge.id);
            if (edge.halfEdges.length > 2) nonManifoldEdges.push(edge.id); else if (edge.boundary) boundaryEdges.push(edge.id);
        }
        for (const face of mesh.faces) if (!face.deleted) {
            const loop = mesh.faceVertices(face.id), points = loop.map(id => mesh.vertices[id].position), unique = new Set(loop);
            if (unique.size !== loop.length) repeatedVertexFaces.push(face.id);
            const canonical = canonicalLoop(loop); if (seen.has(canonical)) duplicateFaces.push([ seen.get(canonical), face.id ]); else seen.set(canonical, face.id);
            const area = robustarea(points); if (loop.length === 3 && area > areaTolerance) {
                const lengths = [ distanceSquared(points[0], points[1]), distanceSquared(points[1], points[2]), distanceSquared(points[2], points[0]) ], longest = Math.max(...lengths);
                if (longest / Math.max(area, areaTolerance) > Number(options.sliverRatio ?? 1e6)) sliverFaces.push(face.id);
            }
            if (loop.length > 3 && area > areaTolerance) {
                let nx = 0, ny = 0, nz = 0; for (let index = 0; index < points.length; index++) { const a = points[index], b = points[(index + 1) % points.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
                const normalLength = Math.hypot(nx, ny, nz) || 1, origin = points[0], maximum = Math.max(...points.map(point => Math.abs((point[0] - origin[0]) * nx + (point[1] - origin[1]) * ny + (point[2] - origin[2]) * nz) / normalLength));
                if (maximum > Number(options.planarityTolerance ?? scale.diagonal * 1e-7)) nonPlanarFaces.push({ face: face.id, deviation: maximum });
            }
        }
        const components = connectedComponents(mesh), bowTies = bowTieVertices(mesh), issueCount = diagnostics.degenerateFaces.length + duplicateFaces.length + diagnostics.inconsistentWindingEdges.length + zeroLengthEdges.length + nonManifoldEdges.length + bowTies.length;
        return {
            valid: validation.valid && issueCount === 0,
            productionReady: validation.valid && issueCount === 0 && (!options.requireClosed || validation.closed),
            validation, scale, tolerances: { length: lengthTolerance, area: areaTolerance },
            counts: { vertices: validation.vertices, edges: validation.edges, faces: validation.faces, components: components.length, boundaryLoops: mesh.boundaryLoops().length },
            degenerateFaces: diagnostics.degenerateFaces.slice(), duplicateFaces, repeatedVertexFaces, zeroLengthEdges, nonManifoldEdges, boundaryEdges,
            inconsistentWindingEdges: diagnostics.inconsistentWindingEdges.slice(), isolatedVertices: diagnostics.isolatedVertices.slice(), bowTieVertices: bowTies,
            nonPlanarFaces, sliverFaces, components: components.map(component => ({ faces: component.faces.length, vertices: component.vertices.length, edges: component.edges.length, faceIds: options.includeIds ? component.faces : undefined })),
            eulerCharacteristic: diagnostics.eulerCharacteristic
        };
    }
}

function rebuildClean(input, options = {}) {
    const source = input instanceof TopologyMesh ? input : TopologyMesh.fromGeometry(input.geometry || input), output = new TopologyMesh({ userData: source.userData }), remap = new Map(), dropped = { nonFiniteVertices: 0, invalidFaces: 0, degenerateFaces: 0, duplicateFaces: 0 }, scale = meshScale(source), areaTolerance = Math.max(Number.EPSILON, Number(options.areaTolerance ?? scale.area * 1e-14));
    for (const vertex of source.vertices) if (!vertex.deleted) {
        if (!finite3(vertex.position)) { dropped.nonFiniteVertices++; continue; }
        remap.set(vertex.id, output.addVertex(vertex.position, cloneAttributes(vertex.attributes)));
    }
    const seen = new Set();
    for (const face of source.faces) if (!face.deleted) {
        const original = source.faceVertices(face.id); if (original.some(id => !remap.has(id))) { dropped.invalidFaces++; continue; }
        const mapped = original.map(id => remap.get(id)), loop = [];
        for (const id of mapped) if (loop[loop.length - 1] !== id) loop.push(id); if (loop.length > 1 && loop[0] === loop[loop.length - 1]) loop.pop();
        if (loop.length < 3 || new Set(loop).size !== loop.length) { dropped.invalidFaces++; continue; }
        if (robustarea(loop.map(id => output.vertices[id].position)) <= areaTolerance) { dropped.degenerateFaces++; continue; }
        const canonical = canonicalLoop(loop); if (seen.has(canonical)) { dropped.duplicateFaces++; continue; } seen.add(canonical);
        output.addFace(loop, { materialIndex: face.materialIndex, attributes: cloneAttributes(face.attributes), cornerAttributes: source.faceHalfEdges(face.id).map(id => cloneAttributes(source.halfEdges[id].cornerAttributes)) });
    }
    output.userData.productionRepair = { ...(output.userData.productionRepair || {}), dropped };
    return output;
}

function fillBoundaries(mesh, options = {}) {
    const maximumSides = Math.max(3, Number(options.maximumHoleSides ?? 256) | 0), loops = mesh.boundaryLoops(), positions = mesh.vertices.map(vertex => vertex.position.slice()), faces = mesh.faces.filter(face => !face.deleted).map(face => ({ loop: mesh.faceVertices(face.id), materialIndex: face.materialIndex, attributes: face.attributes })), filled = [];
    for (const loop of loops) if (loop.length >= 3 && loop.length <= maximumSides) { faces.push({ loop: loop.slice().reverse(), materialIndex: Number(options.holeMaterialIndex || 0), attributes: { repairedHole: true } }); filled.push(loop.length); }
    if (!filled.length) return { mesh, filled };
    const output = new TopologyMesh({ userData: mesh.userData }); positions.forEach((position, id) => output.addVertex(position, cloneAttributes(mesh.vertices[id].attributes))); faces.forEach(face => output.addFace(face.loop, { materialIndex: face.materialIndex, attributes: cloneAttributes(face.attributes) }));
    return { mesh: output, filled };
}

class ProductionMeshRepair {
    static repair(input, options = {}) {
        const before = ProductionMeshAnalyzer.analyze(input, options); let mesh = rebuildClean(input, options);
        if (Number(options.weldTolerance ?? 0) > 0) mesh = mesh.weld(Number(options.weldTolerance));
        if (options.conformTJunctions !== false) mesh = MeshRepair.conformTJunctions(mesh, { tolerance: Number(options.tJunctionTolerance ?? options.weldTolerance ?? Math.max(meshScale(mesh).diagonal * 1e-8, 1e-12)) });
        mesh = MeshRepair.orient(mesh);
        let filled = []; if (options.fillHoles) ({ mesh, filled } = fillBoundaries(mesh, options));
        mesh = MeshRepair.removeLoose(mesh); if (options.orient !== false) mesh = MeshRepair.orient(mesh);
        const after = ProductionMeshAnalyzer.analyze(mesh, { ...options, requireClosed: options.requireClosed ?? !!options.fillHoles });
        const report = { before, after, filledHoleSides: filled, improved: this.issueCount(after) <= this.issueCount(before), passed: after.productionReady };
        mesh.userData.productionRepair = { ...(mesh.userData.productionRepair || {}), summary: { improved: report.improved, passed: report.passed, filledHoles: filled.length } };
        if (options.strict && !report.passed) throw new Error(`Production mesh repair could not certify output: ${JSON.stringify({ nonManifoldEdges: after.nonManifoldEdges, degenerateFaces: after.degenerateFaces, boundaryEdges: after.boundaryEdges.length, bowTieVertices: after.bowTieVertices })}`);
        return options.report ? { mesh, report } : mesh;
    }
    static issueCount(report) { return report.degenerateFaces.length + report.duplicateFaces.length + report.repeatedVertexFaces.length + report.zeroLengthEdges.length + report.nonManifoldEdges.length + report.inconsistentWindingEdges.length + report.isolatedVertices.length + report.bowTieVertices.length + (report.validation.errors?.length || 0); }
}

class TriangulateModifier extends ModelingModifier {
    constructor(options = {}) { super("triangulate", options); }
    evaluate(input) { const mesh = input instanceof TopologyMesh ? input : TopologyMesh.fromGeometry(input.geometry || input); return TopologyMesh.fromGeometry(mesh.toGeometry({ float64Positions: !!this.options.float64Positions }), { weldTolerance: Number(this.options.weldTolerance || 0) }); }
}

class RepairModifier extends ModelingModifier {
    constructor(options = {}) { super("productionRepair", options); }
    evaluate(input) { return ProductionMeshRepair.repair(input, this.options); }
}

class WeightedNormalModifier extends ModelingModifier {
    constructor(options = {}) { super("weightedNormal", options); }
    evaluate(input) {
        const mesh = input instanceof TopologyMesh ? input : TopologyMesh.fromGeometry(input.geometry || input), accumulators = mesh.vertices.map(() => [ 0, 0, 0 ]), weight = this.options.weight || "area";
        for (const face of mesh.faces) if (!face.deleted) {
            const loop = mesh.faceVertices(face.id), points = loop.map(id => mesh.vertices[id].position), normal = [ 0, 0, 0 ];
            for (let index = 0; index < points.length; index++) { const a = points[index], b = points[(index + 1) % points.length]; normal[0] += (a[1] - b[1]) * (a[2] + b[2]); normal[1] += (a[2] - b[2]) * (a[0] + b[0]); normal[2] += (a[0] - b[0]) * (a[1] + b[1]); }
            const magnitude = Math.hypot(...normal) || 1, factor = weight === "uniform" ? 1 / magnitude : 1;
            for (const id of loop) { accumulators[id][0] += normal[0] * factor; accumulators[id][1] += normal[1] * factor; accumulators[id][2] += normal[2] * factor; }
        }
        mesh.vertices.forEach((vertex, id) => { const value = accumulators[id], length = Math.hypot(...value) || 1; vertex.attributes.normal = value.map(component => component / length); }); mesh.revision++; return mesh;
    }
}

class DecimateModifier extends ModelingModifier {
    constructor(options = {}) { super("decimate", options); this.ratio = Math.max(0, Math.min(1, Number(options.ratio ?? .5))); }
    evaluate(input) {
        let mesh = input instanceof TopologyMesh ? input.clone() : TopologyMesh.fromGeometry(input.geometry || input, { weldTolerance: Number(this.options.weldTolerance || 0) });
        const sourceFaces = mesh.faces.filter(face => !face.deleted).length, targetFaces = Math.max(4, Number(this.options.targetFaces ?? Math.ceil(sourceFaces * this.ratio)) | 0), preserveBoundary = this.options.preserveBoundary !== false, preserveCreases = this.options.preserveCreases !== false, maximumIterations = Math.max(0, Number(this.options.maximumIterations ?? sourceFaces * 4) | 0);
        let collapses = 0, rejected = 0;
        while (mesh.faces.length > targetFaces && collapses + rejected < maximumIterations) {
            const candidates = mesh.edges.filter(edge => !edge.deleted && (!preserveBoundary || !edge.boundary) && (!preserveCreases || edge.crease <= 0)).map(edge => ({ id: edge.id, length: distanceSquared(mesh.vertices[edge.vertices[0]].position, mesh.vertices[edge.vertices[1]].position) })).sort((a, b) => a.length - b.length || a.id - b.id);
            let changed = false;
            for (const candidate of candidates) try {
                const next = new TopologyEditor(mesh).collapseEdge(candidate.id, .5).result(), report = ProductionMeshAnalyzer.analyze(next);
                if (report.nonManifoldEdges.length || report.bowTieVertices.length || report.degenerateFaces.length || !report.validation.valid) { rejected++; continue; }
                mesh = next; collapses++; changed = true; break;
            } catch { rejected++; }
            if (!changed) break;
        }
        mesh.userData.decimate = { sourceFaces, targetFaces, resultFaces: mesh.faces.length, collapses, rejected, limited: mesh.faces.length > targetFaces };
        return mesh;
    }
}

ModifierStack.register("triangulate", TriangulateModifier);
ModifierStack.register("productionRepair", RepairModifier);
ModifierStack.register("repair", RepairModifier);
ModifierStack.register("weightedNormal", WeightedNormalModifier);
ModifierStack.register("decimate", DecimateModifier);

export { DecimateModifier, ProductionMeshAnalyzer, ProductionMeshRepair, RepairModifier, TriangulateModifier, WeightedNormalModifier };
