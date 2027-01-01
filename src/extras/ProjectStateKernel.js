const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function canonicalize(value, seen = new Set()) {
    if (value === null || typeof value === "string" || typeof value === "boolean") return value;
    if (typeof value === "number") {
        if (!Number.isFinite(value)) throw new TypeError("Canonical state rejects non-finite numbers");
        return Object.is(value, -0) ? 0 : value;
    }
    if (typeof value === "bigint") return { $type: "bigint", value: value.toString() };
    if (typeof value === "undefined") return { $type: "undefined" };
    if (typeof value !== "object") throw new TypeError(`Canonical state rejects ${typeof value}`);
    if (seen.has(value)) throw new TypeError("Canonical state rejects cyclic values");
    seen.add(value);
    let result;
    if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
        result = { $type: value.constructor.name, value: Array.from(value, item => typeof item === "bigint" ? item.toString() : item) };
    } else if (value instanceof ArrayBuffer) {
        result = { $type: "ArrayBuffer", value: Array.from(new Uint8Array(value)) };
    } else if (value instanceof Date) {
        if (!Number.isFinite(value.getTime())) throw new TypeError("Canonical state rejects invalid dates");
        result = { $type: "Date", value: value.toISOString() };
    } else if (value instanceof Map) {
        const entries = [...value].map(([key, entry]) => [canonicalize(key, seen), canonicalize(entry, seen)]);
        entries.sort((a, b) => stableStringify(a[0]).localeCompare(stableStringify(b[0])));
        result = { $type: "Map", value: entries };
    } else if (value instanceof Set) {
        const entries = [...value].map(entry => canonicalize(entry, seen));
        entries.sort((a, b) => stableStringify(a).localeCompare(stableStringify(b)));
        result = { $type: "Set", value: entries };
    } else if (Array.isArray(value)) {
        result = value.map(entry => canonicalize(entry, seen));
    } else {
        result = {};
        for (const key of Object.keys(value).sort()) result[key] = canonicalize(value[key], seen);
    }
    seen.delete(value);
    return result;
}

function stableStringify(value) { return JSON.stringify(canonicalize(value)); }
function canonicalBytes(value) { return textEncoder.encode(stableStringify(value)); }
function cloneCanonical(value) { return reviveCanonical(JSON.parse(stableStringify(value))); }

function reviveCanonical(value) {
    if (!value || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map(reviveCanonical);
    if (value.$type === "undefined") return undefined;
    if (value.$type === "bigint") return BigInt(value.value);
    if (value.$type === "Date") return new Date(value.value);
    if (value.$type === "ArrayBuffer") return Uint8Array.from(value.value).buffer;
    if (value.$type === "Map") return new Map(value.value.map(([key, entry]) => [reviveCanonical(key), reviveCanonical(entry)]));
    if (value.$type === "Set") return new Set(value.value.map(reviveCanonical));
    const typed = globalThis[value.$type];
    if (typeof typed === "function" && /^(?:[IU]nt|Float|BigInt|BigUint)/.test(value.$type || "")) {
        return new typed(value.value.map(item => /Big/.test(value.$type) ? BigInt(item) : item));
    }
    const result = {};
    for (const key of Object.keys(value)) result[key] = reviveCanonical(value[key]);
    return result;
}

function fnv1a64(bytes) {
    let hash = 0xcbf29ce484222325n;
    for (const byte of bytes) hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n);
    return hash.toString(16).padStart(16, "0");
}

