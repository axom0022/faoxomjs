function crdtClone(value) {
    if (value === undefined || value === null || typeof value !== "object") return value;
    if (typeof structuredClone === "function") return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
}
function crdtPath(path) { if (Array.isArray(path)) return path.map(String).join("/"); if (typeof path !== "string" && typeof path !== "number") throw new Error("CRDT path must be a string, number, or array"); return String(path); }
function crdtValueKey(value) {
    if (value === null) return "null";
    if (typeof value !== "object") return `${typeof value}:${String(value)}`;
    const stable = input => { if (Array.isArray(input)) return input.map(stable); if (input && typeof input === "object") { const output = {}; for (const key of Object.keys(input).sort()) output[key] = stable(input[key]); return output; } return input; };
    return `object:${JSON.stringify(stable(value))}`;
}
function crdtCompare(a, b) { if (!b) return 1; if (a.time !== b.time) return a.time - b.time; if (a.actor !== b.actor) return a.actor < b.actor ? -1 : 1; return a.sequence - b.sequence; }

class CRDTDocument {
    constructor(options = {}) {
        if (options.actor === undefined || options.actor === null || String(options.actor).length === 0) throw new Error("CRDTDocument requires an actor id");
        this.actor = String(options.actor); this.sequence = 0; this.lamport = 0; this.operations = new Map; this.vector = new Map; this.registers = new Map; this.counters = new Map; this.sets = new Map; this.listeners = new Set;
        this.stats = { created: 0, applied: 0, duplicates: 0, rejected: 0, merges: 0, sets: 0, deletes: 0, increments: 0, setAdds: 0, setRemoves: 0 };
    }
    _local(type, path, payload = {}) { this.sequence++; this.lamport++; const operation = Object.assign({ id: `${this.actor}:${this.sequence}`, actor: this.actor, sequence: this.sequence, time: this.lamport, type, path: crdtPath(path) }, payload); this.stats.created++; this.apply(operation); return crdtClone(operation); }
    set(path, value) { return this._local("set", path, { value: crdtClone(value) }); }
    delete(path) { return this._local("delete", path); }
    increment(path, delta = 1) { delta = Number(delta); if (!Number.isFinite(delta)) throw new Error("CRDT increment must be finite"); return this._local("increment", path, { delta }); }
    add(path, value) { return this._local("set-add", path, { value: crdtClone(value) }); }
    remove(path, value) { const key = crdtValueKey(value), record = this.sets.get(crdtPath(path)), tags = record && record.adds.get(key) ? Array.from(record.adds.get(key).keys()) : []; return this._local("set-remove", path, { value: crdtClone(value), tags }); }
    apply(input) {
        const operation = crdtClone(input);
        if (!operation || typeof operation.id !== "string" || typeof operation.actor !== "string" || operation.id !== `${operation.actor}:${operation.sequence}` || !Number.isInteger(operation.sequence) || operation.sequence < 1 || !Number.isFinite(operation.time) || operation.time < 1 || typeof operation.type !== "string") { this.stats.rejected++; throw new Error("Invalid CRDT operation"); }
        if (this.operations.has(operation.id)) { this.stats.duplicates++; return false; }
        operation.path = crdtPath(operation.path); this.operations.set(operation.id, operation); this.lamport = Math.max(this.lamport, operation.time); let contiguous = this.vector.get(operation.actor) || 0; while (this.operations.has(`${operation.actor}:${contiguous + 1}`)) contiguous++; this.vector.set(operation.actor, contiguous); if (operation.actor === this.actor) this.sequence = Math.max(this.sequence, operation.sequence);
        if (operation.type === "set" || operation.type === "delete") {
            const current = this.registers.get(operation.path); if (crdtCompare(operation, current && current.operation) > 0) this.registers.set(operation.path, { deleted: operation.type === "delete", value: crdtClone(operation.value), operation }); this.stats[operation.type === "set" ? "sets" : "deletes"]++;
        } else if (operation.type === "increment") {
            if (!Number.isFinite(operation.delta)) { this.operations.delete(operation.id); this.stats.rejected++; throw new Error("Invalid CRDT counter delta"); } this.counters.set(operation.path, (this.counters.get(operation.path) || 0) + operation.delta); this.stats.increments++;
        } else if (operation.type === "set-add") {
            let record = this.sets.get(operation.path); if (!record) this.sets.set(operation.path, record = { adds: new Map, removed: new Set }); const key = crdtValueKey(operation.value); let tags = record.adds.get(key); if (!tags) record.adds.set(key, tags = new Map); tags.set(operation.id, crdtClone(operation.value)); this.stats.setAdds++;
        } else if (operation.type === "set-remove") {
            let record = this.sets.get(operation.path); if (!record) this.sets.set(operation.path, record = { adds: new Map, removed: new Set }); for (const tag of operation.tags || []) record.removed.add(tag); this.stats.setRemoves++;
        } else { this.operations.delete(operation.id); this.stats.rejected++; throw new Error(`Unknown CRDT operation ${operation.type}`); }
        this.stats.applied++; for (const listener of this.listeners) listener(crdtClone(operation), this); return true;
    }
    applyAll(operations) { let applied = 0; for (const operation of operations || []) if (this.apply(operation)) applied++; return applied; }
    merge(other) { const operations = other instanceof CRDTDocument ? other.delta() : other && other.operations ? other.operations : other; const applied = this.applyAll(operations || []); this.stats.merges++; return applied; }
    get(path, fallback) { const record = this.registers.get(crdtPath(path)); return !record || record.deleted ? fallback : crdtClone(record.value); }
    has(path) { const record = this.registers.get(crdtPath(path)); return !!record && !record.deleted; }
    getCounter(path) { return this.counters.get(crdtPath(path)) || 0; }
    getSet(path) { const record = this.sets.get(crdtPath(path)); if (!record) return []; const output = []; for (const tags of record.adds.values()) { let selected; for (const [ tag, value ] of tags) if (!record.removed.has(tag) && selected === undefined) selected = value; if (selected !== undefined) output.push(crdtClone(selected)); } return output; }
    entry(path) { const record = this.registers.get(crdtPath(path)); return record ? { deleted: record.deleted, value: crdtClone(record.value), operation: crdtClone(record.operation) } : null; }
    version() { return Object.fromEntries(Array.from(this.vector.entries()).sort((a, b) => a[0].localeCompare(b[0]))); }
    delta(version = {}) { const vector = version instanceof Map ? version : new Map(Object.entries(version)); return Array.from(this.operations.values()).filter(operation => operation.sequence > Number(vector.get(operation.actor) || 0)).sort((a, b) => a.time - b.time || a.actor.localeCompare(b.actor) || a.sequence - b.sequence).map(crdtClone); }
    snapshot() { return { actor: this.actor, sequence: this.sequence, lamport: this.lamport, version: this.version(), operations: this.delta() }; }
    restore(snapshot) { this.sequence = 0; this.lamport = 0; this.operations.clear(); this.vector.clear(); this.registers.clear(); this.counters.clear(); this.sets.clear(); this.applyAll(snapshot && snapshot.operations || []); this.sequence = Math.max(this.sequence, snapshot && snapshot.actor === this.actor ? snapshot.sequence || 0 : 0); this.lamport = Math.max(this.lamport, snapshot && snapshot.lamport || 0); return this; }
    onOperation(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); }
    report() { return { actor: this.actor, lamport: this.lamport, version: this.version(), operations: this.operations.size, registers: this.registers.size, counters: this.counters.size, sets: this.sets.size, stats: Object.assign({}, this.stats), limitations: "Operation-based CRDT state only. Transport, authentication, durable storage, interest management, schema migration, and server authority remain external." }; }
}

