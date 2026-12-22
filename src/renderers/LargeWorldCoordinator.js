class LargeWorldCoordinator {
    constructor(origin, options) {
        options = options || {}; if (!origin || typeof origin.onShift !== "function") throw new Error("LargeWorldCoordinator requires LargeWorldOrigin");
        this.origin = origin; this.adapters = new Map; this.failFast = options.failFast !== false; this.shifts = 0; this.lastShift = null;
        var coordinator = this; this.listener = function(shift, currentOrigin, manager) { coordinator.applyShift({ shift: shift, origin: Array.from(currentOrigin), manager: manager }); }; origin.onShift(this.listener);
    }
    register(name, adapter) { if (!name || !adapter) throw new Error("LargeWorldCoordinator requires an adapter name and value"); this.adapters.set(name, adapter); return this; }
    unregister(name) { this.adapters.delete(name); return this; }
    applyShift(event) {
        var applied = [], failures = [];
        this.adapters.forEach(function(adapter, name) { try { if (typeof adapter === "function") adapter(event.shift, event); else if (typeof adapter.shiftOrigin === "function") adapter.shiftOrigin(event.shift, event); else if (typeof adapter.applyOriginShift === "function") adapter.applyOriginShift(event.shift, event); else throw new Error("Adapter cannot shift origin"); applied.push(name); } catch (error) { failures.push({ name: name, message: error.message }); } });
        this.shifts++; this.lastShift = { event: event, applied: applied, failures: failures };
        if (failures.length && this.failFast) throw new Error("Large-world origin shift failed for " + failures.map(function(failure) { return failure.name; }).join(", "));
        return this.lastShift;
    }
    report() { return { shifts: this.shifts, adapters: Array.from(this.adapters.keys()), lastShift: this.lastShift }; }
    dispose() { if (this.listener) this.origin.offShift(this.listener); this.listener = null; this.adapters.clear(); return this; }
}

export { LargeWorldCoordinator };
