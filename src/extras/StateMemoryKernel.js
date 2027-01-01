import { canonicalBytes, cloneCanonical, fnv1a64, stableStringify } from "./ProjectStateKernel.js";

function toBytes(value) {
    if (value instanceof Uint8Array) return value;
    if (value instanceof ArrayBuffer) return new Uint8Array(value);
    if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    throw new TypeError("State memory writes require an ArrayBuffer or typed array");
}

class CopyOnWritePageArena {
    constructor(options = {}) {
        this.pageSize = Math.max(256, Number(options.pageSize || 4096) | 0);
        this.maximumBytes = Math.max(this.pageSize, Number(options.maximumBytes || 256 * 1024 * 1024));
        this.length = 0; this.nextPhysical = 1; this.physical = new Map(); this.branches = new Map([[String(options.root || "main"), []]]);
        this.stats = { reservedBytes: 0, physicalBytes: 0, forks: 0, releases: 0, writes: 0, bytesWritten: 0, copiedPages: 0, sharedPages: 0 };
    }
    createPhysical(source) {
        if ((this.physical.size + 1) * this.pageSize > this.maximumBytes) throw new RangeError("Copy-on-write arena exceeds physical memory budget");
        const id = this.nextPhysical++, bytes = source ? source.slice() : new Uint8Array(this.pageSize);
        this.physical.set(id, { bytes, references: 0 }); this.stats.physicalBytes = this.physical.size * this.pageSize; return id;
    }
    retain(id) { const page = this.physical.get(id); if (!page) throw new Error(`Unknown physical page ${id}`); page.references++; }
    releasePhysical(id) { const page = this.physical.get(id); if (!page) return; if (--page.references <= 0) this.physical.delete(id); this.stats.physicalBytes = this.physical.size * this.pageSize; }
    table(branch) { const table = this.branches.get(String(branch)); if (!table) throw new Error(`Unknown memory branch: ${branch}`); return table; }
    reserve(byteLength) {
        byteLength = Math.max(0, Number(byteLength) | 0); const address = this.length, target = this.length + byteLength;
        if (target > this.maximumBytes) throw new RangeError("Copy-on-write arena exceeds virtual memory budget");
        const required = Math.ceil(target / this.pageSize), existing = Math.ceil(this.length / this.pageSize);
        for (let logical = existing; logical < required; logical++) {
            const physical = this.createPhysical();
            for (const table of this.branches.values()) { table.push(physical); this.retain(physical); }
        }
        this.length = target; this.stats.reservedBytes = this.length; return { address, byteLength };
    }
    fork(name, source = "main") {
        name = String(name); if (this.branches.has(name)) throw new Error(`Memory branch already exists: ${name}`);
        const table = this.table(source).slice(); for (const id of table) this.retain(id); this.branches.set(name, table); this.stats.forks++; this.updateShared(); return this;
    }
    release(name) {
        name = String(name); if (!this.branches.has(name)) return false; if (this.branches.size === 1) throw new Error("Cannot release the final memory branch");
        for (const id of this.branches.get(name)) this.releasePhysical(id); this.branches.delete(name); this.stats.releases++; this.updateShared(); return true;
    }
    ensurePrivate(table, logical) {
        const id = table[logical], page = this.physical.get(id); if (page.references === 1) return page;
        const replacement = this.createPhysical(page.bytes); this.retain(replacement); this.releasePhysical(id); table[logical] = replacement; this.stats.copiedPages++; return this.physical.get(replacement);
    }
    write(branch, address, value) {
        const bytes = toBytes(value), table = this.table(branch); address = Number(address) | 0;
        if (address < 0 || address + bytes.length > this.length) throw new RangeError("Copy-on-write write is outside reserved memory");
        let sourceOffset = 0;
        while (sourceOffset < bytes.length) {
            const absolute = address + sourceOffset, logical = Math.floor(absolute / this.pageSize), pageOffset = absolute % this.pageSize, count = Math.min(bytes.length - sourceOffset, this.pageSize - pageOffset), page = this.ensurePrivate(table, logical);
            page.bytes.set(bytes.subarray(sourceOffset, sourceOffset + count), pageOffset); sourceOffset += count;
        }
        this.stats.writes++; this.stats.bytesWritten += bytes.length; this.updateShared(); return this;
    }
    read(branch, address, byteLength) {
        const table = this.table(branch); address = Number(address) | 0; byteLength = Number(byteLength) | 0;
        if (address < 0 || byteLength < 0 || address + byteLength > this.length) throw new RangeError("Copy-on-write read is outside reserved memory");
        const output = new Uint8Array(byteLength); let outputOffset = 0;
        while (outputOffset < byteLength) {
            const absolute = address + outputOffset, logical = Math.floor(absolute / this.pageSize), pageOffset = absolute % this.pageSize, count = Math.min(byteLength - outputOffset, this.pageSize - pageOffset), page = this.physical.get(table[logical]);
            output.set(page.bytes.subarray(pageOffset, pageOffset + count), outputOffset); outputOffset += count;
        }
        return output;
    }
    fingerprint(branch) { const table = this.table(branch), hashes = table.map(id => fnv1a64(this.physical.get(id).bytes)); return fnv1a64(canonicalBytes({ length: this.length, hashes })); }
    updateShared() { this.stats.sharedPages = [...this.physical.values()].filter(page => page.references > 1).length; }
    report() { this.updateShared(); return { pageSize: this.pageSize, virtualBytes: this.length, physicalPages: this.physical.size, branches: [...this.branches.keys()].sort(), maximumBytes: this.maximumBytes, stats: { ...this.stats } }; }
}

