function executionStable(value) {
    if (value === null || value === undefined) return String(value);
    if (Array.isArray(value)) return "[" + value.map(executionStable).join(",") + "]";
    if (typeof value === "object") return "{" + Object.keys(value).sort().map(function(key) { return JSON.stringify(key) + ":" + executionStable(value[key]); }).join(",") + "}";
    return JSON.stringify(value);
}

function executionHash(value) {
    var text = executionStable(value), hash = 2166136261;
    for (var index = 0; index < text.length; index++) { hash ^= text.charCodeAt(index); hash = Math.imul(hash, 16777619); }
    return hash >>> 0;
}

class WorldExecutionPlan {
    constructor(options) {
        options = options || {};
        this.records = [];
        this.index = new Map;
        this.batches = new Map;
        this.dependencies = new Map;
        this.dirty = new Set;
        this.version = 0;
        this.smallSceneThreshold = Math.max(1, Math.floor(options.smallSceneThreshold || 128));
        this.stats = { compiles: 0, incrementalCompiles: 0, records: 0, batches: 0, reused: 0, removed: 0, dirtyFlushes: 0 };
    }
    identity(object, index) { return object.id === undefined ? object.uuid === undefined ? index : object.uuid : object.id; }
    signature(object) { return executionHash({ geometry: object.geometryId === undefined ? object.geometry && object.geometry.id : object.geometryId, material: object.materialId === undefined ? object.material && object.material.id : object.materialId, layer: object.layer || 0, pass: object.pass || "opaque", static: object.static === true }); }
    record(object, index) { var id = this.identity(object, index), signature = this.signature(object); return { id: id, source: object, signature: signature, transform: object.transform || object.matrixWorld || null, bounds: object.bounds || object.boundingSphere || null, visible: object.visible !== false, importance: Number(object.importance === undefined ? 1 : object.importance), version: Number(object.version || 0), order: index, batch: signature.toString(16) }; }
    compile(world) {
        var objects = Array.isArray(world) ? world : world && world.objects || [], previous = this.index, next = new Map, records = new Array(objects.length), reused = 0;
        for (var index = 0; index < objects.length; index++) { var candidate = this.record(objects[index], index), old = previous.get(candidate.id); if (old && old.source === candidate.source && old.signature === candidate.signature && old.version === candidate.version) { old.order = index; old.transform = candidate.transform; old.bounds = candidate.bounds; old.visible = candidate.visible; old.importance = candidate.importance; records[index] = old; reused++; } else records[index] = candidate; next.set(candidate.id, records[index]); }
        this.stats.removed += Math.max(0, previous.size - next.size); this.records = records; this.index = next; this.rebuildBatches(); this.version++; this.stats.compiles++; if (previous.size) this.stats.incrementalCompiles++; this.stats.records = records.length; this.stats.reused += reused; return this;
    }
    rebuildBatches() { this.batches.clear(); for (var index = 0; index < this.records.length; index++) { var record = this.records[index], batch = this.batches.get(record.batch); if (!batch) { batch = { key: record.batch, records: [], visible: 0, importance: 0 }; this.batches.set(record.batch, batch); } batch.records.push(record); if (record.visible) batch.visible++; batch.importance += record.importance; } this.stats.batches = this.batches.size; return this; }
    update(id, changes) { var record = this.index.get(id); if (!record) return false; for (var key in changes) { if (key === "source") continue; record[key] = changes[key]; } record.version++; this.dirty.add(id); return true; }
    flush(upload) { if (typeof upload !== "function") throw new Error("World execution plan flush requires upload"); var changed = Array.from(this.dirty).map(function(id) { return this.index.get(id); }, this).filter(Boolean).sort(function(a, b) { return a.order - b.order; }); if (changed.length) upload(changed, this); this.dirty.clear(); this.stats.dirtyFlushes++; return changed.length; }
    addDependency(task, dependency) { var list = this.dependencies.get(task) || []; if (list.indexOf(dependency) === -1) list.push(dependency); this.dependencies.set(task, list); return this; }
    executionOrder(tasks) { var names = tasks || Array.from(this.dependencies.keys()), output = [], visiting = new Set, visited = new Set, plan = this; var visit = function(name) { if (visited.has(name)) return; if (visiting.has(name)) throw new Error("World execution plan contains a cycle"); visiting.add(name); var dependencies = plan.dependencies.get(name) || []; for (var index = 0; index < dependencies.length; index++) visit(dependencies[index]); visiting.delete(name); visited.add(name); output.push(name); }; for (var index = 0; index < names.length; index++) visit(names[index]); return output; }
    executeSmall(callback, context) { if (this.records.length > this.smallSceneThreshold) return null; return callback(this.records, context, this); }
    snapshot() { return { format: "faoxom-world-execution-plan-1", version: this.version, records: this.records.map(function(record) { return { id: record.id, signature: record.signature, visible: record.visible, importance: record.importance, version: record.version, order: record.order, batch: record.batch }; }), dependencies: Array.from(this.dependencies.entries()) }; }
    report() { return { version: this.version, records: this.records.length, batches: this.batches.size, dirty: this.dirty.size, smallSceneFastPath: this.records.length <= this.smallSceneThreshold, stats: Object.assign({}, this.stats) }; }
}

export { WorldExecutionPlan, executionHash, executionStable };
