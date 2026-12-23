import { ParallelWorkerTaskGraph } from "./ParallelWorkerTaskGraph.js";

class ProductionWorkloadGraph {
    constructor(options) { options = options || {}; this.graph = options.graph || new ParallelWorkerTaskGraph({ pool: options.pool, inlineThreshold: options.inlineThreshold }); this.adapters = new Map; this.order = [ "physics", "animation", "navigation", "npc", "audio", "civilization", "destruction", "assets" ]; this.stats = { frames: 0, subsystemRuns: 0, workerEligible: 0 }; }
    register(name, adapter) { if (!adapter || typeof adapter.run !== "function" && !adapter.workerTask) throw new Error("Production workload adapter requires run or workerTask"); this.adapters.set(name, adapter); return this; }
    install(adapters) { adapters = adapters || {}; for (var index = 0; index < this.order.length; index++) if (adapters[this.order[index]]) this.register(this.order[index], adapters[this.order[index]]); return this; }
    build(context) { this.graph.clear(); var installed = new Set(this.adapters.keys()); this.adapters.forEach(function(adapter, name) { var dependencies = Array.from(adapter.dependencies || []).filter(function(dependency) { return installed.has(dependency); }); this.graph.add(name, { dependencies: dependencies, cost: typeof adapter.cost === "function" ? adapter.cost(context) : Number(adapter.cost || 1), workerTask: adapter.workerTask, payload: adapter.payload ? function(input) { return adapter.payload(context, input.dependencies); } : null, transfer: adapter.transfer ? adapter.transfer(context) : null, run: adapter.run ? function(input) { return adapter.run(context, input.dependencies); } : null, commit: adapter.commit ? function(result) { return adapter.commit(result, context); } : null }); if (adapter.workerTask) this.stats.workerEligible++; }, this); return this; }
    async execute(context) { this.build(context || {}); var result = await this.graph.execute(context || {}); this.stats.frames++; this.stats.subsystemRuns += result.tasks; return result; }
    report() { return { adapters: Array.from(this.adapters.keys()), graph: this.graph.report(), stats: Object.assign({}, this.stats) }; }
}

export { ProductionWorkloadGraph };