class GenerationalHandlePool {
    constructor(options = {}) { this.maximumHandles = Math.max(1, Number(options.maximumHandles || 1048576) | 0); this.slots = []; this.dense = []; this.free = []; this.stats = { created: 0, removed: 0, reused: 0, staleRejects: 0, moves: 0 }; }
    create(value) {
        let index, slot;
        if (this.free.length) { index = this.free.pop(); slot = this.slots[index]; this.stats.reused++; }
        else { if (this.slots.length >= this.maximumHandles) throw new RangeError("Generational handle pool is full"); index = this.slots.length; slot = { generation: 1, dense: -1, active: false }; this.slots.push(slot); }
        slot.active = true; slot.dense = this.dense.length; this.dense.push({ value, slot: index }); this.stats.created++; return Object.freeze({ index, generation: slot.generation });
    }
    slot(handle) {
        const slot = handle && this.slots[handle.index];
        if (!slot || !slot.active || slot.generation !== handle.generation) { this.stats.staleRejects++; return null; }
        return slot;
    }
    has(handle) { return !!this.slot(handle); }
    get(handle) { const slot = this.slot(handle); if (!slot) throw new Error("Stale or invalid generational handle"); return this.dense[slot.dense].value; }
    set(handle, value) { const slot = this.slot(handle); if (!slot) throw new Error("Stale or invalid generational handle"); this.dense[slot.dense].value = value; return this; }
    remove(handle) {
        const slot = this.slot(handle); if (!slot) return false; const denseIndex = slot.dense, last = this.dense.pop();
        if (denseIndex < this.dense.length) { this.dense[denseIndex] = last; this.slots[last.slot].dense = denseIndex; this.stats.moves++; }
        slot.active = false; slot.dense = -1; slot.generation = (slot.generation + 1) >>> 0 || 1; this.free.push(handle.index); this.stats.removed++; return true;
    }
    entries() { return this.dense.map(entry => ({ handle: Object.freeze({ index: entry.slot, generation: this.slots[entry.slot].generation }), value: entry.value })); }
    snapshot() { return { format: "faoxom-handle-pool-1", maximumHandles: this.maximumHandles, slots: this.slots.map(slot => ({ ...slot })), dense: cloneCanonical(this.dense), free: this.free.slice(), stats: { ...this.stats } }; }
    restore(snapshot) { if (!snapshot || snapshot.format !== "faoxom-handle-pool-1") throw new Error("Invalid handle pool snapshot"); this.maximumHandles = snapshot.maximumHandles; this.slots = snapshot.slots.map(slot => ({ ...slot })); this.dense = cloneCanonical(snapshot.dense); this.free = snapshot.free.slice(); this.stats = { ...snapshot.stats }; return this; }
    report() { return { active: this.dense.length, slots: this.slots.length, free: this.free.length, maximumHandles: this.maximumHandles, stats: { ...this.stats } }; }
}