async function sha256(bytes, cryptoProvider = globalThis.crypto) {
    if (!cryptoProvider?.subtle) throw new Error("Project state hashing requires Web Crypto");
    const digest = await cryptoProvider.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function deepFreeze(value, seen = new Set()) {
    if (!value || typeof value !== "object" || seen.has(value) || ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return value;
    seen.add(value);
    if (value instanceof Map || value instanceof Set) for (const entry of value.values()) deepFreeze(entry, seen);
    else for (const entry of Object.values(value)) deepFreeze(entry, seen);
    return Object.freeze(value);
}

function fieldMatches(value, descriptor) {
    if (descriptor.enum && !descriptor.enum.includes(value)) return false;
    if (value == null) return descriptor.nullable === true;
    const type = descriptor.type || "any";
    if (type === "any") return true;
    if (type === "array") return Array.isArray(value) && (!descriptor.items || value.every(item => fieldMatches(item, descriptor.items)));
    if (type === "integer") return Number.isInteger(value);
    if (type === "typedArray") return ArrayBuffer.isView(value) && !(value instanceof DataView);
    if (type === "object") return typeof value === "object" && !Array.isArray(value);
    return typeof value === type;
}

class VersionedSchemaRegistry {
    constructor() { this.schemas = new Map(); this.migrations = new Map(); }
    define(name, version, definition) {
        name = String(name); version = Number(version);
        if (!Number.isInteger(version) || version < 1) throw new RangeError("Schema version must be a positive integer");
        const versions = this.schemas.get(name) || new Map();
        if (versions.has(version)) throw new Error(`Schema already exists: ${name}@${version}`);
        const normalized = { fields: { ...(definition?.fields || {}) }, allowUnknown: definition?.allowUnknown === true, validate: definition?.validate || null };
        versions.set(version, deepFreeze(normalized)); this.schemas.set(name, versions); return this;
    }
    latest(name) { const versions = this.schemas.get(String(name)); if (!versions?.size) throw new Error(`Unknown schema: ${name}`); return Math.max(...versions.keys()); }
    get(name, version = this.latest(name)) { const schema = this.schemas.get(String(name))?.get(Number(version)); if (!schema) throw new Error(`Unknown schema version: ${name}@${version}`); return schema; }
    migrate(name, fromVersion, toVersion, migrate) {
        if (toVersion !== fromVersion + 1 || typeof migrate !== "function") throw new Error("Migrations must advance exactly one version");
        const key = `${name}@${fromVersion}->${toVersion}`;
        if (this.migrations.has(key)) throw new Error(`Migration already exists: ${key}`);
        this.migrations.set(key, migrate); return this;
    }
    validate(name, version, value) {
        const schema = this.get(name, version), errors = [];
        if (!value || typeof value !== "object" || Array.isArray(value)) errors.push("root must be an object");
        else {
            for (const [field, descriptor] of Object.entries(schema.fields)) {
                if (!(field in value)) { if (descriptor.required) errors.push(`${field} is required`); continue; }
                if (!fieldMatches(value[field], descriptor)) errors.push(`${field} does not match ${descriptor.type || "descriptor"}`);
                if (descriptor.validate && descriptor.validate(value[field], value) !== true) errors.push(`${field} failed validation`);
            }
            if (!schema.allowUnknown) for (const field of Object.keys(value)) if (!(field in schema.fields)) errors.push(`${field} is unknown`);
            if (schema.validate && schema.validate(value) !== true) errors.push("schema validation failed");
        }
        return { valid: errors.length === 0, errors, name: String(name), version: Number(version) };
    }
    applyDefaults(name, version, value) {
        const schema = this.get(name, version), result = cloneCanonical(value || {});
        for (const [field, descriptor] of Object.entries(schema.fields)) if (!(field in result) && "default" in descriptor) result[field] = cloneCanonical(descriptor.default);
        return result;
    }
    upgrade(name, fromVersion, value, targetVersion = this.latest(name)) {
        let current = Number(fromVersion), result = this.applyDefaults(name, Number(fromVersion), value);
        const initialValidation = this.validate(name, current, result);
        if (!initialValidation.valid) throw new Error(`Invalid migration source ${name}@${current}: ${initialValidation.errors.join(", ")}`);
        if (targetVersion < current) throw new Error("Schema downgrade requires an explicit reverse migration");
        while (current < targetVersion) {
            const migration = this.migrations.get(`${name}@${current}->${current + 1}`);
            if (!migration) throw new Error(`Missing migration: ${name}@${current}->${current + 1}`);
            result = migration(cloneCanonical(result)); current++;
            result = this.applyDefaults(name, current, result);
            const validation = this.validate(name, current, result);
            if (!validation.valid) throw new Error(`Migration produced invalid ${name}@${current}: ${validation.errors.join(", ")}`);
        }
        return { name: String(name), version: current, value: result };
    }
    manifest() { return { format: "faoxom-schema-registry-1", schemas: [...this.schemas].map(([name, versions]) => ({ name, versions: [...versions.keys()].sort((a, b) => a - b), latest: Math.max(...versions.keys()) })).sort((a, b) => a.name.localeCompare(b.name)), migrations: [...this.migrations.keys()].sort() }; }
}

function pointerEscape(value) { return String(value).replace(/~/g, "~0").replace(/\//g, "~1"); }
function pointerParts(pointer) { return pointer === "" ? [] : pointer.slice(1).split("/").map(value => value.replace(/~1/g, "/").replace(/~0/g, "~")); }
function sameValue(a, b) { return stableStringify(a) === stableStringify(b); }
function diffValues(before, after, path = "", operations = []) {
    if (sameValue(before, after)) return operations;
    const plainBefore = before && typeof before === "object" && !Array.isArray(before) && before.constructor === Object;
    const plainAfter = after && typeof after === "object" && !Array.isArray(after) && after.constructor === Object;
    if (plainBefore && plainAfter) {
        const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
        for (const key of [...keys].sort()) {
            const child = `${path}/${pointerEscape(key)}`;
            if (!(key in after)) operations.push({ op: "remove", path: child });
            else if (!(key in before)) operations.push({ op: "add", path: child, value: cloneCanonical(after[key]) });
            else diffValues(before[key], after[key], child, operations);
        }
    } else operations.push({ op: path ? "replace" : "root", path, value: cloneCanonical(after) });
    return operations;
}
function applyOperations(value, operations) {
    let root = cloneCanonical(value);
    for (const operation of operations) {
        if (operation.op === "root") { root = cloneCanonical(operation.value); continue; }
        const parts = pointerParts(operation.path), key = parts.pop(); let target = root;
        for (const part of parts) { if (!target || typeof target !== "object" || !(part in target)) throw new Error(`Patch path is unavailable: ${operation.path}`); target = target[part]; }
        if (operation.op === "remove") { if (!Object.prototype.hasOwnProperty.call(target, key)) throw new Error(`Patch remove is unavailable: ${operation.path}`); delete target[key]; }
        else if (operation.op === "add" || operation.op === "replace") target[key] = cloneCanonical(operation.value);
        else throw new Error(`Unsupported patch operation: ${operation.op}`);
    }
    return root;
}

class PersistentProjectStore {
    constructor(options = {}) { this.crypto = options.crypto || globalThis.crypto; this.schemas = options.schemas || new VersionedSchemaRegistry(); this.nodes = new Map(); this.branches = new Map(); this.maximumNodes = Math.max(16, Number(options.maximumNodes || 4096)); this.sequence = 0; this.stats = { commits: 0, deduplicated: 0, diffs: 0, patches: 0, merges: 0, conflicts: 0, pruned: 0 }; }
    async commit(value, options = {}) {
        const schema = String(options.schema || "project"), requested = Number(options.version || this.schemas.latest(schema));
        let version = requested, data = cloneCanonical(value);
        if (options.upgrade !== false && version < this.schemas.latest(schema)) { const upgraded = this.schemas.upgrade(schema, version, data); version = upgraded.version; data = upgraded.value; }
        data = this.schemas.applyDefaults(schema, version, data);
        const validation = this.schemas.validate(schema, version, data);
        if (!validation.valid) throw new Error(`Invalid ${schema}@${version}: ${validation.errors.join(", ")}`);
        const parent = options.parent || null;
        if (parent && !this.nodes.has(parent)) throw new Error(`Unknown parent commit: ${parent}`);
        const descriptor = { format: "faoxom-project-node-1", schema, version, parent, tick: Number(options.tick || 0), metadata: options.metadata || null, data };
        const hash = await sha256(canonicalBytes(descriptor), this.crypto);
        if (this.nodes.has(hash)) { this.stats.deduplicated++; if (options.branch) this.branches.set(String(options.branch), hash); return this.nodes.get(hash); }
        const node = deepFreeze({ ...descriptor, hash, sequence: ++this.sequence });
        this.nodes.set(hash, node); if (options.branch) this.branches.set(String(options.branch), hash); this.stats.commits++;
        return node;
    }
    resolve(reference) { const requested = reference && typeof reference === "object" ? reference.hash : String(reference), hash = this.branches.get(requested) || requested, node = this.nodes.get(hash); if (!node) throw new Error(`Unknown project state: ${requested}`); return node; }
    branch(name, reference) { const node = this.resolve(reference); this.branches.set(String(name), node.hash); return node; }
    checkout(reference) { const node = this.resolve(reference); return { ...node, data: cloneCanonical(node.data), metadata: cloneCanonical(node.metadata) }; }
    diff(from, to) { const before = this.resolve(from), after = this.resolve(to); this.stats.diffs++; return { format: "faoxom-project-patch-1", base: before.hash, target: after.hash, schema: after.schema, version: after.version, operations: diffValues(before.data, after.data), targetFingerprint: fnv1a64(canonicalBytes(after.data)) }; }
    async apply(base, patch, options = {}) {
        const node = this.resolve(base);
        if (!patch || patch.format !== "faoxom-project-patch-1" || patch.base !== node.hash) throw new Error("Project patch base mismatch");
        const data = applyOperations(node.data, patch.operations);
        if (fnv1a64(canonicalBytes(data)) !== patch.targetFingerprint) throw new Error("Project patch fingerprint mismatch");
        this.stats.patches++; return this.commit(data, { schema: patch.schema, version: patch.version, parent: node.hash, branch: options.branch, tick: options.tick, metadata: options.metadata });
    }
    async merge(baseRef, leftRef, rightRef, options = {}) {
        const base = this.resolve(baseRef), left = this.resolve(leftRef), right = this.resolve(rightRef);
        if (base.schema !== left.schema || base.schema !== right.schema) throw new Error("Cannot merge different schemas");
        const leftPatch = diffValues(base.data, left.data), rightPatch = diffValues(base.data, right.data), byPath = new Map(), conflicts = [];
        for (const operation of leftPatch) byPath.set(operation.path, { left: operation });
        for (const operation of rightPatch) { const entry = byPath.get(operation.path) || {}; entry.right = operation; byPath.set(operation.path, entry); }
        const selected = [];
        for (const [path, entry] of [...byPath].sort(([a], [b]) => a.localeCompare(b))) {
            if (!entry.left) selected.push(entry.right);
            else if (!entry.right || sameValue(entry.left, entry.right)) selected.push(entry.left);
            else {
                const conflict = { path, left: entry.left, right: entry.right };
                const resolution = options.resolve?.(conflict, { base, left, right });
                if (!resolution) conflicts.push(conflict); else selected.push(resolution);
            }
        }
        if (conflicts.length) { this.stats.conflicts += conflicts.length; return { merged: false, conflicts }; }
        this.stats.merges++; const data = applyOperations(base.data, selected);
        const node = await this.commit(data, { schema: base.schema, version: Math.max(left.version, right.version), parent: base.hash, branch: options.branch, tick: options.tick, metadata: { merge: [left.hash, right.hash], ...(options.metadata || {}) } });
        return { merged: true, conflicts: [], node };
    }
    history(reference) { const output = []; let node = this.resolve(reference); while (node) { output.push(node); node = node.parent ? this.nodes.get(node.parent) : null; } return output; }
    prune() {
        const reachable = new Set(), visit = hash => { while (hash && !reachable.has(hash)) { reachable.add(hash); hash = this.nodes.get(hash)?.parent; } };
        for (const hash of this.branches.values()) visit(hash);
        for (const hash of [...this.nodes.keys()]) if (!reachable.has(hash)) { this.nodes.delete(hash); this.stats.pruned++; }
        if (this.nodes.size > this.maximumNodes) throw new Error("Project state exceeds maximum nodes; retain fewer branches or increase the explicit budget");
        return this.report();
    }
    report() { return { nodes: this.nodes.size, branches: Object.fromEntries([...this.branches].sort()), maximumNodes: this.maximumNodes, stats: { ...this.stats } }; }
}

class DeterministicStateRandom {
    constructor(seed = 1) { this.state = (Number(seed) >>> 0) || 1; }
    uint32() { let value = this.state; value ^= value << 13; value ^= value >>> 17; value ^= value << 5; this.state = value >>> 0; return this.state; }
    float() { return this.uint32() / 4294967296; }
    snapshot() { return this.state; }
    restore(state) { this.state = (Number(state) >>> 0) || 1; return this; }
}

class TraceRing {
    constructor(options = {}) { this.capacity = Math.max(16, Number(options.capacity || 16384) | 0); this.enabled = options.enabled !== false; this.records = new Array(this.capacity); this.cursor = 0; this.count = 0; this.dropped = 0; this.clock = options.clock || (() => globalThis.performance?.now?.() ?? Date.now()); }
    event(category, name, data = null, timestamp = this.clock()) { if (!this.enabled) return this; if (this.count === this.capacity) this.dropped++; this.records[this.cursor] = { category: String(category), name: String(name), timestamp: Number(timestamp), data: data == null ? null : cloneCanonical(data) }; this.cursor = (this.cursor + 1) % this.capacity; this.count = Math.min(this.capacity, this.count + 1); return this; }
    span(category, name, data = null) { if (!this.enabled) return () => {}; const started = this.clock(); this.event(category, `${name}:begin`, data, started); return result => this.event(category, `${name}:end`, { duration: this.clock() - started, result: result ?? null }); }
    snapshot() { const start = (this.cursor - this.count + this.capacity) % this.capacity, records = []; for (let index = 0; index < this.count; index++) records.push(this.records[(start + index) % this.capacity]); return { format: "faoxom-trace-ring-1", capacity: this.capacity, dropped: this.dropped, records }; }
    clear() { this.cursor = 0; this.count = 0; this.dropped = 0; return this; }
}

class DeterministicTickRuntime {
    constructor(options = {}) {
        this.tickRate = Math.max(1, Number(options.tickRate || 60)); this.stepMicros = Math.round(1000000 / this.tickRate); this.maximumSubsteps = Math.max(1, Number(options.maximumSubsteps || 8) | 0); this.maximumFrameMicros = Math.max(this.stepMicros, Number(options.maximumFrameMicros || 50000) | 0);
        this.tick = 0; this.accumulatorMicros = 0; this.droppedMicros = 0; this.systems = []; this.inputs = new Map(); this.events = new Map(); this.emitted = new Set(); this.random = new DeterministicStateRandom(options.seed || 1); this.trace = options.trace || new TraceRing({ enabled: false }); this.stateSources = new Map(); this.stats = { frames: 0, ticks: 0, events: 0, duplicateEvents: 0, droppedMicros: 0 };
    }
    addSystem(id, update, priority = 0) { if (typeof update !== "function" && typeof update?.fixedUpdate !== "function") throw new TypeError("Tick system requires an update function"); if (this.systems.some(system => system.id === String(id))) throw new Error(`Duplicate tick system: ${id}`); this.systems.push({ id: String(id), update, priority: Number(priority) || 0 }); this.systems.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id)); return this; }
    registerState(id, capture, restore) { if (typeof capture !== "function" || typeof restore !== "function") throw new TypeError("State source requires capture and restore functions"); this.stateSources.set(String(id), { capture, restore }); return this; }
    setInput(tick, input) { this.inputs.set(Number(tick), cloneCanonical(input)); return this; }
    scheduleEvent(tick, entityId, eventId, payload = null) { const key = `${Number(tick)}:${String(entityId)}:${String(eventId)}`, list = this.events.get(Number(tick)) || []; list.push({ key, entityId: String(entityId), eventId: String(eventId), payload: cloneCanonical(payload) }); list.sort((a, b) => a.key.localeCompare(b.key)); this.events.set(Number(tick), list); return key; }
    runTick(context = null) {
        const tick = this.tick, input = this.inputs.get(tick) ?? null, events = [];
        for (const event of this.events.get(tick) || []) { if (this.emitted.has(event.key)) { this.stats.duplicateEvents++; continue; } this.emitted.add(event.key); events.push(event); this.stats.events++; }
        const frame = { tick, timeMicros: tick * this.stepMicros, dtMicros: this.stepMicros, dt: this.stepMicros / 1000000, input, events, random: this.random, context };
        const finish = this.trace.span("simulation", "tick", { tick });
        for (const system of this.systems) typeof system.update === "function" ? system.update(frame) : system.update.fixedUpdate(frame.dt, frame);
        finish({ systems: this.systems.length }); this.tick++; this.stats.ticks++; return frame;
    }
    runTicks(count, context = null) { const frames = []; for (let index = 0; index < Math.max(0, Number(count) | 0); index++) frames.push(this.runTick(context)); return frames; }
    advance(deltaSeconds, context = null) {
        const incoming = Math.max(0, Math.round(Number(deltaSeconds || 0) * 1000000)), accepted = Math.min(incoming, this.maximumFrameMicros); this.droppedMicros += incoming - accepted; this.accumulatorMicros += accepted; let substeps = 0;
        while (this.accumulatorMicros >= this.stepMicros && substeps < this.maximumSubsteps) { this.runTick(context); this.accumulatorMicros -= this.stepMicros; substeps++; }
        if (this.accumulatorMicros >= this.stepMicros) { const retained = this.accumulatorMicros % this.stepMicros; this.droppedMicros += this.accumulatorMicros - retained; this.accumulatorMicros = retained; }
        this.stats.frames++; this.stats.droppedMicros = this.droppedMicros; return { tick: this.tick, substeps, alpha: this.accumulatorMicros / this.stepMicros, droppedMicros: this.droppedMicros };
    }
    checkpoint() { const state = {}; for (const [id, source] of [...this.stateSources].sort(([a], [b]) => a.localeCompare(b))) state[id] = source.capture(); return deepFreeze({ format: "faoxom-tick-checkpoint-1", tick: this.tick, accumulatorMicros: this.accumulatorMicros, droppedMicros: this.droppedMicros, random: this.random.snapshot(), emitted: [...this.emitted].sort(), state: cloneCanonical(state), fingerprint: fnv1a64(canonicalBytes(state)) }); }
    restore(checkpoint) { if (!checkpoint || checkpoint.format !== "faoxom-tick-checkpoint-1") throw new Error("Invalid tick checkpoint"); if (fnv1a64(canonicalBytes(checkpoint.state)) !== checkpoint.fingerprint) throw new Error("Tick checkpoint fingerprint mismatch"); for (const [id, value] of Object.entries(checkpoint.state)) { const source = this.stateSources.get(id); if (!source) throw new Error(`Missing state source: ${id}`); source.restore(cloneCanonical(value)); } this.tick = checkpoint.tick; this.accumulatorMicros = checkpoint.accumulatorMicros; this.droppedMicros = checkpoint.droppedMicros; this.random.restore(checkpoint.random); this.emitted = new Set(checkpoint.emitted); return this; }
    stateFingerprint() { const state = {}; for (const [id, source] of [...this.stateSources].sort(([a], [b]) => a.localeCompare(b))) state[id] = source.capture(); return fnv1a64(canonicalBytes(state)); }
    report() { return { tickRate: this.tickRate, stepMicros: this.stepMicros, tick: this.tick, systems: this.systems.map(system => ({ id: system.id, priority: system.priority })), scheduledInputs: this.inputs.size, scheduledEvents: [...this.events.values()].reduce((sum, list) => sum + list.length, 0), stats: { ...this.stats } }; }
}

class MemoryGenerationBackend {
    constructor() { this.files = new Map(); this.failAfterWrites = Infinity; this.writes = 0; }
    async write(path, bytes) { if (++this.writes > this.failAfterWrites) throw new Error("Injected generation write failure"); this.files.set(String(path), bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes)); }
    async read(path) { const value = this.files.get(String(path)); if (!value) throw new Error(`Generation file not found: ${path}`); return value.slice(); }
    async remove(path) { this.files.delete(String(path)); }
    async list(prefix = "") { return [...this.files.keys()].filter(path => path.startsWith(prefix)).sort(); }
}

class OPFSGenerationBackend {
    constructor(root) { this.root = root; }
    static async create() { if (!globalThis.navigator?.storage?.getDirectory) throw new Error("OPFS is unavailable"); return new OPFSGenerationBackend(await navigator.storage.getDirectory()); }
    async handle(path, create = false) { const parts = String(path).split("/").filter(Boolean), file = parts.pop(); let directory = this.root; for (const part of parts) directory = await directory.getDirectoryHandle(part, { create }); return { directory, file, handle: await directory.getFileHandle(file, { create }) }; }
    async write(path, bytes) { const { handle } = await this.handle(path, true), writable = await handle.createWritable(); try { await writable.write(bytes); await writable.close(); } catch (error) { await writable.abort?.(); throw error; } }
    async read(path) { const { handle } = await this.handle(path, false), file = await handle.getFile(); return new Uint8Array(await file.arrayBuffer()); }
    async remove(path) { const { directory, file } = await this.handle(path, false); await directory.removeEntry(file); }
    async list(prefix = "") {
        const output = [];
        const walk = async (directory, path) => {
            for await (const [name, handle] of directory.entries()) {
                const child = path ? `${path}/${name}` : name;
                if (handle.kind === "directory") await walk(handle, child); else if (child.startsWith(prefix)) output.push(child);
            }
        };
        await walk(this.root, ""); return output.sort();
    }
}

class IndexedDBGenerationBackend {
    constructor(database, storeName = "files") { this.database = database; this.storeName = storeName; }
    static open(name = "faoxom-project-state", storeName = "files") { return new Promise((resolve, reject) => { if (!globalThis.indexedDB) return reject(new Error("IndexedDB is unavailable")); const request = indexedDB.open(name, 1); request.onupgradeneeded = () => request.result.createObjectStore(storeName); request.onerror = () => reject(request.error); request.onsuccess = () => resolve(new IndexedDBGenerationBackend(request.result, storeName)); }); }
    transaction(mode, action) { return new Promise((resolve, reject) => { const transaction = this.database.transaction(this.storeName, mode), store = transaction.objectStore(this.storeName), request = action(store); let result; request.onerror = () => { try { transaction.abort(); } catch {} reject(request.error); }; request.onsuccess = () => { result = request.result; }; transaction.oncomplete = () => resolve(result); transaction.onabort = () => reject(transaction.error || request.error || new Error("IndexedDB transaction aborted")); transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction failed")); }); }
    async write(path, bytes) { await this.transaction("readwrite", store => store.put((bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)).slice(), String(path))); }
    async read(path) { const value = await this.transaction("readonly", store => store.get(String(path))); if (!value) throw new Error(`Generation file not found: ${path}`); return value instanceof Uint8Array ? value : new Uint8Array(value); }
    async remove(path) { await this.transaction("readwrite", store => store.delete(String(path))); }
    async list(prefix = "") { const keys = await this.transaction("readonly", store => store.getAllKeys()); return keys.map(String).filter(key => key.startsWith(prefix)).sort(); }
}

class AtomicGenerationStore {
    constructor(backend, options = {}) { if (!backend) throw new TypeError("Generation store requires a backend"); this.backend = backend; this.crypto = options.crypto || globalThis.crypto; this.namespace = options.namespace || "faoxom"; this.sequence = 0; this.stats = { saves: 0, loads: 0, recoveries: 0, failed: 0, pruned: 0 }; }
    path(slot, name) { return `${this.namespace}/${String(slot)}/${name}`; }
    async save(slot, value, options = {}) {
        const bytes = canonicalBytes({ format: "faoxom-save-payload-1", value }), digest = await sha256(bytes, this.crypto), generation = `${Date.now().toString(36)}-${(++this.sequence).toString(36)}-${digest.slice(0, 12)}`, payloadPath = this.path(slot, `${generation}.bin`), manifestPath = this.path(slot, `${generation}.json`), pointerPath = this.path(slot, "current");
        const manifest = canonicalBytes({ format: "faoxom-save-generation-1", generation, digest, bytes: bytes.length, metadata: options.metadata || null });
        try {
            await this.backend.write(`${payloadPath}.tmp`, bytes); await this.backend.write(`${manifestPath}.tmp`, manifest);
            const verified = await this.backend.read(`${payloadPath}.tmp`); if (await sha256(verified, this.crypto) !== digest) throw new Error("Save generation verification failed");
            await this.backend.write(payloadPath, verified); await this.backend.write(manifestPath, manifest);
            await this.backend.write(pointerPath, textEncoder.encode(generation));
            await this.backend.remove(`${payloadPath}.tmp`).catch(() => {}); await this.backend.remove(`${manifestPath}.tmp`).catch(() => {});
            this.stats.saves++; return { generation, digest, bytes: bytes.length };
        } catch (error) { this.stats.failed++; throw error; }
    }
    async load(slot) {
        const pointerPath = this.path(slot, "current"), generation = textDecoder.decode(await this.backend.read(pointerPath)), manifest = JSON.parse(textDecoder.decode(await this.backend.read(this.path(slot, `${generation}.json`)))), bytes = await this.backend.read(this.path(slot, `${generation}.bin`));
        if (manifest.format !== "faoxom-save-generation-1" || manifest.generation !== generation || manifest.bytes !== bytes.length || await sha256(bytes, this.crypto) !== manifest.digest) throw new Error("Save generation is corrupt");
        const payload = JSON.parse(textDecoder.decode(bytes)); if (payload.format !== "faoxom-save-payload-1") throw new Error("Unknown save payload format"); this.stats.loads++; return { generation, metadata: manifest.metadata, value: reviveCanonical(payload.value) };
    }
    async recover(slot) {
        const prefix = this.path(slot, ""), files = await this.backend.list(prefix), generations = files.filter(path => path.endsWith(".json") && !path.endsWith(".tmp")).map(path => path.slice(prefix.length, -5)).sort().reverse();
        for (const generation of generations) try { const manifest = JSON.parse(textDecoder.decode(await this.backend.read(this.path(slot, `${generation}.json`)))), bytes = await this.backend.read(this.path(slot, `${generation}.bin`)); if (manifest.bytes === bytes.length && await sha256(bytes, this.crypto) === manifest.digest) { await this.backend.write(this.path(slot, "current"), textEncoder.encode(generation)); this.stats.recoveries++; return this.load(slot); } } catch {}
        throw new Error(`No valid save generation: ${slot}`);
    }
    report() { return { namespace: this.namespace, stats: { ...this.stats } }; }
}

export { AtomicGenerationStore, DeterministicStateRandom, DeterministicTickRuntime, IndexedDBGenerationBackend, MemoryGenerationBackend, OPFSGenerationBackend, PersistentProjectStore, TraceRing, VersionedSchemaRegistry, canonicalBytes, cloneCanonical, fnv1a64, stableStringify };
