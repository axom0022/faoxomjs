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

var executioncomponents = [ "x", "y", "z", "w" ];

function executioncopy(zauqa, zauqb, zauqc, zauqd) {
    var zauqe = zauqb && (zauqb.elements || zauqb), zauqf = executioncomponents;
    for (var zauqg = 0; zauqg < zauqd; zauqg++) zauqa[zauqc + zauqg] = Number(zauqe && (zauqe[zauqg] === undefined ? zauqe[zauqf[zauqg]] : zauqe[zauqg]) || 0);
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
        this.typedcapacity = Math.max(16, Math.floor(options.typedCapacity || 256));
        this.typedtransforms = new Float32Array(this.typedcapacity * 16);
        this.typedbounds = new Float32Array(this.typedcapacity * 4);
        this.typedimportance = new Float32Array(this.typedcapacity);
        this.typedflags = new Uint32Array(this.typedcapacity);
        this.typedsignatures = new Uint32Array(this.typedcapacity);
        this.typedlod = new Int32Array(this.typedcapacity);
        this.submissionorder = new Uint32Array(this.typedcapacity);
        this.submissionstarts = new Uint32Array(this.typedcapacity);
        this.submissioncounts = new Uint32Array(this.typedcapacity);
        this.submissionsignatures = new Uint32Array(this.typedcapacity);
        this.submissionbatches = 0;
        this.stats = { compiles: 0, incrementalCompiles: 0, records: 0, batches: 0, reused: 0, removed: 0, dirtyFlushes: 0, typedResizes: 0, submissionSorts: 0 };
    }
    ensuretyped(zauqa) {
        if (zauqa <= this.typedcapacity) return this;
        var zauqb = Math.max(zauqa, this.typedcapacity * 2), zauqc = new Float32Array(zauqb * 16), zauqd = new Float32Array(zauqb * 4), zauqe = new Float32Array(zauqb), zauqf = new Uint32Array(zauqb), zauqg = new Uint32Array(zauqb), zauqh = new Int32Array(zauqb);
        zauqc.set(this.typedtransforms); zauqd.set(this.typedbounds); zauqe.set(this.typedimportance); zauqf.set(this.typedflags); zauqg.set(this.typedsignatures); zauqh.set(this.typedlod);
        this.typedcapacity = zauqb; this.typedtransforms = zauqc; this.typedbounds = zauqd; this.typedimportance = zauqe; this.typedflags = zauqf; this.typedsignatures = zauqg; this.typedlod = zauqh; var zauqi = new Uint32Array(zauqb), zauqj = new Uint32Array(zauqb), zauqk = new Uint32Array(zauqb), zauql = new Uint32Array(zauqb); zauqi.set(this.submissionorder); zauqj.set(this.submissionstarts); zauqk.set(this.submissioncounts); zauql.set(this.submissionsignatures); this.submissionorder = zauqi; this.submissionstarts = zauqj; this.submissioncounts = zauqk; this.submissionsignatures = zauql; this.stats.typedResizes++;
        return this;
    }
    synctyped(zauqa, zauqb) {
        executioncopy(this.typedtransforms, zauqb.transform, zauqa * 16, 16);
        var zauqc = zauqb.bounds && (zauqb.bounds.center || zauqb.bounds);
        executioncopy(this.typedbounds, zauqc, zauqa * 4, 3);
        this.typedbounds[zauqa * 4 + 3] = Number(zauqb.bounds && (zauqb.bounds.radius === undefined ? zauqb.bounds[3] : zauqb.bounds.radius) || 0);
        this.typedimportance[zauqa] = zauqb.importance;
        this.typedflags[zauqa] = zauqb.visible ? 1 : 0;
        this.typedsignatures[zauqa] = zauqb.signature;
        this.typedlod[zauqa] = zauqb.lod && zauqb.lod.lod !== undefined ? zauqb.lod.lod : -1;
        zauqb.typedslot = zauqa;
        return zauqb;
    }
    setVisibility(zauqa, zauqb, zauqc) {
        var zauqd = typeof zauqa === "number" ? zauqa : zauqa.typedslot;
        var zauqe = typeof zauqa === "number" ? this.records[zauqa] : zauqa;
        zauqe.visible = !!zauqb; zauqe.lod = zauqc;
        this.typedflags[zauqd] = zauqb ? 1 : 0;
        this.typedlod[zauqd] = zauqc && zauqc.lod !== undefined ? zauqc.lod : -1;
        return zauqe;
    }
    typed() { return { transforms: this.typedtransforms, bounds: this.typedbounds, importance: this.typedimportance, flags: this.typedflags, signatures: this.typedsignatures, lod: this.typedlod, count: this.records.length }; }
    identity(object, index) { return object.id === undefined ? object.uuid === undefined ? index : object.uuid : object.id; }
    signature(object) { return executionHash({ geometry: object.geometryId === undefined ? object.geometry && object.geometry.id : object.geometryId, material: object.materialId === undefined ? object.material && object.material.id : object.materialId, layer: object.layer || 0, pass: object.pass || "opaque", static: object.static === true }); }
    record(object, index) { var id = this.identity(object, index), signature = this.signature(object); return { id: id, source: object, signature: signature, transform: object.transform || object.matrixWorld || null, bounds: object.bounds || object.boundingSphere || null, visible: object.visible !== false, importance: Number(object.importance === undefined ? 1 : object.importance), version: Number(object.version || 0), order: index, batch: signature.toString(16) }; }
    compile(world) {
        var objects = Array.isArray(world) ? world : world && world.objects || [], previous = this.index, next = new Map, records = new Array(objects.length), reused = 0;
        this.ensuretyped(objects.length);
        for (var index = 0; index < objects.length; index++) { var candidate = this.record(objects[index], index), old = previous.get(candidate.id); if (old && old.source === candidate.source && old.signature === candidate.signature && old.version === candidate.version) { old.order = index; old.transform = candidate.transform; old.bounds = candidate.bounds; old.visible = candidate.visible; old.importance = candidate.importance; records[index] = old; reused++; } else records[index] = candidate; this.synctyped(index, records[index]); next.set(candidate.id, records[index]); }
        this.stats.removed += Math.max(0, previous.size - next.size); this.records = records; this.index = next; this.rebuildBatches(); this.version++; this.stats.compiles++; if (previous.size) this.stats.incrementalCompiles++; this.stats.records = records.length; this.stats.reused += reused; return this;
    }
    rebuildBatches() { this.batches.clear(); for (var index = 0; index < this.records.length; index++) { var record = this.records[index], batch = this.batches.get(record.batch); if (!batch) { batch = { key: record.batch, records: [], visible: 0, importance: 0 }; this.batches.set(record.batch, batch); } batch.records.push(record); if (record.visible) batch.visible++; batch.importance += record.importance; } this.stats.batches = this.batches.size; return this; }
    update(id, changes) { var record = this.index.get(id); if (!record) return false; for (var key in changes) { if (key === "source") continue; record[key] = changes[key]; } record.version++; this.synctyped(record.typedslot, record); this.dirty.add(id); return true; }
    flush(upload) { if (typeof upload !== "function") throw new Error("World execution plan flush requires upload"); var changed = Array.from(this.dirty).map(function(id) { return this.index.get(id); }, this).filter(Boolean).sort(function(a, b) { return a.order - b.order; }); if (changed.length) upload(changed, this); this.dirty.clear(); this.stats.dirtyFlushes++; return changed.length; }
    addDependency(task, dependency) { var list = this.dependencies.get(task) || []; if (list.indexOf(dependency) === -1) list.push(dependency); this.dependencies.set(task, list); return this; }
    executionOrder(tasks) { var names = tasks || Array.from(this.dependencies.keys()), output = [], visiting = new Set, visited = new Set, plan = this; var visit = function(name) { if (visited.has(name)) return; if (visiting.has(name)) throw new Error("World execution plan contains a cycle"); visiting.add(name); var dependencies = plan.dependencies.get(name) || []; for (var index = 0; index < dependencies.length; index++) visit(dependencies[index]); visiting.delete(name); visited.add(name); output.push(name); }; for (var index = 0; index < names.length; index++) visit(names[index]); return output; }
    async compileSubmission(sorter) {
        if (!sorter || typeof sorter.sort !== "function") throw new TypeError("Submission compilation requires a sorter"); var count = this.records.length, keys = this.typedsignatures.slice(0, count), values = new Uint32Array(count); for (var index = 0; index < count; index++) values[index] = index; var sorted = await sorter.sort(keys, values); this.submissionorder.set(sorted.values, 0); this.submissionbatches = 0;
        for (var sortedindex = 0; sortedindex < count; sortedindex++) { var signature = sorted.keys[sortedindex]; if (!this.submissionbatches || this.submissionsignatures[this.submissionbatches - 1] !== signature) { this.submissionstarts[this.submissionbatches] = sortedindex; this.submissioncounts[this.submissionbatches] = 1; this.submissionsignatures[this.submissionbatches] = signature; this.submissionbatches++; } else this.submissioncounts[this.submissionbatches - 1]++; }
        this.stats.submissionSorts++; return this.submission();
    }
    submission() { return { order: this.submissionorder, starts: this.submissionstarts, counts: this.submissioncounts, signatures: this.submissionsignatures, count: this.records.length, batches: this.submissionbatches }; }
    executeSmall(callback, context) { if (this.records.length > this.smallSceneThreshold) return null; return callback(this.records, context, this); }
    snapshot() { return { format: "faoxom-world-execution-plan-1", version: this.version, records: this.records.map(function(record) { return { id: record.id, signature: record.signature, visible: record.visible, importance: record.importance, version: record.version, order: record.order, batch: record.batch }; }), dependencies: Array.from(this.dependencies.entries()) }; }
    report() { return { version: this.version, records: this.records.length, batches: this.batches.size, dirty: this.dirty.size, smallSceneFastPath: this.records.length <= this.smallSceneThreshold, typedCapacity: this.typedcapacity, typedBytes: this.typedtransforms.byteLength + this.typedbounds.byteLength + this.typedimportance.byteLength + this.typedflags.byteLength + this.typedsignatures.byteLength + this.typedlod.byteLength + this.submissionorder.byteLength + this.submissionstarts.byteLength + this.submissioncounts.byteLength + this.submissionsignatures.byteLength, submissionBatches: this.submissionbatches, stats: Object.assign({}, this.stats) }; }
}

export { WorldExecutionPlan, executionHash, executionStable };