class DirtyHierarchy {
    constructor(options = {}) { this.maximumNodes = Math.max(1, Number(options.maximumNodes || 1048576) | 0); this.nodes = []; this.ids = new Map(); this.dirty = new Uint32Array(1); this.order = []; this.compiled = false; this.stats = { marks: 0, propagated: 0, consumes: 0, rebuilds: 0 }; }
    register(id, parent = null) { id = String(id); if (this.ids.has(id)) throw new Error(`Dirty hierarchy node already exists: ${id}`); if (this.nodes.length >= this.maximumNodes) throw new RangeError("Dirty hierarchy is full"); if (parent != null && !this.ids.has(String(parent))) throw new Error(`Unknown dirty hierarchy parent: ${parent}`); const index = this.nodes.length, parentIndex = parent == null ? -1 : this.ids.get(String(parent)); this.nodes.push({ id, parent: parentIndex, depth: 0 }); this.ids.set(id, index); this.compiled = false; this.resizeBits(); return this; }
    resizeBits() { const words = Math.max(1, Math.ceil(this.nodes.length / 32)); if (words > this.dirty.length) { const next = new Uint32Array(words); next.set(this.dirty); this.dirty = next; } }
    compile() {
        const visiting = new Uint8Array(this.nodes.length), depth = index => { if (index < 0) return -1; if (visiting[index] === 1) throw new Error("Dirty hierarchy contains a cycle"); if (visiting[index] === 2) return this.nodes[index].depth; visiting[index] = 1; const value = depth(this.nodes[index].parent) + 1; this.nodes[index].depth = value; visiting[index] = 2; return value; };
        for (let index = 0; index < this.nodes.length; index++) depth(index); this.order = this.nodes.map((_, index) => index).sort((a, b) => this.nodes[a].depth - this.nodes[b].depth || this.nodes[a].id.localeCompare(this.nodes[b].id)); this.compiled = true; this.stats.rebuilds++; return this;
    }
    isDirtyIndex(index) { return !!(this.dirty[index >>> 5] & (1 << (index & 31))); }
    setDirtyIndex(index) { this.dirty[index >>> 5] |= 1 << (index & 31); }
    mark(id) { const index = this.ids.get(String(id)); if (index == null) throw new Error(`Unknown dirty hierarchy node: ${id}`); if (!this.isDirtyIndex(index)) { this.setDirtyIndex(index); this.stats.marks++; } return this; }
    propagate() { if (!this.compiled) this.compile(); for (const index of this.order) { const parent = this.nodes[index].parent; if (parent >= 0 && this.isDirtyIndex(parent) && !this.isDirtyIndex(index)) { this.setDirtyIndex(index); this.stats.propagated++; } } return this; }
    consume(options = {}) { this.propagate(); const ids = []; for (const index of this.order) if (this.isDirtyIndex(index)) ids.push(this.nodes[index].id); if (options.clear !== false) this.dirty.fill(0); this.stats.consumes++; return ids; }
    clear(id) { if (id == null) this.dirty.fill(0); else { const index = this.ids.get(String(id)); if (index != null) this.dirty[index >>> 5] &= ~(1 << (index & 31)); } return this; }
    report() { return { nodes: this.nodes.length, dirty: this.nodes.reduce((sum, _, index) => sum + Number(this.isDirtyIndex(index)), 0), levels: this.nodes.reduce((max, node) => Math.max(max, node.depth + 1), 0), stats: { ...this.stats } }; }
}

function morton3D(x, y, z) {
    x = BigInt(x); y = BigInt(y); z = BigInt(z); let code = 0n;
    for (let bit = 0n; bit < 21n; bit++) code |= ((x >> bit) & 1n) << (3n * bit) | ((y >> bit) & 1n) << (3n * bit + 1n) | ((z >> bit) & 1n) << (3n * bit + 2n);
    return code;
}

