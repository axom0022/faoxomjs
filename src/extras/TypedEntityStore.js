class TypedVectorView {
    constructor(store, entity, field, length) {
        this.store = store;
        this.entity = entity;
        this.field = field;
        this.length = length;
    }
    array() {
        this.store.assert(this.entity);
        return this.store[this.field];
    }
    offset() {
        return this.entity.slot * this.length;
    }
    get x() { return this.array()[this.offset()]; }
    set x(value) { this.array()[this.offset()] = Number(value); this.store.touch(this.entity); }
    get y() { return this.length > 1 ? this.array()[this.offset() + 1] : 0; }
    set y(value) { if (this.length > 1) { this.array()[this.offset() + 1] = Number(value); this.store.touch(this.entity); } }
    get z() { return this.length > 2 ? this.array()[this.offset() + 2] : 0; }
    set z(value) { if (this.length > 2) { this.array()[this.offset() + 2] = Number(value); this.store.touch(this.entity); } }
    get w() { return this.length > 3 ? this.array()[this.offset() + 3] : 0; }
    set w(value) { if (this.length > 3) { this.array()[this.offset() + 3] = Number(value); this.store.touch(this.entity); } }
    set(x, y, z, w) {
        var array = this.array();
        var offset = this.offset();
        array[offset] = Number(x);
        if (this.length > 1) array[offset + 1] = Number(y);
        if (this.length > 2) array[offset + 2] = Number(z);
        if (this.length > 3) array[offset + 3] = Number(w);
        this.store.touch(this.entity);
        return this;
    }
    copy(value) {
        return this.set(value.x, value.y, value.z, value.w);
    }
    toArray(target, offset) {
        var array = this.array();
        var sourceoffset = this.offset();
        target = target || new Array(this.length);
        offset = Number(offset || 0) | 0;
        for (var index = 0; index < this.length; index++) target[offset + index] = array[sourceoffset + index];
        return target;
    }
}

class TypedMatrixView {
    constructor(store, entity) {
        this.store = store;
        this.entity = entity;
    }
    get elements() {
        this.store.assert(this.entity);
        return this.store.matrixviews[this.entity.slot];
    }
    identity() {
        var elements = this.elements;
        elements.fill(0);
        elements[0] = 1; elements[5] = 1; elements[10] = 1; elements[15] = 1;
        this.store.touch(this.entity);
        return this;
    }
    copy(value) {
        var source = value && value.elements || value;
        if (!source || source.length < 16) throw new Error("TypedMatrixView requires sixteen elements");
        this.elements.set(source.subarray ? source.subarray(0, 16) : source.slice(0, 16));
        this.store.touch(this.entity);
        return this;
    }
}

class TypedEntity {
    constructor(store, slot, generation) {
        this.store = store;
        this.slot = slot;
        this.generation = generation;
        this.position = new TypedVectorView(store, this, "positions", 3);
        this.quaternion = new TypedVectorView(store, this, "quaternions", 4);
        this.scale = new TypedVectorView(store, this, "scales", 3);
        this.boundingSphere = new TypedVectorView(store, this, "bounds", 4);
        this.matrixWorld = new TypedMatrixView(store, this);
        this.userData = Object.create(null);
    }
    get id() { this.store.assert(this); return this.store.ids[this.slot]; }
    get visible() { this.store.assert(this); return (this.store.flags[this.slot] & 1) !== 0; }
    set visible(value) { this.store.assert(this); if (value) this.store.flags[this.slot] |= 1; else this.store.flags[this.slot] &= 4294967294; this.store.touch(this); }
    get version() { this.store.assert(this); return this.store.versions[this.slot]; }
    get alive() { return this.store.valid(this); }
    markDirty() { this.store.touch(this); return this; }
    destroy() { return this.store.destroy(this); }
}

