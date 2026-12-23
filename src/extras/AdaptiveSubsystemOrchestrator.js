import { ExactAdaptiveSimulationScheduler } from "./ExactAdaptiveSimulationScheduler.js";

class AdaptiveSubsystemOrchestrator {
    constructor(options) { options = options || {}; this.scheduler = options.scheduler || new ExactAdaptiveSimulationScheduler(options); this.regions = new Map; this.subsystems = [ "physics", "npc", "animation", "audio", "navigation", "civilization", "destruction" ]; this.stats = { regions: 0, updates: 0, materializations: 0 }; }
    addRegion(id, systems, options) { var normalized = {}; for (var index = 0; index < this.subsystems.length; index++) { var name = this.subsystems[index]; if (systems[name]) normalized[name] = systems[name]; } this.regions.set(id, { importance: !options || options.importance === undefined ? 1 : Number(options.importance), semantic: options && options.semantic || {}, systems: normalized }); this.scheduler.add(id, normalized, options); this.stats.regions = this.regions.size; return this; }
    importance(id, observers) { var region = this.regions.get(id); if (!region) return 0; var score = region.importance, semantic = region.semantic; if (semantic.critical || semantic.multiplayerAuthority || semantic.playerOwned) score = 1; if (observers && observers.length && semantic.position) { var nearest = Infinity; for (var index = 0; index < observers.length; index++) nearest = Math.min(nearest, Math.hypot(semantic.position[0] - observers[index][0], semantic.position[1] - observers[index][1], semantic.position[2] - observers[index][2])); var radius = Number(semantic.fullRadius || 100); score = Math.max(score, nearest <= radius ? 1 : radius / Math.max(radius, nearest)); } return Math.max(0, Math.min(1, score)); }
    update(observers) { var orchestrator = this; this.scheduler.update(function(id) { return orchestrator.importance(id, observers); }); this.stats.updates++; return this.report(); }
    emit(id, type, payload, tick) { return this.scheduler.emit(id, type, payload, tick); }
    materialize(id) { this.stats.materializations++; return this.scheduler.materialize(id); }
    snapshot() { return this.scheduler.snapshot(); }
    restore(snapshot, resolver) { this.scheduler.restore(snapshot, resolver); return this; }
    report() { return { subsystems: this.subsystems.slice(), scheduler: this.scheduler.report(), stats: Object.assign({}, this.stats) }; }
}

export { AdaptiveSubsystemOrchestrator };
