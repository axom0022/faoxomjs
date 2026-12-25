var faoxomcostclock = function() {
    return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
};

class ExecutionCostModel {
    constructor(options) {
        options = options || {};
        this.capacity = Math.max(16, Number(options.capacity || 128) | 0);
        this.samplerate = Math.max(1, Number(options.sampleRate || 8) | 0);
        this.alpha = Math.max(.001, Math.min(1, Number(options.alpha === undefined ? .125 : options.alpha)));
        this.budgetms = Math.max(.001, Number(options.measurementBudgetMs || .05));
        this.hysteresis = Math.max(0, Number(options.hysteresis === undefined ? .08 : options.hysteresis));
        this.confidencefloor = Math.max(1, Number(options.confidenceSamples || 8) | 0);
        this.names = new Array(this.capacity);
        this.indices = new Map;
        this.average = new Float64Array(this.capacity);
        this.variance = new Float64Array(this.capacity);
        this.minimum = new Float64Array(this.capacity);
        this.maximum = new Float64Array(this.capacity);
        this.total = new Float64Array(this.capacity);
        this.work = new Float64Array(this.capacity);
        this.saved = new Float64Array(this.capacity);
        this.samples = new Uint32Array(this.capacity);
        this.calls = new Uint32Array(this.capacity);
        this.count = 0;
        this.frame = 0;
        this.frameactive = false;
        this.sampleactive = false;
        this.measurementms = 0;
        this.measurementema = 0;
        this.framebegin = 0;
        this.lastlane = "compiled";
        this.laneframes = 0;
        this.stats = { frames: 0, sampledframes: 0, skippedframes: 0, measurements: 0, budgetskips: 0, lanechanges: 0 };
        var names = options.metrics || [ "frame", "prepare", "render", "compile", "visibility", "upload", "workers", "physics", "serialization", "streaming" ];
        for (var index = 0; index < names.length; index++) this.register(names[index]);
    }
    register(name) {
        name = String(name);
        if (this.indices.has(name)) return this.indices.get(name);
        if (this.count >= this.capacity) throw new Error("ExecutionCostModel metric capacity exceeded");
        var index = this.count++;
        this.indices.set(name, index);
        this.names[index] = name;
        this.minimum[index] = Infinity;
        this.maximum[index] = -Infinity;
        return index;
    }
    beginFrame(frame) {
        this.frame = frame === undefined ? this.frame + 1 : Number(frame);
        this.frameactive = true;
        this.measurementms = 0;
        this.sampleactive = this.frame % this.samplerate === 0;
        this.framebegin = this.sampleactive ? faoxomcostclock() : 0;
        this.stats.frames++;
        if (this.sampleactive) this.stats.sampledframes++; else this.stats.skippedframes++;
        return this.sampleactive;
    }
    endFrame(work, saved) {
        if (!this.frameactive) return 0;
        var elapsed = 0;
        if (this.sampleactive) {
            elapsed = Math.max(0, faoxomcostclock() - this.framebegin);
            this.observe("frame", elapsed, work, saved);
        }
        this.frameactive = false;
        this.measurementema += (this.measurementms - this.measurementema) * this.alpha;
        return elapsed;
    }
    begin() {
        if (!this.sampleactive || this.measurementms >= this.budgetms) {
            if (this.sampleactive) this.stats.budgetskips++;
            return -1;
        }
        var start = faoxomcostclock();
        this.measurementms += Math.max(0, faoxomcostclock() - start);
        return start;
    }
    end(name, start, work, saved) {
        if (start < 0) return 0;
        var readbegin = faoxomcostclock();
        var elapsed = Math.max(0, readbegin - start);
        this.observe(name, elapsed, work, saved);
        this.measurementms += Math.max(0, faoxomcostclock() - readbegin);
        return elapsed;
    }
    observe(name, value, work, saved) {
        value = Number(value);
        if (!Number.isFinite(value) || value < 0) return 0;
        var index = this.indices.has(String(name)) ? this.indices.get(String(name)) : this.register(name);
        var count = ++this.samples[index];
        var previous = this.average[index];
        var delta = value - previous;
        this.average[index] = count === 1 ? value : previous + delta * this.alpha;
        this.variance[index] = count === 1 ? 0 : this.variance[index] + this.alpha * (delta * delta - this.variance[index]);
        this.minimum[index] = Math.min(this.minimum[index], value);
        this.maximum[index] = Math.max(this.maximum[index], value);
        this.total[index] += value;
        this.work[index] += Math.max(0, Number(work || 0));
        this.saved[index] += Math.max(0, Number(saved || 0));
        this.calls[index]++;
        this.stats.measurements++;
        return value;
    }
    counter(name, work, saved) {
        var index = this.indices.has(String(name)) ? this.indices.get(String(name)) : this.register(name);
        this.work[index] += Math.max(0, Number(work || 0));
        this.saved[index] += Math.max(0, Number(saved || 0));
        this.calls[index]++;
        return this;
    }
    predict(name, units) {
        var index = this.indices.get(String(name));
        if (index === undefined || !this.samples[index]) return 0;
        units = Math.max(0, Number(units === undefined ? 1 : units));
        var measuredwork = this.work[index];
        return measuredwork > 0 ? this.total[index] / measuredwork * units : this.average[index] * units;
    }
    confidence(name) {
        var index = this.indices.get(String(name));
        if (index === undefined) return 0;
        return Math.min(1, this.samples[index] / this.confidencefloor);
    }
    choose(lanes, fallback) {
        fallback = fallback || this.lastlane;
        if (!lanes || !lanes.length) return fallback;
        var bestname = fallback;
        var bestcost = Infinity;
        var currentcost = Infinity;
        for (var index = 0; index < lanes.length; index++) {
            var lane = lanes[index];
            var name = String(lane.name);
            var cost = Number(lane.cost);
            if (!Number.isFinite(cost)) continue;
            var confidence = lane.confidence === undefined ? 1 : Math.max(0, Math.min(1, Number(lane.confidence)));
            cost = cost / Math.max(.25, confidence);
            if (name === this.lastlane) currentcost = cost;
            if (cost < bestcost) { bestcost = cost; bestname = name; }
        }
        if (bestname !== this.lastlane && Number.isFinite(currentcost) && bestcost > currentcost * (1 - this.hysteresis)) bestname = this.lastlane;
        if (bestname !== this.lastlane) { this.lastlane = bestname; this.laneframes = 0; this.stats.lanechanges++; } else this.laneframes++;
        return this.lastlane;
    }
    metric(name, target) {
        var index = this.indices.get(String(name));
        if (index === undefined) return null;
        target = target || {};
        target.name = this.names[index];
        target.average = this.average[index];
        target.deviation = Math.sqrt(Math.max(0, this.variance[index]));
        target.minimum = this.samples[index] ? this.minimum[index] : 0;
        target.maximum = this.samples[index] ? this.maximum[index] : 0;
        target.total = this.total[index];
        target.samples = this.samples[index];
        target.calls = this.calls[index];
        target.work = this.work[index];
        target.saved = this.saved[index];
        target.costperunit = this.work[index] > 0 ? this.total[index] / this.work[index] : this.average[index];
        target.netbenefit = this.saved[index] - this.total[index];
        target.confidence = Math.min(1, this.samples[index] / this.confidencefloor);
        return target;
    }
    reset() {
        this.average.fill(0); this.variance.fill(0); this.minimum.fill(Infinity); this.maximum.fill(-Infinity); this.total.fill(0); this.work.fill(0); this.saved.fill(0); this.samples.fill(0); this.calls.fill(0);
        this.measurementms = 0; this.measurementema = 0; this.frame = 0; this.frameactive = false; this.sampleactive = false;
        return this;
    }
    report() {
        var metrics = {};
        for (var index = 0; index < this.count; index++) metrics[this.names[index]] = this.metric(this.names[index], {});
        return { frame: this.frame, sampleRate: this.samplerate, measurementBudgetMs: this.budgetms, measurementAverageMs: this.measurementema, lane: this.lastlane, laneFrames: this.laneframes, metrics: metrics, stats: Object.assign({}, this.stats) };
    }
}

export { ExecutionCostModel };
