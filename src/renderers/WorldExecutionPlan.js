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

function executionHashPart(zauqa, zauqb) { if (typeof zauqb === "number") return Math.imul(zauqa ^ (Number.isInteger(zauqb) ? zauqb : Math.fround(zauqb * 1e6)), 16777619) >>> 0; var zauqc = String(zauqb === undefined ? "" : zauqb); for (var zauqd = 0; zauqd < zauqc.length; zauqd++) zauqa = Math.imul(zauqa ^ zauqc.charCodeAt(zauqd), 16777619) >>> 0; return zauqa; }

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
        this.typedtransformflags = new Uint8Array(this.typedcapacity);
        this.submissionorder = new Uint32Array(this.typedcapacity);
        this.submissionstarts = new Uint32Array(this.typedcapacity);
        this.submissioncounts = new Uint32Array(this.typedcapacity);
        this.submissionsignatures = new Uint32Array(this.typedcapacity);
        this.submissionkeys = new Uint32Array(this.typedcapacity);
        this.submissionvalues = new Uint32Array(this.typedcapacity);
        this.submissionbatches = 0;
        this.typedready = true;
        this.stats = { compiles: 0, incrementalCompiles: 0, records: 0, batches: 0, reused: 0, removed: 0, dirtyFlushes: 0, typedResizes: 0, submissionSorts: 0 };
    }
    ensuretyped(zauqa) {
        if (zauqa <= this.typedcapacity) return this;
        var zauqb = Math.max(zauqa, this.typedcapacity * 2), zauqc = new Float32Array(zauqb * 16), zauqd = new Float32Array(zauqb * 4), zauqe = new Float32Array(zauqb), zauqf = new Uint32Array(zauqb), zauqg = new Uint32Array(zauqb), zauqh = new Int32Array(zauqb), zauqo = new Uint8Array(zauqb);
        zauqc.set(this.typedtransforms); zauqd.set(this.typedbounds); zauqe.set(this.typedimportance); zauqf.set(this.typedflags); zauqg.set(this.typedsignatures); zauqh.set(this.typedlod); zauqo.set(this.typedtransformflags);
        this.typedcapacity = zauqb; this.typedtransforms = zauqc; this.typedbounds = zauqd; this.typedimportance = zauqe; this.typedflags = zauqf; this.typedsignatures = zauqg; this.typedlod = zauqh; this.typedtransformflags = zauqo; var zauqi = new Uint32Array(zauqb), zauqj = new Uint32Array(zauqb), zauqk = new Uint32Array(zauqb), zauql = new Uint32Array(zauqb); zauqi.set(this.submissionorder); zauqj.set(this.submissionstarts); zauqk.set(this.submissioncounts); zauql.set(this.submissionsignatures); this.submissionorder = zauqi; this.submissionstarts = zauqj; this.submissioncounts = zauqk; this.submissionsignatures = zauql; var submissionkeys = new Uint32Array(zauqb), submissionvalues = new Uint32Array(zauqb); submissionkeys.set(this.submissionkeys); submissionvalues.set(this.submissionvalues); this.submissionkeys = submissionkeys; this.submissionvalues = submissionvalues; this.stats.typedResizes++;
        return this;
    }
    synctyped(zauqa, zauqb) {
        var zauqm = zauqa * 16; if (zauqb.transform) { executioncopy(this.typedtransforms, zauqb.transform, zauqm, 16); this.typedtransformflags[zauqa] = 1; } else if (this.typedtransformflags[zauqa]) { this.typedtransforms.fill(0, zauqm, zauqm + 16); this.typedtransformflags[zauqa] = 0; }
        var zauqc = zauqb.bounds && (zauqb.bounds.center || zauqb.bounds), zauqn = zauqa * 4;
        if (zauqc) { this.typedbounds[zauqn] = Number(zauqc[0] === undefined ? zauqc.x || 0 : zauqc[0]); this.typedbounds[zauqn + 1] = Number(zauqc[1] === undefined ? zauqc.y || 0 : zauqc[1]); this.typedbounds[zauqn + 2] = Number(zauqc[2] === undefined ? zauqc.z || 0 : zauqc[2]); } else this.typedbounds.fill(0, zauqn, zauqn + 3);
        this.typedbounds[zauqa * 4 + 3] = Number(zauqb.bounds && (zauqb.bounds.radius === undefined ? zauqb.bounds[3] : zauqb.bounds.radius) || 0);
        this.typedimportance[zauqa] = zauqb.importance;
        this.typedflags[zauqa] = zauqb.visible ? 1 : 0;
        this.typedsignatures[zauqa] = zauqb.signature;
        this.typedlod[zauqa] = zauqb.lod && zauqb.lod.lod !== undefined ? zauqb.lod.lod : -1;
        zauqb.typedslot = zauqa;
        return zauqb;
    }
    setVisibility(zauqa, zauqb, zauqc) {
        if (!this.typedready) this.synctypedall();
        var zauqd = typeof zauqa === "number" ? zauqa : zauqa.typedslot;
        var zauqe = typeof zauqa === "number" ? this.records[zauqa] : zauqa;
        zauqe.visible = !!zauqb; zauqe.lod = zauqc;
        this.typedflags[zauqd] = zauqb ? 1 : 0;
        this.typedlod[zauqd] = zauqc && zauqc.lod !== undefined ? zauqc.lod : -1;
        return zauqe;
    }
    synctypedall() { for (var index = 0; index < this.records.length; index++) this.synctyped(index, this.records[index]); this.typedready = true; return this; }
    typed() { if (!this.typedready) this.synctypedall(); return { transforms: this.typedtransforms, bounds: this.typedbounds, importance: this.typedimportance, flags: this.typedflags, signatures: this.typedsignatures, lod: this.typedlod, count: this.records.length }; }
    identity(object, index) { return object.id === undefined ? object.uuid === undefined ? index : object.uuid : object.id; }
    signature(object) { var geometry = object.geometryId === undefined ? object.geometry && object.geometry.id : object.geometryId, material = object.materialId === undefined ? object.material && object.material.id : object.materialId, hash = 2166136261; hash = typeof geometry === "number" ? Math.imul(hash ^ geometry, 16777619) >>> 0 : executionHashPart(hash, geometry); hash = typeof material === "number" ? Math.imul(hash ^ material, 16777619) >>> 0 : executionHashPart(hash, material); hash = Math.imul(hash ^ ((Number(object.layer || 0) | 0) ^ 2135587861), 16777619) >>> 0; hash = object.pass && object.pass !== "opaque" ? executionHashPart(hash, object.pass) : Math.imul(hash ^ 2654435761, 16777619) >>> 0; return Math.imul(hash ^ (object.static === true ? 2246822519 : 3266489917), 16777619) >>> 0; }
    record(object, index) { var id = this.identity(object, index), signature = this.signature(object); return { id: id, source: object, signature: signature, transform: object.transform || object.matrixWorld || null, bounds: object.bounds || object.boundingSphere || null, visible: object.visible !== false, importance: Number(object.importance === undefined ? 1 : object.importance), version: Number(object.version || 0), order: index, batch: signature }; }
    compile(world) {
        var objects = Array.isArray(world) ? world : world && world.objects || [], previous = this.index, next = new Map, records = new Array(objects.length), reused = 0;
        this.ensuretyped(objects.length); var synctyped = objects.length > this.smallSceneThreshold;
        for (var index = 0; index < objects.length; index++) { var object = objects[index], id = this.identity(object, index), signature = this.signature(object), version = Number(object.version || 0), old = previous.get(id), record; if (old && old.source === object && old.signature === signature && old.version === version) { old.order = index; old.transform = object.transform || object.matrixWorld || null; old.bounds = object.bounds || object.boundingSphere || null; old.visible = object.visible !== false; old.importance = Number(object.importance === undefined ? 1 : object.importance); record = old; reused++; } else record = { id: id, source: object, signature: signature, transform: object.transform || object.matrixWorld || null, bounds: object.bounds || object.boundingSphere || null, visible: object.visible !== false, importance: Number(object.importance === undefined ? 1 : object.importance), version: version, order: index, batch: signature }; records[index] = record; if (synctyped) this.synctyped(index, record); next.set(id, record); }
        this.typedready = synctyped; this.stats.removed += Math.max(0, previous.size - next.size); this.records = records; this.index = next; this.rebuildBatches(); this.version++; this.stats.compiles++; if (previous.size) this.stats.incrementalCompiles++; this.stats.records = records.length; this.stats.reused += reused; return this;
    }
    rebuildBatches() { this.batches.clear(); for (var index = 0; index < this.records.length; index++) { var record = this.records[index], batch = this.batches.get(record.batch); if (!batch) { batch = { key: record.batch, records: [], visible: 0, importance: 0 }; this.batches.set(record.batch, batch); } batch.records.push(record); if (record.visible) batch.visible++; batch.importance += record.importance; } this.stats.batches = this.batches.size; return this; }
    update(id, changes) { if (!this.typedready) this.synctypedall(); var record = this.index.get(id); if (!record) return false; for (var key in changes) { if (key === "source") continue; record[key] = changes[key]; } record.version++; this.synctyped(record.typedslot, record); this.dirty.add(id); return true; }
    flush(upload) { if (typeof upload !== "function") throw new Error("World execution plan flush requires upload"); var changed = Array.from(this.dirty).map(function(id) { return this.index.get(id); }, this).filter(Boolean).sort(function(a, b) { return a.order - b.order; }); if (changed.length) upload(changed, this); this.dirty.clear(); this.stats.dirtyFlushes++; return changed.length; }
    addDependency(task, dependency) { var list = this.dependencies.get(task) || []; if (list.indexOf(dependency) === -1) list.push(dependency); this.dependencies.set(task, list); return this; }
    executionOrder(tasks) { var names = tasks || Array.from(this.dependencies.keys()), output = [], visiting = new Set, visited = new Set, plan = this; var visit = function(name) { if (visited.has(name)) return; if (visiting.has(name)) throw new Error("World execution plan contains a cycle"); visiting.add(name); var dependencies = plan.dependencies.get(name) || []; for (var index = 0; index < dependencies.length; index++) visit(dependencies[index]); visiting.delete(name); visited.add(name); output.push(name); }; for (var index = 0; index < names.length; index++) visit(names[index]); return output; }
    async compileSubmission(sorter) {
        if (!sorter || typeof sorter.sort !== "function") throw new TypeError("Submission compilation requires a sorter"); if (!this.typedready) this.synctypedall(); var count = this.records.length, keys = this.submissionkeys, values = this.submissionvalues; keys.set(this.typedsignatures.subarray(0, count), 0); for (var index = 0; index < count; index++) values[index] = index; var sorted = await sorter.sort(keys.subarray(0, count), values.subarray(0, count)); this.submissionorder.set(sorted.values, 0); this.submissionbatches = 0;
        for (var sortedindex = 0; sortedindex < count; sortedindex++) { var signature = sorted.keys[sortedindex]; if (!this.submissionbatches || this.submissionsignatures[this.submissionbatches - 1] !== signature) { this.submissionstarts[this.submissionbatches] = sortedindex; this.submissioncounts[this.submissionbatches] = 1; this.submissionsignatures[this.submissionbatches] = signature; this.submissionbatches++; } else this.submissioncounts[this.submissionbatches - 1]++; }
        this.stats.submissionSorts++; return this.submission();
    }
    submission() { return { order: this.submissionorder, starts: this.submissionstarts, counts: this.submissioncounts, signatures: this.submissionsignatures, count: this.records.length, batches: this.submissionbatches }; }
    executeSmall(callback, context) { if (this.records.length > this.smallSceneThreshold) return null; return callback(this.records, context, this); }
    snapshot() { return { format: "faoxom-world-execution-plan-1", version: this.version, records: this.records.map(function(record) { return { id: record.id, signature: record.signature, visible: record.visible, importance: record.importance, version: record.version, order: record.order, batch: record.batch }; }), dependencies: Array.from(this.dependencies.entries()) }; }
    report() { return { version: this.version, records: this.records.length, batches: this.batches.size, dirty: this.dirty.size, smallSceneFastPath: this.records.length <= this.smallSceneThreshold, typedCapacity: this.typedcapacity, typedBytes: this.typedtransforms.byteLength + this.typedbounds.byteLength + this.typedimportance.byteLength + this.typedflags.byteLength + this.typedsignatures.byteLength + this.typedlod.byteLength + this.typedtransformflags.byteLength + this.submissionorder.byteLength + this.submissionstarts.byteLength + this.submissioncounts.byteLength + this.submissionsignatures.byteLength + this.submissionkeys.byteLength + this.submissionvalues.byteLength, submissionBatches: this.submissionbatches, stats: Object.assign({}, this.stats) }; }
}

export { WorldExecutionPlan, executionHash, executionStable };