class MortonSpatialIndex {
    constructor(options = {}) { this.cellSize = Math.max(1e-9, Number(options.cellSize || 1)); this.bias = 1 << 20; this.maximumCellsPerQuery = Math.max(1, Number(options.maximumCellsPerQuery || 262144) | 0); this.records = new Map(); this.cells = new Map(); this.stats = { inserts: 0, updates: 0, removes: 0, queries: 0, cellsVisited: 0 }; }
    coordinate(value) { const integer = Math.floor(Number(value) / this.cellSize) + this.bias; if (integer < 0 || integer >= 1 << 21) throw new RangeError("Spatial coordinate exceeds 21-bit Morton domain"); return integer; }
    code(position) { return morton3D(this.coordinate(position[0]), this.coordinate(position[1]), this.coordinate(position[2])); }
    insert(id, position, value = null) { id = String(id); if (this.records.has(id)) throw new Error(`Spatial record already exists: ${id}`); const coordinates = [Number(position[0]), Number(position[1]), Number(position[2])], code = this.code(coordinates), key = code.toString(); this.records.set(id, { id, position: coordinates, value, code }); const cell = this.cells.get(key) || new Set(); cell.add(id); this.cells.set(key, cell); this.stats.inserts++; return this; }
    update(id, position) { id = String(id); const record = this.records.get(id); if (!record) throw new Error(`Unknown spatial record: ${id}`); const coordinates = [Number(position[0]), Number(position[1]), Number(position[2])], code = this.code(coordinates); if (code !== record.code) { const old = this.cells.get(record.code.toString()); old.delete(id); if (!old.size) this.cells.delete(record.code.toString()); const cell = this.cells.get(code.toString()) || new Set(); cell.add(id); this.cells.set(code.toString(), cell); record.code = code; } record.position = coordinates; this.stats.updates++; return this; }
    remove(id) { id = String(id); const record = this.records.get(id); if (!record) return false; const cell = this.cells.get(record.code.toString()); cell.delete(id); if (!cell.size) this.cells.delete(record.code.toString()); this.records.delete(id); this.stats.removes++; return true; }
    queryRadius(center, radius) {
        center = [Number(center[0]), Number(center[1]), Number(center[2])]; radius = Math.max(0, Number(radius)); const minimum = center.map(value => this.coordinate(value - radius)), maximum = center.map(value => this.coordinate(value + radius)), cellCount = (maximum[0] - minimum[0] + 1) * (maximum[1] - minimum[1] + 1) * (maximum[2] - minimum[2] + 1);
        if (cellCount > this.maximumCellsPerQuery) throw new RangeError("Spatial query exceeds cell budget"); const squared = radius * radius, output = [];
        for (let x = minimum[0]; x <= maximum[0]; x++) for (let y = minimum[1]; y <= maximum[1]; y++) for (let z = minimum[2]; z <= maximum[2]; z++) { this.stats.cellsVisited++; const cell = this.cells.get(morton3D(x, y, z).toString()); if (!cell) continue; for (const id of cell) { const record = this.records.get(id), dx = record.position[0] - center[0], dy = record.position[1] - center[1], dz = record.position[2] - center[2]; if (dx * dx + dy * dy + dz * dz <= squared) output.push(record); } }
        this.stats.queries++; return output.sort((a, b) => a.id.localeCompare(b.id));
    }
    ordered() { return [...this.records.values()].sort((a, b) => a.code < b.code ? -1 : a.code > b.code ? 1 : a.id.localeCompare(b.id)); }
    report() { return { records: this.records.size, cells: this.cells.size, cellSize: this.cellSize, maximumCellsPerQuery: this.maximumCellsPerQuery, stats: { ...this.stats } }; }
}

