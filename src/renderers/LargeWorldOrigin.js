class LargeWorldOrigin {
    constructor(options) {
        options = options || {};
        this.origin = new Float64Array(3);
        this.threshold = Math.max(1, Number(options.threshold === undefined ? 1e5 : options.threshold));
        this.granularity = Math.max(1, Number(options.granularity === undefined ? 1e3 : options.granularity));
        this.targets = new Set;
        this.listeners = new Set;
        this.shifts = 0;
        if (options.origin) this.setOrigin(options.origin);
    }
    setOrigin(value) {
        this.origin[0] = Number(value.x === undefined ? value[0] : value.x) || 0;
        this.origin[1] = Number(value.y === undefined ? value[1] : value.y) || 0;
        this.origin[2] = Number(value.z === undefined ? value[2] : value.z) || 0;
        return this;
    }
    register(target) { if (target) this.targets.add(target); return this; }
    unregister(target) { this.targets.delete(target); return this; }
    onShift(listener) { if (typeof listener === "function") this.listeners.add(listener); return this; }
    offShift(listener) { this.listeners.delete(listener); return this; }
    globalToLocal(value, target) {
        target = target || { x: 0, y: 0, z: 0 };
        target.x = Number(value.x === undefined ? value[0] : value.x) - this.origin[0];
        target.y = Number(value.y === undefined ? value[1] : value.y) - this.origin[1];
        target.z = Number(value.z === undefined ? value[2] : value.z) - this.origin[2];
        return target;
    }
    localToGlobal(value, target) {
        target = target || { x: 0, y: 0, z: 0 };
        target.x = Number(value.x === undefined ? value[0] : value.x) + this.origin[0];
        target.y = Number(value.y === undefined ? value[1] : value.y) + this.origin[1];
        target.z = Number(value.z === undefined ? value[2] : value.z) + this.origin[2];
        return target;
    }
    split(value) {
        var x = Number(value.x === undefined ? value[0] : value.x), y = Number(value.y === undefined ? value[1] : value.y), z = Number(value.z === undefined ? value[2] : value.z);
        var high = new Float32Array([ Math.fround(x), Math.fround(y), Math.fround(z) ]);
        return { high: high, low: new Float32Array([ x - high[0], y - high[1], z - high[2] ]) };
    }
    update(position) {
        if (!position) return false;
        var x = Number(position.x === undefined ? position[0] : position.x) || 0, y = Number(position.y === undefined ? position[1] : position.y) || 0, z = Number(position.z === undefined ? position[2] : position.z) || 0;
        if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < this.threshold) return false;
        var offset = { x: Math.round(x / this.granularity) * this.granularity, y: Math.round(y / this.granularity) * this.granularity, z: Math.round(z / this.granularity) * this.granularity };
        this.shift(offset);
        return offset;
    }
    shift(offset) {
        var x = Number(offset.x === undefined ? offset[0] : offset.x) || 0, y = Number(offset.y === undefined ? offset[1] : offset.y) || 0, z = Number(offset.z === undefined ? offset[2] : offset.z) || 0;
        if (!x && !y && !z) return this;
        this.origin[0] += x; this.origin[1] += y; this.origin[2] += z;
        var value = { x: x, y: y, z: z };
        this.targets.forEach(function(target) {
            if (typeof target.shiftOrigin === "function") target.shiftOrigin(value); else if (target.position) {
                target.position.x -= x; target.position.y -= y; target.position.z -= z;
                if (typeof target.updateMatrix === "function") target.updateMatrix();
                if (typeof target.updateMatrixWorld === "function") target.updateMatrixWorld(true);
            }
        });
        this.shifts++;
        this.listeners.forEach(function(listener) { listener(value, this.origin, this); }, this);
        return this;
    }
    snapshot() { return { version: 1, origin: Array.from(this.origin), threshold: this.threshold, granularity: this.granularity, shifts: this.shifts }; }
    restore(state) { if (!state || state.version !== 1) throw new Error("Unsupported LargeWorldOrigin state"); this.setOrigin(state.origin); this.threshold = state.threshold; this.granularity = state.granularity; this.shifts = state.shifts || 0; return this; }
}

export { LargeWorldOrigin };