class CRDTPresence {
    constructor(options = {}) { this.actor = String(options.actor || "local"); this.ttl = Math.max(1, Number(options.ttl) || 15000); this.sequence = 0; this.peers = new Map; this.stats = { updates: 0, received: 0, stale: 0, expired: 0 }; }
    update(value, now = Date.now()) { this.sequence++; const packet = { actor: this.actor, sequence: this.sequence, time: Number(now), value: crdtClone(value) }; this.receive(packet, now); this.stats.updates++; return packet; }
    receive(packet, now = Date.now()) { if (!packet || typeof packet.actor !== "string" || !Number.isInteger(packet.sequence)) throw new Error("Invalid CRDT presence packet"); const current = this.peers.get(packet.actor); if (current && current.sequence >= packet.sequence) { this.stats.stale++; return false; } this.peers.set(packet.actor, crdtClone(packet)); this.stats.received++; this.prune(now); return true; }
    prune(now = Date.now()) { let removed = 0; for (const [ actor, packet ] of this.peers) if (Number(now) - packet.time > this.ttl) { this.peers.delete(actor); removed++; } this.stats.expired += removed; return removed; }
    list(now = Date.now()) { this.prune(now); return Array.from(this.peers.values()).sort((a, b) => a.actor.localeCompare(b.actor)).map(crdtClone); }
    report() { return { actor: this.actor, peers: this.peers.size, ttl: this.ttl, stats: Object.assign({}, this.stats) }; }
}

class SceneCRDTBridge {
    constructor(document, options = {}) { if (!(document instanceof CRDTDocument)) throw new Error("SceneCRDTBridge requires a CRDTDocument"); this.document = document; this.prefix = options.prefix || "entities"; this.entities = new Map; this.applied = new Map; this.stats = { bound: 0, writes: 0, applies: 0, missing: 0 }; }
    bind(id, object) { if (!object || !object.position || !object.quaternion || !object.scale) throw new Error("Scene CRDT entity requires Object3D-compatible transforms"); this.entities.set(String(id), object); this.stats.bound = this.entities.size; return this; }
    unbind(id) { const removed = this.entities.delete(String(id)); this.stats.bound = this.entities.size; return removed; }
    _path(id) { return `${this.prefix}/${id}/transform`; }
    writeTransform(id) { const object = this.entities.get(String(id)); if (!object) throw new Error(`Unknown scene CRDT entity ${id}`); const value = [ object.position.x, object.position.y, object.position.z, object.quaternion.x, object.quaternion.y, object.quaternion.z, object.quaternion.w, object.scale.x, object.scale.y, object.scale.z ]; this.stats.writes++; return this.document.set(this._path(id), value); }
    apply(id) { const key = String(id), object = this.entities.get(key); if (!object) { this.stats.missing++; return false; } const entry = this.document.entry(this._path(key)); if (!entry || entry.deleted || !entry.value || entry.value.length < 10 || this.applied.get(key) === entry.operation.id) return false; const value = entry.value; object.position.set(value[0], value[1], value[2]); object.quaternion.set(value[3], value[4], value[5], value[6]); object.scale.set(value[7], value[8], value[9]); if (object.updateMatrix) object.updateMatrix(); this.applied.set(key, entry.operation.id); this.stats.applies++; return true; }
    applyAll() { let count = 0; for (const id of this.entities.keys()) if (this.apply(id)) count++; return count; }
    report() { return { prefix: this.prefix, entities: this.entities.size, stats: Object.assign({}, this.stats) }; }
}

export { CRDTDocument, CRDTPresence, SceneCRDTBridge };
