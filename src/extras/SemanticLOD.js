const SLOT_BITS = 20;
const SLOT_MASK = (1 << SLOT_BITS) - 1;
const FLAG_CRITICAL = 1;
const FLAG_FOCUSED = 2;
const FLAG_INTERACTIVE = 4;
const FLAG_VISIBLE = 8;

function finite(value, fallback) {
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function costOf(representation) {
    return {
        triangles: Math.max(0, finite(representation && representation.triangles, 0)),
        drawCalls: Math.max(0, finite(representation && representation.drawCalls, representation ? 1 : 0)),
        memoryBytes: Math.max(0, finite(representation && representation.memoryBytes, 0))
    };
}

class SemanticLODManager {
    constructor(options = {}) {
        this.capacity = Math.max(16, options.capacity | 0 || 256);
        this.count = 0;
        this.frame = 0;
        this.hysteresis = Math.max(0, finite(options.hysteresis, .12));
        this.cooldownFrames = Math.max(0, options.cooldownFrames | 0 || 2);
        this.categoryWeights = Object.assign({ default: 1, environment: .8, prop: 1, character: 1.5, vehicle: 1.35, landmark: 1.7, gameplay: 2 }, options.categoryWeights);
        this.budgets = Object.assign({ triangles: Infinity, drawCalls: Infinity, memoryBytes: Infinity }, options.budgets);
        this.active = new Uint8Array(this.capacity);
        this.generation = new Uint16Array(this.capacity);
        this.positionX = new Float64Array(this.capacity);
        this.positionY = new Float64Array(this.capacity);
        this.positionZ = new Float64Array(this.capacity);
        this.radius = new Float32Array(this.capacity);
        this.importance = new Float32Array(this.capacity);
        this.flags = new Uint8Array(this.capacity);
        this.current = new Uint16Array(this.capacity);
        this.lastChanged = new Uint32Array(this.capacity);
        this.records = new Array(this.capacity);
        this.free = [];
        this.nextSlot = 0;
        this.stats = { registered: 0, removed: 0, selections: 0, transitions: 0, budgetDowngrades: 0, culled: 0 };
        this.lastReport = null;
    }
    grow() {
        if (this.capacity >= SLOT_MASK) throw new Error("SemanticLODManager handle capacity exhausted");
        const next = Math.min(SLOT_MASK, this.capacity * 2);
        for (const name of [ "active", "generation", "positionX", "positionY", "positionZ", "radius", "importance", "flags", "current", "lastChanged" ]) {
            const value = this[name];
            const grown = new value.constructor(next);
            grown.set(value);
            this[name] = grown;
        }
        this.records.length = next;
        this.capacity = next;
    }
    handle(slot) {
        return ((this.generation[slot] << SLOT_BITS) | slot) >>> 0;
    }
    slot(handle) {
        const slot = handle & SLOT_MASK;
        if (slot >= this.capacity || !this.active[slot] || this.generation[slot] !== handle >>> SLOT_BITS) throw new Error("Invalid or stale semantic LOD handle");
        return slot;
    }
    register(options = {}) {
        let slot = this.free.length ? this.free.pop() : this.nextSlot++;
        if (slot >= this.capacity) this.grow();
        const representations = (options.representations || []).map((representation, index) => Object.assign({ id: `lod-${index}`, minPixels: 0 }, representation)).sort((a, b) => finite(b.minPixels, 0) - finite(a.minPixels, 0));
        if (!representations.length) throw new Error("SemanticLODManager requires at least one representation");
        this.active[slot] = 1;
        this.positionX[slot] = finite(options.x, options.position && finite(options.position.x, 0));
        this.positionY[slot] = finite(options.y, options.position && finite(options.position.y, 0));
        this.positionZ[slot] = finite(options.z, options.position && finite(options.position.z, 0));
        this.radius[slot] = Math.max(0, finite(options.radius, 1));
        this.importance[slot] = Math.max(0, finite(options.importance, 1));
        this.flags[slot] = FLAG_VISIBLE | (options.critical ? FLAG_CRITICAL : 0) | (options.focused ? FLAG_FOCUSED : 0) | (options.interactive ? FLAG_INTERACTIVE : 0);
        this.current[slot] = Math.min(representations.length - 1, Math.max(0, options.initialLevel | 0));
        this.lastChanged[slot] = 0;
        this.records[slot] = { category: options.category || "default", representations, object: options.object || null, userData: options.userData, allowCull: options.allowCull !== false };
        this.count++;
        this.stats.registered++;
        this.apply(slot, this.current[slot]);
        return this.handle(slot);
    }
    unregister(handle) {
        const slot = this.slot(handle);
        const record = this.records[slot];
        if (record && record.object) this.apply(slot, record.representations.length);
        this.active[slot] = 0;
        this.records[slot] = null;
        this.generation[slot] = this.generation[slot] + 1 & 4095;
        this.free.push(slot);
        this.count--;
        this.stats.removed++;
        return true;
    }
    update(handle, patch = {}) {
        const slot = this.slot(handle), record = this.records[slot];
        const position = patch.position;
        if (patch.x !== undefined || position) this.positionX[slot] = finite(patch.x, finite(position && position.x, this.positionX[slot]));
        if (patch.y !== undefined || position) this.positionY[slot] = finite(patch.y, finite(position && position.y, this.positionY[slot]));
        if (patch.z !== undefined || position) this.positionZ[slot] = finite(patch.z, finite(position && position.z, this.positionZ[slot]));
        if (patch.radius !== undefined) this.radius[slot] = Math.max(0, finite(patch.radius, this.radius[slot]));
        if (patch.importance !== undefined) this.importance[slot] = Math.max(0, finite(patch.importance, this.importance[slot]));
        if (patch.category !== undefined) record.category = patch.category;
        for (const [ name, bit ] of [ [ "critical", FLAG_CRITICAL ], [ "focused", FLAG_FOCUSED ], [ "interactive", FLAG_INTERACTIVE ], [ "visible", FLAG_VISIBLE ] ]) if (patch[name] !== undefined) this.flags[slot] = patch[name] ? this.flags[slot] | bit : this.flags[slot] & ~bit;
        return this;
    }
    semanticScore(slot) {
        const record = this.records[slot], flags = this.flags[slot];
        let score = this.importance[slot] * finite(this.categoryWeights[record.category], 1);
        if (flags & FLAG_CRITICAL) score *= 4;
        if (flags & FLAG_FOCUSED) score *= 2;
        if (flags & FLAG_INTERACTIVE) score *= 1.5;
        return score;
    }
    desiredLevel(slot, camera) {
        const record = this.records[slot], representations = record.representations;
        if (!(this.flags[slot] & FLAG_VISIBLE)) return { level: representations.length, distance: Infinity, pixels: 0, effectivePixels: 0 };
        const dx = this.positionX[slot] - camera.x, dy = this.positionY[slot] - camera.y, dz = this.positionZ[slot] - camera.z;
        const distance = Math.max(.0001, Math.sqrt(dx * dx + dy * dy + dz * dz) - this.radius[slot]);
        const scale = finite(camera.viewportHeight, 1080) / (2 * Math.tan(finite(camera.fovY, Math.PI / 3) * .5));
        const pixels = this.radius[slot] * scale / distance;
        const effectivePixels = pixels * Math.sqrt(Math.max(.01, this.semanticScore(slot)));
        let desired = representations.length - 1;
        for (let level = 0; level < representations.length; level++) if (effectivePixels >= finite(representations[level].minPixels, 0)) { desired = level; break; }
        const current = this.current[slot];
        if (desired < current && this.frame - this.lastChanged[slot] < this.cooldownFrames) desired = current;
        if (desired < current && effectivePixels < finite(representations[desired].minPixels, 0) * (1 + this.hysteresis)) desired = current;
        if (desired > current && current < representations.length && effectivePixels > finite(representations[current].minPixels, 0) * (1 - this.hysteresis)) desired = current;
        return { level: desired, distance, pixels, effectivePixels };
    }
    select(camera = {}, budgets = this.budgets) {
        const view = { x: finite(camera.x, camera.position && finite(camera.position.x, 0)), y: finite(camera.y, camera.position && finite(camera.position.y, 0)), z: finite(camera.z, camera.position && finite(camera.position.z, 0)), fovY: camera.fovY, viewportHeight: camera.viewportHeight };
        const selected = [], totals = { triangles: 0, drawCalls: 0, memoryBytes: 0 };
        for (let slot = 0; slot < this.nextSlot; slot++) {
            if (!this.active[slot]) continue;
            const desired = this.desiredLevel(slot, view), record = this.records[slot], representation = record.representations[desired.level] || null, cost = costOf(representation);
            const item = { slot, handle: this.handle(slot), level: desired.level, score: this.semanticScore(slot), distance: desired.distance, pixels: desired.pixels, effectivePixels: desired.effectivePixels, cost };
            selected.push(item);
            totals.triangles += cost.triangles; totals.drawCalls += cost.drawCalls; totals.memoryBytes += cost.memoryBytes;
        }
        const limits = { triangles: Math.max(0, finite(budgets.triangles, Infinity)), drawCalls: Math.max(0, finite(budgets.drawCalls, Infinity)), memoryBytes: Math.max(0, finite(budgets.memoryBytes, Infinity)) };
        const over = () => totals.triangles > limits.triangles || totals.drawCalls > limits.drawCalls || totals.memoryBytes > limits.memoryBytes;
        while (over()) {
            let choice = null;
            for (const item of selected) {
                const record = this.records[item.slot], nextLevel = item.level + 1;
                if (nextLevel > record.representations.length || nextLevel === record.representations.length && (!record.allowCull || this.flags[item.slot] & FLAG_CRITICAL)) continue;
                const nextCost = costOf(record.representations[nextLevel] || null);
                const saving = item.cost.triangles - nextCost.triangles + (item.cost.drawCalls - nextCost.drawCalls) * 1000 + (item.cost.memoryBytes - nextCost.memoryBytes) / 1024;
                if (saving <= 0) continue;
                const penalty = item.score * Math.max(1, item.effectivePixels) / saving;
                if (!choice || penalty < choice.penalty || penalty === choice.penalty && item.handle < choice.item.handle) choice = { item, nextLevel, nextCost, penalty };
            }
            if (!choice) break;
            const item = choice.item;
            totals.triangles += choice.nextCost.triangles - item.cost.triangles; totals.drawCalls += choice.nextCost.drawCalls - item.cost.drawCalls; totals.memoryBytes += choice.nextCost.memoryBytes - item.cost.memoryBytes;
            item.level = choice.nextLevel; item.cost = choice.nextCost; item.budgetLimited = true;
            this.stats.budgetDowngrades++;
        }
        let transitions = 0, culled = 0;
        for (const item of selected) {
            if (item.level !== this.current[item.slot]) {
                this.current[item.slot] = item.level;
                this.lastChanged[item.slot] = this.frame;
                this.apply(item.slot, item.level);
                transitions++;
            }
            if (item.level >= this.records[item.slot].representations.length) culled++;
            item.representation = this.records[item.slot].representations[item.level] || null;
            delete item.slot;
            delete item.cost;
        }
        this.frame++;
        this.stats.selections++;
        this.stats.transitions += transitions;
        this.stats.culled = culled;
        this.lastReport = { frame: this.frame, totals, limits, withinBudget: !over(), transitions, culled, selected };
        return this.lastReport;
    }
    apply(slot, level) {
        const record = this.records[slot];
        if (!record || !record.object) return;
        const objects = Array.isArray(record.object) ? record.object : record.object.levels || record.object.children || [ record.object ];
        for (let index = 0; index < objects.length; index++) if (objects[index]) objects[index].visible = index === level;
    }
    gpuSnapshot() {
        const data = new Float32Array(this.count * 8);
        let offset = 0;
        for (let slot = 0; slot < this.nextSlot; slot++) if (this.active[slot]) {
            data[offset++] = this.positionX[slot]; data[offset++] = this.positionY[slot]; data[offset++] = this.positionZ[slot]; data[offset++] = this.radius[slot];
            data[offset++] = this.current[slot]; data[offset++] = this.semanticScore(slot); data[offset++] = this.flags[slot]; data[offset++] = this.handle(slot);
        }
        return data;
    }
    report() {
        return { count: this.count, capacity: this.capacity, frame: this.frame, stats: Object.assign({}, this.stats), lastSelection: this.lastReport };
    }
    clear() {
        for (let slot = 0; slot < this.nextSlot; slot++) if (this.active[slot]) this.unregister(this.handle(slot));
        return this;
    }
}

export { SemanticLODManager };