class TypedEntityStore {
    constructor(options) {
        options = options || {};
        this.capacity = Math.max(16, Number(options.capacity || 1024) | 0);
        this.shared = options.shared === true && typeof SharedArrayBuffer !== "undefined";
        this.count = 0;
        this.nextid = 1;
        this.free = [];
        this.entities = new Array(this.capacity);
        this.matrixviews = new Array(this.capacity);
        this.stats = { created: 0, destroyed: 0, resizes: 0, touches: 0, active: 0 };
        this.allocate(this.capacity, null);
    }
    buffer(bytes) {
        return this.shared ? new SharedArrayBuffer(bytes) : new ArrayBuffer(bytes);
    }
    allocate(capacity, previous) {
        var ids = new Uint32Array(this.buffer(capacity * 4));
        var generations = new Uint32Array(this.buffer(capacity * 4));
        var versions = new Uint32Array(this.buffer(capacity * 4));
        var flags = new Uint32Array(this.buffer(capacity * 4));
        var positions = new Float32Array(this.buffer(capacity * 3 * 4));
        var quaternions = new Float32Array(this.buffer(capacity * 4 * 4));
        var scales = new Float32Array(this.buffer(capacity * 3 * 4));
        var bounds = new Float32Array(this.buffer(capacity * 4 * 4));
        var matrices = new Float32Array(this.buffer(capacity * 16 * 4));
        if (previous) {
            ids.set(previous.ids); generations.set(previous.generations); versions.set(previous.versions); flags.set(previous.flags);
            positions.set(previous.positions); quaternions.set(previous.quaternions); scales.set(previous.scales); bounds.set(previous.bounds); matrices.set(previous.matrices);
        }
        this.ids = ids; this.generations = generations; this.versions = versions; this.flags = flags;
        this.positions = positions; this.quaternions = quaternions; this.scales = scales; this.bounds = bounds; this.matrices = matrices;
        this.entities.length = capacity; this.matrixviews.length = capacity;
        for (var index = 0; index < capacity; index++) this.matrixviews[index] = matrices.subarray(index * 16, index * 16 + 16);
        this.capacity = capacity;
    }
    ensure(required) {
        if (required <= this.capacity) return;
        var previous = { ids: this.ids, generations: this.generations, versions: this.versions, flags: this.flags, positions: this.positions, quaternions: this.quaternions, scales: this.scales, bounds: this.bounds, matrices: this.matrices };
        this.allocate(Math.max(required, this.capacity * 2), previous);
        this.stats.resizes++;
    }
    create(options) {
        options = options || {};
        var slot = this.free.length ? this.free.pop() : this.count++;
        this.ensure(slot + 1);
        var generation = (this.generations[slot] + 1) >>> 0 || 1;
        this.generations[slot] = generation;
        this.ids[slot] = options.id === undefined ? this.nextid++ : Number(options.id) >>> 0;
        this.flags[slot] = options.visible === false ? 0 : 1;
        this.versions[slot] = 1;
        var entity = new TypedEntity(this, slot, generation);
        this.entities[slot] = entity;
        entity.position.set(0, 0, 0);
        entity.quaternion.set(0, 0, 0, 1);
        entity.scale.set(1, 1, 1);
        entity.boundingSphere.set(0, 0, 0, 0);
        entity.matrixWorld.identity();
        if (options.position) entity.position.copy(options.position);
        if (options.quaternion) entity.quaternion.copy(options.quaternion);
        if (options.scale) entity.scale.copy(options.scale);
        if (options.boundingSphere) entity.boundingSphere.copy(options.boundingSphere);
        if (options.matrixWorld) entity.matrixWorld.copy(options.matrixWorld);
        this.stats.created++; this.stats.active++;
        return entity;
    }
    valid(entity) {
        return !!(entity && entity.store === this && entity.slot >= 0 && entity.slot < this.capacity && this.entities[entity.slot] === entity && this.generations[entity.slot] === entity.generation && this.ids[entity.slot] !== 0);
    }
    assert(entity) {
        if (!this.valid(entity)) throw new Error("TypedEntity reference is stale or destroyed");
        return entity.slot;
    }
    touch(entity) {
        var slot = this.assert(entity);
        this.versions[slot] = (this.versions[slot] + 1) >>> 0;
        this.stats.touches++;
        return this.versions[slot];
    }
    destroy(entity) {
        if (!this.valid(entity)) return false;
        var slot = entity.slot;
        this.ids[slot] = 0; this.flags[slot] = 0; this.versions[slot]++;
        this.entities[slot] = null;
        this.free.push(slot);
        this.stats.destroyed++; this.stats.active--;
        return true;
    }
    forEach(callback, context) {
        var visited = 0;
        for (var slot = 0; slot < this.count; slot++) {
            var entity = this.entities[slot];
            if (!entity) continue;
            callback(entity, context);
            visited++;
        }
        return visited;
    }
    arrays() {
        return { ids: this.ids, generations: this.generations, versions: this.versions, flags: this.flags, positions: this.positions, quaternions: this.quaternions, scales: this.scales, bounds: this.bounds, matrices: this.matrices };
    }
    report() {
        var bytes = this.ids.byteLength + this.generations.byteLength + this.versions.byteLength + this.flags.byteLength + this.positions.byteLength + this.quaternions.byteLength + this.scales.byteLength + this.bounds.byteLength + this.matrices.byteLength;
        return { capacity: this.capacity, active: this.stats.active, allocatedBytes: bytes, shared: this.shared, stats: Object.assign({}, this.stats) };
    }
}

export { TypedEntity, TypedEntityStore, TypedMatrixView, TypedVectorView };