class CausalMutationGraph {
    constructor(options = {}) { this.maximumMutations = Math.max(1, Number(options.maximumMutations || 1048576) | 0); this.mutations = new Map(); this.children = new Map(); this.actorClocks = new Map(); this.sequence = 0; this.stats = { appended: 0, traversed: 0, replayed: 0, compacted: 0 }; }
    append(options = {}) {
        if (this.mutations.size >= this.maximumMutations) throw new RangeError("Causal mutation graph is full"); const actor = String(options.actor || "system"), clock = Math.max(Number(options.clock || 0), (this.actorClocks.get(actor) || 0) + 1), dependencies = [...new Set(options.dependencies || [])].map(String).sort();
        for (const dependency of dependencies) if (!this.mutations.has(dependency)) throw new Error(`Unknown causal dependency: ${dependency}`);
        const descriptor = { format: "faoxom-causal-mutation-1", actor, clock, tick: Number(options.tick || 0), operation: String(options.operation || "set"), target: String(options.target || "world"), payload: cloneCanonical(options.payload), dependencies }, id = fnv1a64(canonicalBytes(descriptor));
        if (this.mutations.has(id)) {
            const existing = this.mutations.get(id), comparable = ({ sequence, id, ...value }) => value;
            if (stableStringify(comparable(existing)) !== stableStringify(descriptor)) throw new Error(`Causal mutation fingerprint collision: ${id}`);
            return existing;
        }
        const mutation = Object.freeze({ ...descriptor, id, sequence: ++this.sequence }); this.mutations.set(id, mutation); this.actorClocks.set(actor, clock);
        for (const dependency of dependencies) { const children = this.children.get(dependency) || new Set(); children.add(id); this.children.set(dependency, children); }
        this.stats.appended++; return mutation;
    }
    affected(ids, options = {}) { const pending = [...ids].map(String), visited = new Set(); while (pending.length) { const id = pending.shift(); if (visited.has(id)) continue; if (!this.mutations.has(id)) { if (options.ignoreMissing) continue; throw new Error(`Unknown causal mutation: ${id}`); } visited.add(id); for (const child of this.children.get(id) || []) pending.push(child); } this.stats.traversed += visited.size; return [...visited].map(id => this.mutations.get(id)).sort((a, b) => a.tick - b.tick || a.clock - b.clock || a.actor.localeCompare(b.actor) || a.id.localeCompare(b.id)); }
    replay(ids, apply, context = null) { if (typeof apply !== "function") throw new TypeError("Causal replay requires apply()"); const mutations = this.affected(ids), results = []; for (const mutation of mutations) results.push(apply(mutation, context)); this.stats.replayed += mutations.length; return { mutations, results }; }
    compact(beforeTick, summarize) {
        if (typeof summarize !== "function") throw new TypeError("Causal compaction requires summarize()"); const candidates = [...this.mutations.values()].filter(mutation => mutation.tick < beforeTick && !(this.children.get(mutation.id)?.size)); const summary = summarize(candidates.map(cloneCanonical));
        for (const mutation of candidates) { this.mutations.delete(mutation.id); this.children.delete(mutation.id); this.stats.compacted++; } return { removed: candidates.length, summary };
    }
    report() { return { mutations: this.mutations.size, actors: Object.fromEntries([...this.actorClocks].sort()), maximumMutations: this.maximumMutations, stats: { ...this.stats } }; }
}

class MemoryBudgetLedger {
    constructor(options = {}) { this.budgets = new Map(Object.entries(options.budgets || {}).map(([key, value]) => [key, Math.max(0, Number(value))])); this.allocations = new Map(); this.used = new Map(); this.highWater = new Map(); this.sequence = 0; this.stats = { allocated: 0, released: 0, rejected: 0 }; }
    setBudget(category, bytes) { this.budgets.set(String(category), Math.max(0, Number(bytes))); return this; }
    allocate(category, bytes, metadata = null) { category = String(category); bytes = Math.max(0, Number(bytes)); const next = (this.used.get(category) || 0) + bytes, budget = this.budgets.get(category); if (budget != null && next > budget) { this.stats.rejected++; throw new RangeError(`Memory budget exceeded for ${category}: ${next}/${budget}`); } const id = `${category}:${++this.sequence}`; this.allocations.set(id, { category, bytes, metadata }); this.used.set(category, next); this.highWater.set(category, Math.max(this.highWater.get(category) || 0, next)); this.stats.allocated++; return id; }
    resize(id, bytes) { const allocation = this.allocations.get(String(id)); if (!allocation) throw new Error(`Unknown memory allocation: ${id}`); const current = this.used.get(allocation.category) || 0, next = current - allocation.bytes + Math.max(0, Number(bytes)), budget = this.budgets.get(allocation.category); if (budget != null && next > budget) { this.stats.rejected++; throw new RangeError(`Memory budget exceeded for ${allocation.category}: ${next}/${budget}`); } allocation.bytes = Math.max(0, Number(bytes)); this.used.set(allocation.category, next); this.highWater.set(allocation.category, Math.max(this.highWater.get(allocation.category) || 0, next)); return this; }
    release(id) { const allocation = this.allocations.get(String(id)); if (!allocation) return false; this.allocations.delete(String(id)); this.used.set(allocation.category, (this.used.get(allocation.category) || 0) - allocation.bytes); this.stats.released++; return true; }
    pressure(category) { const budget = this.budgets.get(String(category)), used = this.used.get(String(category)) || 0; return budget ? used / budget : 0; }
    report() { const categories = [...new Set([...this.budgets.keys(), ...this.used.keys()])].sort().map(category => ({ category, used: this.used.get(category) || 0, budget: this.budgets.get(category) ?? null, highWater: this.highWater.get(category) || 0, pressure: this.pressure(category) })); return { allocations: this.allocations.size, categories, stats: { ...this.stats } }; }
}

