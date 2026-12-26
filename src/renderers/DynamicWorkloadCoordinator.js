const DYNAMIC_LANES = Object.freeze([ "static", "skinned", "cloth", "destruction" ]);

function coordinatordistance(a, b) {
    if (!a || !b) return 0;
    var dx = Number(a.x || a[0] || 0) - Number(b.x || b[0] || 0);
    var dy = Number(a.y || a[1] || 0) - Number(b.y || b[1] || 0);
    var dz = Number(a.z || a[2] || 0) - Number(b.z || b[2] || 0);
    return Math.hypot(dx, dy, dz);
}

class DynamicWorkloadCoordinator {
    constructor(options) {
        options = options || {};
        this.records = new Map;
        this.frame = 0;
        this.time = 0;
        this.dormancyFrames = Math.max(1, Number(options.dormancyFrames || 30) | 0);
        this.wakeDistance = Math.max(0, Number(options.wakeDistance || 40));
        this.shadowInvalidator = options.shadowInvalidator || null;
        this.probeVolume = options.probeVolume || null;
        this.boundsSink = options.boundsSink || null;
        this.stats = { registered: 0, frames: 0, updates: 0, skipped: 0, woke: 0, slept: 0, boundsUpdates: 0, shadowInvalidations: 0, probeUpdates: 0 };
    }
    register(id, descriptor) {
        descriptor = descriptor || {};
        if (id === undefined || id === null || this.records.has(id)) throw new Error("Dynamic workload id must be unique");
        var lane = descriptor.lane || "static";
        if (DYNAMIC_LANES.indexOf(lane) === -1) throw new Error("Unsupported dynamic workload lane " + lane);
        var record = {
            id: id, lane: lane, source: descriptor.source || null, update: descriptor.update || null,
            bounds: descriptor.bounds || null, computeBounds: descriptor.computeBounds || null,
            position: descriptor.position || null, active: descriptor.active !== false, dormant: false,
            alwaysUpdate: descriptor.alwaysUpdate === true, castsShadow: descriptor.castsShadow !== false,
            probeLit: descriptor.probeLit !== false, interval: Math.max(1, Number(descriptor.interval || (lane === "static" ? this.dormancyFrames : 1)) | 0),
            unchangedFrames: 0, lastVersion: descriptor.version === undefined ? -1 : descriptor.version,
            version: descriptor.version === undefined ? 0 : descriptor.version, lastBoundsVersion: -1,
            priority: Number(descriptor.priority || 0), metadata: descriptor.metadata || null
        };
        this.records.set(id, record); this.stats.registered = this.records.size; return record;
    }
    unregister(id) { var removed = this.records.delete(id); this.stats.registered = this.records.size; return removed; }
    markDirty(id, version) {
        var record = this.records.get(id); if (!record) return false;
        record.version = version === undefined ? record.version + 1 : version;
        record.unchangedFrames = 0;
        if (record.dormant) { record.dormant = false; this.stats.woke++; }
        return true;
    }
    setActive(id, active) { var record = this.records.get(id); if (!record) return false; record.active = active !== false; if (record.active) this.markDirty(id); return true; }
    shouldWake(record, observer) { return record.dormant && observer && record.position && coordinatordistance(record.position, observer) <= this.wakeDistance; }
    updateBounds(record, result) {
        var bounds = result && result.bounds || (record.computeBounds && record.computeBounds(record.source, record));
        if (!bounds) return false;
        record.bounds = bounds; record.lastBoundsVersion = record.version; this.stats.boundsUpdates++;
        if (this.boundsSink) this.boundsSink(record.id, bounds, record);
        return true;
    }
    invalidateLighting(record, result) {
        var deformed = result === true || result && result.deformed !== false;
        if (!deformed) return;
        if (record.castsShadow && this.shadowInvalidator) { this.shadowInvalidator(record.id, record.bounds, record); this.stats.shadowInvalidations++; }
        if (record.probeLit && this.probeVolume) {
            var sample = this.probeVolume.sample && this.probeVolume.sample(record.position || record.bounds && record.bounds.center || { x: 0, y: 0, z: 0 });
            if (record.source) record.source.probeLighting = sample;
            this.stats.probeUpdates++;
        }
    }
    async tick(delta, context) {
        context = context || {}; this.frame++; this.time += Number(delta || 0); this.stats.frames++;
        var observer = context.observer || context.camera && context.camera.position || null;
        var due = [];
        this.records.forEach(function(record) {
            if (!record.active) return;
            if (this.shouldWake(record, observer)) { record.dormant = false; record.unchangedFrames = 0; this.stats.woke++; }
            if (record.dormant) { this.stats.skipped++; return; }
            if (record.alwaysUpdate || this.frame % record.interval === 0 || record.version !== record.lastVersion) due.push(record);
            else this.stats.skipped++;
        }, this);
        due.sort(function(a, b) { return b.priority - a.priority || DYNAMIC_LANES.indexOf(b.lane) - DYNAMIC_LANES.indexOf(a.lane); });
        for (var index = 0; index < due.length; index++) {
            var record = due[index], previousVersion = record.lastVersion;
            var result = record.update ? await record.update(delta, context, record) : null;
            if (result && result.version !== undefined) record.version = result.version;
            var changed = result === true || result && result.changed !== false || record.version !== previousVersion;
            if (changed) {
                record.unchangedFrames = 0; this.updateBounds(record, result); this.invalidateLighting(record, result);
            } else if (++record.unchangedFrames >= this.dormancyFrames && !record.alwaysUpdate) {
                record.dormant = true; this.stats.slept++;
            }
            record.lastVersion = record.version; this.stats.updates++;
        }
        return { frame: this.frame, updated: due.length, active: this.records.size };
    }
    report() {
        var lanes = { static: 0, skinned: 0, cloth: 0, destruction: 0 }, dormant = 0;
        this.records.forEach(function(record) { lanes[record.lane]++; if (record.dormant) dormant++; });
        return { frame: this.frame, lanes: lanes, dormant: dormant, records: this.records.size, stats: Object.assign({}, this.stats) };
    }
}

export { DYNAMIC_LANES, DynamicWorkloadCoordinator };
