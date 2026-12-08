import { Geometry } from "../geometries/index.js";
import { StandardMaterial } from "../materials/index.js";
import { Box3, Matrix4, Vector3 } from "../math/index.js";
import { Group, Mesh } from "../objects/index.js";

function roomMeshArray(value, Type) { if (!value) return new Type(0); if (ArrayBuffer.isView(value)) return value instanceof Type ? new Type(value) : new Type(value); const result = new Type(value.length * (value.length && value[0] && value[0].x !== undefined ? 3 : 1)); if (value.length && value[0] && value[0].x !== undefined) for (let index = 0; index < value.length; index++) { result[index * 3] = value[index].x; result[index * 3 + 1] = value[index].y; result[index * 3 + 2] = value[index].z; } else result.set(value); return result; }

class WebXRRoomMesh {
    constructor(options = {}) {
        this.root = options.root || new Group;
        this.root.name = options.name || "WebXRRoomMesh";
        this.materialFactory = options.materialFactory || (label => new StandardMaterial({ color: label === "floor" ? 0x668899 : label === "wall" ? 0x8899aa : 0x778899, transparent: true, opacity: .25 }));
        this.records = new Map;
        this.identities = new WeakMap;
        this.nextId = 1;
        this.referenceSpace = options.referenceSpace || null;
        this.stats = { frames: 0, added: 0, updated: 0, removed: 0, vertices: 0, triangles: 0, poseUpdates: 0 };
    }
    identity(mesh) { if (mesh.uid !== undefined) return String(mesh.uid); if (mesh.id !== undefined) return String(mesh.id); if (!this.identities.has(mesh)) this.identities.set(mesh, `room-mesh-${this.nextId++}`); return this.identities.get(mesh); }
    geometry(source) {
        const positions = roomMeshArray(source.vertices, Float32Array), indices = roomMeshArray(source.indices, Uint32Array);
        if (positions.length % 3 !== 0) throw new Error("WebXR room mesh vertices must contain xyz triplets");
        if (indices.length % 3 !== 0) throw new Error("WebXR room mesh indices must contain triangles");
        const geometry = new Geometry; geometry.setAttribute("position", positions, 3); if (indices.length) geometry.setIndex(indices); geometry.computeVertexNormals(); geometry.computeBounds();
        geometry.userData.roomMesh = { label: source.semanticLabel || source.label || "unknown", lastChangedTime: source.lastChangedTime || 0 };
        return geometry;
    }
    update(frame, referenceSpace = this.referenceSpace) {
        if (!frame) return { added: [], updated: [], removed: [] };
        const world = frame.worldInformation || frame, detected = world.detectedMeshes || frame.detectedMeshes;
        if (!detected) return { added: [], updated: [], removed: [] };
        const seen = new Set, added = [], updated = [];
        for (const source of detected) {
            const id = this.identity(source); seen.add(id); const changed = Number(source.lastChangedTime) || 0; let record = this.records.get(id);
            if (!record) {
                const geometry = this.geometry(source), label = source.semanticLabel || source.label || "unknown", object = new Mesh(geometry, this.materialFactory(label, source)); object.name = id; object.type = "WebXRRoomMeshSurface"; object.userData.roomMeshLabel = label; this.root.add(object);
                record = { id, source, object, geometry, label, lastChangedTime: changed, worldBounds: new Box3, vertices: geometry.attributes.position.array.length / 3, triangles: geometry.index ? geometry.index.length / 3 : geometry.attributes.position.array.length / 9 };
                this.records.set(id, record); this.stats.added++; added.push(record);
            } else if (changed !== record.lastChangedTime) {
                const geometry = this.geometry(source); record.geometry.dispose(); record.geometry = geometry; record.object.geometry = geometry; record.lastChangedTime = changed; record.source = source; record.vertices = geometry.attributes.position.array.length / 3; record.triangles = geometry.index ? geometry.index.length / 3 : geometry.attributes.position.array.length / 9; this.stats.updated++; updated.push(record);
            }
            const space = source.meshSpace || source.space, pose = frame.getPose && space && referenceSpace ? frame.getPose(space, referenceSpace) : source.pose || null;
            if (pose && pose.transform) {
                const transform = pose.transform, matrix = transform.matrix ? new Matrix4().fromArray(transform.matrix) : null;
                if (matrix) matrix.decompose(record.object.position, record.object.quaternion, record.object.scale);
                else { if (transform.position) record.object.position.set(transform.position.x || 0, transform.position.y || 0, transform.position.z || 0); if (transform.orientation) record.object.quaternion.set(transform.orientation.x || 0, transform.orientation.y || 0, transform.orientation.z || 0, transform.orientation.w === undefined ? 1 : transform.orientation.w); }
                this.stats.poseUpdates++;
            }
            record.object.updateMatrixWorld(true); record.worldBounds.copy(record.geometry.boundingBox).applyMatrix4(record.object.matrixWorld);
        }
        const removed = [];
        for (const [ id, record ] of this.records) if (!seen.has(id)) { this.root.remove(record.object); record.geometry.dispose(); if (record.object.material && record.object.material.dispose && record.object.material.userData && record.object.material.userData.roomMeshOwned) record.object.material.dispose(); this.records.delete(id); this.stats.removed++; removed.push(record); }
        this.stats.frames++; this.recount(); return { added, updated, removed };
    }
    recount() { let vertices = 0, triangles = 0; for (const record of this.records.values()) { vertices += record.vertices; triangles += record.triangles; } this.stats.vertices = vertices; this.stats.triangles = triangles; }
    getMeshes() { return Array.from(this.records.values()); }
    getByLabel(label) { return this.getMeshes().filter(record => record.label === label); }
    nearest(point, label) { const position = point && point.isVector3 ? point : new Vector3(point && point.x || 0, point && point.y || 0, point && point.z || 0); let best = null, distance = Infinity; for (const record of this.records.values()) { if (label && record.label !== label) continue; const value = record.worldBounds.distanceToPoint(position); if (value < distance) { distance = value; best = record; } } return best ? { record: best, distance } : null; }
    createOcclusionMaterial(factory) { for (const record of this.records.values()) record.object.material = factory ? factory(record) : new StandardMaterial({ color: 0, colorWrite: false, depthWrite: true }); return this; }
    report() { const labels = {}; for (const record of this.records.values()) labels[record.label] = (labels[record.label] || 0) + 1; return { meshes: this.records.size, labels, stats: Object.assign({}, this.stats), limitations: "Consumes WebXR detected mesh triangles when supplied by the runtime. Room closure, semantic accuracy, persistence, and privacy policy remain platform and application responsibilities." }; }
    clear() { for (const record of this.records.values()) { this.root.remove(record.object); record.geometry.dispose(); } this.records.clear(); this.recount(); return this; }
    dispose() { return this.clear(); }
}

export { WebXRRoomMesh };
