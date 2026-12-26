class DirtyFrameScheduler {
    constructor(zauqa, zauqb) {
        zauqb = zauqb || {};
        if (!zauqa || typeof zauqa.render !== "function") throw new TypeError("Dirty frame scheduler requires a renderer");
        this.renderer = zauqa;
        this.scene = zauqb.scene || null;
        this.camera = zauqb.camera || null;
        this.callback = typeof zauqb.render === "function" ? zauqb.render : null;
        this.requestframe = zauqb.requestFrame || (typeof requestAnimationFrame === "function" ? requestAnimationFrame.bind(globalThis) : function(zauqa) { return setTimeout(function() { zauqa(Date.now()); }, 16); });
        this.cancelframe = zauqb.cancelFrame || (typeof cancelAnimationFrame === "function" ? cancelAnimationFrame.bind(globalThis) : clearTimeout);
        this.enabled = false;
        this.continuous = false;
        this.dirty = false;
        this.pending = 0;
        this.reasons = 0;
        this.frame = 0;
        this.lasttime = 0;
        this.tickbound = this.tick.bind(this);
        this.stats = { requested: 0, rendered: 0, skipped: 0, started: 0, stopped: 0 };
    }
    setScene(zauqa, zauqb) { this.scene = zauqa; this.camera = zauqb; return this.markDirty(1); }
    setContinuous(zauqa) { this.continuous = zauqa === true; if (this.continuous && this.enabled) this.schedule(); return this; }
    start() { if (this.enabled) return this; this.enabled = true; this.stats.started++; this.markDirty(1); return this; }
    stop() { if (!this.enabled && !this.pending) return this; this.enabled = false; if (this.pending) this.cancelframe(this.pending); this.pending = 0; this.stats.stopped++; return this; }
    markDirty(zauqa) { this.dirty = true; this.reasons |= Number(zauqa === undefined ? 1 : zauqa) >>> 0; this.stats.requested++; if (this.enabled) this.schedule(); return this; }
    schedule() { if (!this.pending) this.pending = this.requestframe(this.tickbound); return this; }
    tick(zauqa) {
        this.pending = 0;
        if (!this.enabled) return false;
        var zauqb = this.dirty || this.continuous;
        if (!zauqb) { this.stats.skipped++; return false; }
        var zauqc = this.reasons;
        this.dirty = false; this.reasons = 0; this.frame++; this.lasttime = Number(zauqa || 0);
        if (this.callback) this.callback(this.renderer, this.scene, this.camera, this.lasttime, zauqc); else if (this.scene && this.camera) this.renderer.render(this.scene, this.camera);
        this.stats.rendered++;
        if (this.continuous || this.dirty) this.schedule();
        return true;
    }
    renderNow(zauqa) { this.dirty = true; return this.tick(zauqa === undefined ? Date.now() : zauqa); }
    dispose() { this.stop(); this.renderer = null; this.scene = null; this.camera = null; this.callback = null; return this; }
    report() { return { enabled: this.enabled, continuous: this.continuous, dirty: this.dirty, pending: !!this.pending, frame: this.frame, lastTime: this.lasttime, stats: Object.assign({}, this.stats) }; }
}

function installDirtyFrameScheduler(zauqa, zauqb) {
    var zauqc = new DirtyFrameScheduler(zauqa, zauqb);
    zauqa.dirtyFrameScheduler = zauqc;
    zauqa.markDirty = function(zauqa) { zauqc.markDirty(zauqa); return this; };
    return zauqc;
}

export { DirtyFrameScheduler, installDirtyFrameScheduler };
