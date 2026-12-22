class FrameUpdateController {
    constructor(options) {
        options = options || {};
        this.frameAutoUpdate = options.frameAutoUpdate !== false;
        this.frame = 0;
        this.time = 0;
        this.delta = 0;
        this.maximumDelta = Math.max(0, Number(options.maximumDelta === undefined ? .25 : options.maximumDelta));
        this.systems = [];
        this.lastTimestamp = null;
    }
    add(system, priority) {
        if (!system) throw new Error("FrameUpdateController requires a system");
        this.systems.push({ system: system, priority: Number(priority) || 0 });
        this.systems.sort(function(a, b) { return a.priority - b.priority; });
        return this;
    }
    remove(system) { this.systems = this.systems.filter(function(entry) { return entry.system !== system; }); return this; }
    updateFrame(timestamp, context) {
        timestamp = Number(timestamp); if (!Number.isFinite(timestamp)) timestamp = this.lastTimestamp === null ? 0 : this.lastTimestamp;
        var rawDelta = this.lastTimestamp === null ? 0 : Math.max(0, (timestamp - this.lastTimestamp) / 1000);
        this.delta = Math.min(rawDelta, this.maximumDelta); this.time += this.delta; this.frame++; this.lastTimestamp = timestamp;
        var state = { frame: this.frame, time: this.time, delta: this.delta, timestamp: timestamp, context: context || null };
        for (var index = 0; index < this.systems.length; index++) { var system = this.systems[index].system; if (typeof system === "function") system(state); else if (typeof system.updateFrame === "function") system.updateFrame(state); else if (typeof system.update === "function") system.update(this.delta, state); }
        return state;
    }
    beforeRender(timestamp, context) { return this.frameAutoUpdate ? this.updateFrame(timestamp, context) : { frame: this.frame, time: this.time, delta: this.delta, timestamp: timestamp, context: context || null }; }
    reset(timestamp) { this.frame = 0; this.time = 0; this.delta = 0; this.lastTimestamp = timestamp === undefined ? null : Number(timestamp); return this; }
}

export { FrameUpdateController };