class QualityFallbackController {
    constructor(options = {}) { this.levels = []; this.current = null; this.minimumDwellFrames = Math.max(0, Number(options.minimumDwellFrames || 30) | 0); this.upgradeThreshold = Number(options.upgradeThreshold || .75); this.downgradeThreshold = Number(options.downgradeThreshold || 1); this.frame = 0; this.lastChange = -Infinity; this.stats = { evaluations: 0, upgrades: 0, downgrades: 0 }; }
    addLevel(id, options = {}) { if (this.levels.some(level => level.id === String(id))) throw new Error(`Quality level already exists: ${id}`); this.levels.push({ id: String(id), rank: Number(options.rank || 0), maximumFrameMs: Number(options.maximumFrameMs || Infinity), maximumMemoryPressure: Number(options.maximumMemoryPressure || 1), values: cloneCanonical(options.values || {}) }); this.levels.sort((a, b) => b.rank - a.rank || a.id.localeCompare(b.id)); if (!this.current) this.current = this.levels[this.levels.length - 1]?.id || null; return this; }
    evaluate(metrics = {}) {
        this.frame++; this.stats.evaluations++; if (!this.levels.length) throw new Error("Quality fallback controller has no levels");
        const frameMs = Number(metrics.frameMs || 0), memoryPressure = Number(metrics.memoryPressure || 0), currentIndex = this.levels.findIndex(level => level.id === this.current), current = this.levels[currentIndex], dwell = this.frame - this.lastChange >= this.minimumDwellFrames;
        const fitting = this.levels.filter(level => frameMs <= level.maximumFrameMs && memoryPressure <= level.maximumMemoryPressure), required = fitting[0] || this.levels[this.levels.length - 1], requiredIndex = this.levels.indexOf(required);
        if (requiredIndex > currentIndex && (frameMs > current.maximumFrameMs * this.downgradeThreshold || memoryPressure > current.maximumMemoryPressure) && dwell) { this.current = required.id; this.lastChange = this.frame; this.stats.downgrades++; }
        else if (requiredIndex < currentIndex && dwell) {
            const better = this.levels.slice(0, currentIndex).filter(level => frameMs <= level.maximumFrameMs * this.upgradeThreshold && memoryPressure <= level.maximumMemoryPressure * this.upgradeThreshold);
            if (better.length) { const selectedIndex = Math.max(currentIndex - 1, this.levels.indexOf(better[0])); this.current = this.levels[selectedIndex].id; this.lastChange = this.frame; this.stats.upgrades++; }
        }
        const selected = this.levels.find(level => level.id === this.current); return { changed: selected.id !== current.id, id: selected.id, values: cloneCanonical(selected.values), frame: this.frame };
    }
    report() { return { current: this.current, levels: cloneCanonical(this.levels), minimumDwellFrames: this.minimumDwellFrames, stats: { ...this.stats } }; }
}

export { CausalMutationGraph, CopyOnWritePageArena, DirtyHierarchy, GenerationalHandlePool, MemoryBudgetLedger, MortonSpatialIndex, QualityFallbackController, morton3D };
