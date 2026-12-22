class SynchronizedFrameTimeline {
    constructor(options) {
        options = options || {};
        this.maximumFrames = Math.max(1, Math.floor(options.maximumFrames || 240));
        this.frames = [];
        this.current = null;
        this.gpuOffset = 0;
        this.calibrationSamples = [];
    }
    calibrate(cpuTime, gpuTime) {
        var offset = Number(cpuTime) - Number(gpuTime); if (!Number.isFinite(offset)) throw new Error("Timeline calibration requires finite timestamps");
        this.calibrationSamples.push(offset); if (this.calibrationSamples.length > 32) this.calibrationSamples.shift();
        var ordered = this.calibrationSamples.slice().sort(function(a, b) { return a - b; }); this.gpuOffset = ordered[Math.floor(ordered.length / 2)]; return this.gpuOffset;
    }
    beginFrame(frame, cpuTime) { if (this.current) throw new Error("Timeline frame already active"); this.current = { frame: frame, cpuStart: Number(cpuTime), cpuEnd: null, events: [] }; return this.current; }
    addEvent(name, start, end, options) {
        if (!this.current) throw new Error("Timeline requires an active frame"); options = options || {}; var source = options.source || "cpu";
        var offset = source === "gpu" ? this.gpuOffset : 0;
        var event = { name: name, category: options.category || "render", source: source, start: Number(start) + offset, end: Number(end) + offset, data: options.data || null };
        event.duration = Math.max(0, event.end - event.start); this.current.events.push(event); return event;
    }
    addCompilation(event) { var start = Number(event.startedAt || event.at || 0), end = Number(event.finishedAt || start); return this.addEvent(event.key || "pipeline", start, end, { category: "compilation", source: "cpu", data: event }); }
    endFrame(cpuTime) { if (!this.current) throw new Error("Timeline has no active frame"); this.current.cpuEnd = Number(cpuTime); this.current.events.sort(function(a, b) { return a.start - b.start; }); var frame = this.current; this.frames.push(frame); if (this.frames.length > this.maximumFrames) this.frames.shift(); this.current = null; return frame; }
    ingestFrame(frame, cpuStart, cpuEnd, events) { var timeline = this; var value = { frame: frame, cpuStart: Number(cpuStart), cpuEnd: Number(cpuEnd), events: (events || []).map(function(event) { var offset = event.source === "gpu" ? timeline.gpuOffset : 0, start = Number(event.start) + offset, end = Number(event.end) + offset; return { name: event.name, category: event.category || "render", source: event.source || "cpu", start: start, end: end, duration: Math.max(0, end - start), data: event.data || null }; }).sort(function(a, b) { return a.start - b.start; }) }; this.frames.push(value); if (this.frames.length > this.maximumFrames) this.frames.shift(); return value; }
    snapshot() { return { gpuOffset: this.gpuOffset, calibrated: this.calibrationSamples.length > 0, frames: this.frames.map(function(frame) { return { frame: frame.frame, cpuStart: frame.cpuStart, cpuEnd: frame.cpuEnd, events: frame.events.slice() }; }) }; }
    toTrace() { var trace = []; for (var frameIndex = 0; frameIndex < this.frames.length; frameIndex++) { var frame = this.frames[frameIndex]; for (var eventIndex = 0; eventIndex < frame.events.length; eventIndex++) { var event = frame.events[eventIndex]; trace.push({ name: event.name, cat: event.category, ph: "X", ts: event.start * 1000, dur: event.duration * 1000, pid: 1, tid: event.source === "gpu" ? 2 : 1, args: event.data || {} }); } } return { traceEvents: trace, displayTimeUnit: "ms" }; }
}

export { SynchronizedFrameTimeline };
