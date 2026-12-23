import { IncrementalStateArchive } from "./IncrementalStateArchive.js";

class IncrementalRollbackStore {
    constructor(options) { options = options || {}; this.archive = options.archive || new IncrementalStateArchive(options); this.capacity = Math.max(2, Math.floor(options.capacity || 120)); this.checkpoints = new Map; this.order = []; this.latest = null; this.stats = { captures: 0, restores: 0, pruned: 0, corrections: 0 }; }
    capture(tick, providers) { var sections = {}; for (var name in providers) sections[name] = typeof providers[name] === "function" ? providers[name]() : providers[name] && providers[name].snapshot ? providers[name].snapshot() : providers[name]; var manifest = this.archive.capture(sections, { tick: tick, base: this.latest }); this.checkpoints.set(tick, manifest.id); this.order.push(tick); this.order.sort(function(a, b) { return a - b; }); this.latest = manifest.id; while (this.order.length > this.capacity) { this.checkpoints.delete(this.order.shift()); this.stats.pruned++; } this.stats.captures++; return manifest; }
    nearest(tick) { var selected = null; for (var index = 0; index < this.order.length; index++) if (this.order[index] <= tick) selected = this.order[index]; else break; return selected; }
    restore(tick, handlers) { var checkpoint = this.nearest(tick); if (checkpoint === null) return null; var result = this.archive.restore(this.checkpoints.get(checkpoint), handlers); this.stats.restores++; return { tick: checkpoint, result: result }; }
    correct(tick, packet, handlers) { var id = this.archive.import(packet), result = this.archive.restore(id, handlers); this.checkpoints.set(tick, id); if (this.order.indexOf(tick) === -1) this.order.push(tick); this.order.sort(function(a, b) { return a - b; }); this.stats.corrections++; return result; }
    packet(tick) { var checkpoint = this.nearest(tick); if (checkpoint === null) return null; return this.archive.export(this.checkpoints.get(checkpoint)); }
    report() { return { capacity: this.capacity, checkpoints: this.order.slice(), latest: this.latest, archive: this.archive.report(), stats: Object.assign({}, this.stats) }; }
}

export { IncrementalRollbackStore };
