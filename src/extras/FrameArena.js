var faoxomarenatypes = {
    f32: Float32Array,
    f64: Float64Array,
    i32: Int32Array,
    u32: Uint32Array,
    i16: Int16Array,
    u16: Uint16Array,
    i8: Int8Array,
    u8: Uint8Array
};

class FrameArenaValue {
    constructor(arena, type, offset, length, generation) {
        this.arena = arena || null;
        this.type = type || "f32";
        this.offset = Number(offset || 0);
        this.length = Number(length || 0);
        this.generation = Number(generation || 0);
    }
    bind(arena, type, offset, length) {
        this.arena = arena;
        this.type = type;
        this.offset = offset;
        this.length = length;
        this.generation = arena.generation;
        return this;
    }
    valid() {
        return !!this.arena && this.generation === this.arena.generation;
    }
    view() {
        if (!this.valid()) throw new Error("FrameArena temporary value expired");
        return this.arena.views[this.type].subarray(this.offset, this.offset + this.length);
    }
    copy(target) {
        var source = this.view();
        if (target === undefined) target = new source.constructor(source.length);
        if (!target || target.length < source.length) throw new Error("FrameArena copy target is too small");
        target.set(source);
        return target;
    }
    get(index) {
        if (!this.valid()) throw new Error("FrameArena temporary value expired");
        if (index < 0 || index >= this.length) throw new RangeError("FrameArena value index out of range");
        return this.arena.views[this.type][this.offset + index];
    }
    set(index, value) {
        if (!this.valid()) throw new Error("FrameArena temporary value expired");
        if (index < 0 || index >= this.length) throw new RangeError("FrameArena value index out of range");
        this.arena.views[this.type][this.offset + index] = value;
        return this;
    }
}

class FrameArena {
    constructor(options) {
        options = options || {};
        this.capacity = Math.max(256, Number(options.capacity || 65536) | 0);
        this.shared = options.shared === true && typeof SharedArrayBuffer !== "undefined";
        this.strict = options.strict !== false;
        this.buffers = Object.create(null);
        this.views = Object.create(null);
        this.offsets = Object.create(null);
        this.generation = 1;
        this.frame = 0;
        this.stats = { frames: 0, allocations: 0, elements: 0, overflows: 0, retainedCopies: 0 };
        this.typenames = Object.keys(faoxomarenatypes);
        for (var index = 0; index < this.typenames.length; index++) this.create(this.typenames[index], this.capacity);
    }
    create(type, capacity) {
        var arraytype = faoxomarenatypes[type];
        var bytes = capacity * arraytype.BYTES_PER_ELEMENT;
        var buffer = this.shared ? new SharedArrayBuffer(bytes) : new ArrayBuffer(bytes);
        this.buffers[type] = buffer;
        this.views[type] = new arraytype(buffer);
        this.offsets[type] = 0;
    }
    beginFrame(frame) {
        this.frame = frame === undefined ? this.frame + 1 : Number(frame);
        this.generation++;
        if (this.generation > 2147483646) this.generation = 1;
        for (var index = 0; index < this.typenames.length; index++) this.offsets[this.typenames[index]] = 0;
        this.stats.frames++;
        return this;
    }
    createValue() {
        return new FrameArenaValue;
    }
    reserve(target, type, length) {
        if (!(target instanceof FrameArenaValue)) throw new Error("FrameArena reserve requires a FrameArenaValue");
        type = type || "f32";
        length = Math.max(1, Number(length) | 0);
        var view = this.views[type];
        if (!view) throw new Error("FrameArena unsupported type " + type);
        var offset = this.offsets[type];
        if (offset + length > view.length) { this.stats.overflows++; throw new Error("FrameArena capacity exceeded for " + type); }
        this.offsets[type] = offset + length;
        this.stats.allocations++;
        this.stats.elements += length;
        return target.bind(this, type, offset, length);
    }
    allocate(type, length) {
        return this.reserve(new FrameArenaValue, type, length);
    }
    view(type, length) {
        return this.allocate(type, length).view();
    }
    retain(value, target) {
        if (!(value instanceof FrameArenaValue)) throw new Error("FrameArena retain requires a FrameArenaValue");
        this.stats.retainedCopies++;
        return value.copy(target);
    }
    remaining(type) {
        type = type || "f32";
        return this.views[type].length - this.offsets[type];
    }
    reset() {
        return this.beginFrame(0);
    }
    report() {
        var usage = {};
        var names = Object.keys(this.views);
        for (var index = 0; index < names.length; index++) usage[names[index]] = { used: this.offsets[names[index]], capacity: this.views[names[index]].length };
        return { frame: this.frame, generation: this.generation, shared: this.shared, strict: this.strict, usage: usage, stats: Object.assign({}, this.stats) };
    }
}

export { FrameArena, FrameArenaValue };
