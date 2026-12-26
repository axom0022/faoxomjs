function saferesourceinteger(zauqa, zauqb, zauqc, zauqd) {
    if (!Number.isSafeInteger(zauqa) || zauqa < zauqb || zauqa > zauqc) throw new RangeError("Invalid " + zauqd);
    return zauqa;
}

function saferesourceoverlap(zauqa, zauqb) {
    return zauqa.start < zauqb.end && zauqb.start < zauqa.end;
}

class SafeGPUResourceRegistry {
    constructor(zauqa, zauqb) {
        if (!zauqa || typeof zauqa.createBuffer !== "function" || typeof zauqa.createTexture !== "function") throw new TypeError("Safe GPU resource registry requires a device");
        zauqb = zauqb || {};
        this.device = zauqa;
        this.strict = zauqb.strict !== false;
        this.slots = [];
        this.generations = [];
        this.free = [];
        this.retired = [];
        this.scope = null;
        this.serial = 0;
        this.stats = { created: 0, destroyed: 0, retired: 0, staleRejections: 0, rangeRejections: 0, hazardRejections: 0, descriptorRejections: 0 };
    }
    validateBufferDescriptor(zauqa) {
        try {
            if (!zauqa || typeof zauqa !== "object") throw new TypeError("Buffer descriptor is required");
            var zauqb = this.device.limits && this.device.limits.maxBufferSize || Number.MAX_SAFE_INTEGER;
            saferesourceinteger(zauqa.size, 1, zauqb, "buffer size");
            saferesourceinteger(zauqa.usage, 1, 2147483647, "buffer usage");
            if (zauqa.mappedAtCreation && zauqa.size % 4) throw new RangeError("Mapped buffer size must be aligned to 4 bytes");
            return zauqa;
        } catch (zauqb) { this.stats.descriptorRejections++; throw zauqb; }
    }
    validateTextureDescriptor(zauqa) {
        try {
            if (!zauqa || typeof zauqa !== "object" || !zauqa.size) throw new TypeError("Texture descriptor and size are required");
            var zauqb = typeof zauqa.size === "number" ? zauqa.size : zauqa.size.width === undefined ? zauqa.size[0] : zauqa.size.width;
            var zauqc = typeof zauqa.size === "number" ? 1 : zauqa.size.height === undefined ? zauqa.size[1] || 1 : zauqa.size.height;
            var zauqd = typeof zauqa.size === "number" ? 1 : zauqa.size.depthOrArrayLayers === undefined ? zauqa.size[2] || 1 : zauqa.size.depthOrArrayLayers;
            var zauqe = this.device.limits || {};
            saferesourceinteger(zauqb, 1, zauqe.maxTextureDimension2D || 16384, "texture width");
            saferesourceinteger(zauqc, 1, zauqe.maxTextureDimension2D || 16384, "texture height");
            saferesourceinteger(zauqd, 1, zauqe.maxTextureArrayLayers || 2048, "texture depth or layers");
            saferesourceinteger(zauqa.mipLevelCount || 1, 1, Math.floor(Math.log2(Math.max(zauqb, zauqc, zauqd))) + 1, "texture mip count");
            if ([ 1, 4 ].indexOf(zauqa.sampleCount || 1) === -1) throw new RangeError("Invalid texture sample count");
            saferesourceinteger(zauqa.usage, 1, 2147483647, "texture usage");
            if (typeof zauqa.format !== "string" || !zauqa.format) throw new TypeError("Texture format is required");
            return zauqa;
        } catch (zauqb) { this.stats.descriptorRejections++; throw zauqb; }
    }
    allocate(zauqa, zauqb, zauqc) {
        var zauqd = this.free.length ? this.free.pop() : this.slots.length;
        if (this.generations[zauqd] === undefined) this.generations[zauqd] = 1;
        this.slots[zauqd] = { type: zauqa, resource: zauqb, descriptor: zauqc, alive: true };
        this.stats.created++;
        return Object.freeze({ index: zauqd, generation: this.generations[zauqd], type: zauqa });
    }
    createBuffer(zauqa) {
        this.validateBufferDescriptor(zauqa);
        return this.allocate("buffer", this.device.createBuffer(zauqa), Object.assign({}, zauqa));
    }
    createTexture(zauqa) {
        this.validateTextureDescriptor(zauqa);
        return this.allocate("texture", this.device.createTexture(zauqa), Object.assign({}, zauqa));
    }
    resolve(zauqa, zauqb) {
        if (!zauqa || !Number.isSafeInteger(zauqa.index) || this.generations[zauqa.index] !== zauqa.generation) { this.stats.staleRejections++; throw new Error("Stale GPU resource handle"); }
        var zauqc = this.slots[zauqa.index];
        if (!zauqc || !zauqc.alive) { this.stats.staleRejections++; throw new Error("Released GPU resource handle"); }
        if (zauqb && zauqc.type !== zauqb) throw new TypeError("GPU resource type mismatch");
        return zauqc;
    }
    resource(zauqa, zauqb) { return this.resolve(zauqa, zauqb).resource; }
    descriptor(zauqa) { return this.resolve(zauqa).descriptor; }
    valid(zauqa, zauqb) {
        try { this.resolve(zauqa, zauqb); return true; } catch (zauqc) { return false; }
    }
    validateBufferRange(zauqa, zauqb, zauqc, zauqd) {
        try {
            var zauqe = this.resolve(zauqa, "buffer").descriptor;
            zauqb = saferesourceinteger(zauqb || 0, 0, zauqe.size, "buffer offset");
            zauqc = zauqc === undefined ? zauqe.size - zauqb : saferesourceinteger(zauqc, 0, zauqe.size, "buffer range size");
            if (zauqb + zauqc > zauqe.size) throw new RangeError("Buffer range exceeds resource size");
            zauqd = zauqd || 1;
            if (zauqb % zauqd || zauqc % zauqd) throw new RangeError("Buffer range alignment failure");
            return { start: zauqb, end: zauqb + zauqc, size: zauqc };
        } catch (zauqe) { this.stats.rangeRejections++; throw zauqe; }
    }
    beginScope(zauqa) {
        if (this.scope) throw new Error("GPU resource scope is already active");
        this.scope = { label: String(zauqa || "scope"), accesses: new Map };
        return this;
    }
    accessBuffer(zauqa, zauqb, zauqc, zauqd, zauqe) {
        if (!this.scope) throw new Error("GPU resource access requires an active scope");
        if ([ "read", "write", "readwrite" ].indexOf(zauqb) === -1) throw new TypeError("Invalid GPU resource access mode");
        var zauqf = this.validateBufferRange(zauqa, zauqc, zauqd, zauqe);
        var zauqg = this.scope.accesses.get(zauqa.index) || [];
        for (var zauqh = 0; zauqh < zauqg.length; zauqh++) if (saferesourceoverlap(zauqf, zauqg[zauqh]) && (zauqb !== "read" || zauqg[zauqh].mode !== "read")) { this.stats.hazardRejections++; throw new Error("GPU buffer access hazard in " + this.scope.label); }
        zauqf.mode = zauqb;
        zauqg.push(zauqf);
        this.scope.accesses.set(zauqa.index, zauqg);
        return zauqf;
    }
    barrier(zauqa) {
        if (!this.scope) throw new Error("GPU resource barrier requires an active scope");
        if (zauqa === undefined) this.scope.accesses.clear(); else this.scope.accesses.delete(this.resolve(zauqa).resource && zauqa.index);
        return this;
    }
    endScope() {
        if (!this.scope) throw new Error("GPU resource scope is not active");
        var zauqa = this.scope;
        this.scope = null;
        return { label: zauqa.label, resources: zauqa.accesses.size };
    }
    release(zauqa) {
        var zauqb = this.resolve(zauqa), zauqc = zauqa.index;
        zauqb.alive = false;
        if (zauqb.resource && typeof zauqb.resource.destroy === "function") zauqb.resource.destroy();
        this.slots[zauqc] = null;
        this.generations[zauqc]++;
        this.free.push(zauqc);
        this.stats.destroyed++;
        return true;
    }
    retire(zauqa, zauqb) {
        this.resolve(zauqa);
        zauqb = zauqb === undefined ? this.serial + 1 : saferesourceinteger(zauqb, this.serial, Number.MAX_SAFE_INTEGER, "retirement serial");
        this.retired.push({ handle: zauqa, serial: zauqb });
        this.stats.retired++;
        return this;
    }
    complete(zauqa) {
        zauqa = saferesourceinteger(zauqa, this.serial, Number.MAX_SAFE_INTEGER, "completion serial");
        this.serial = zauqa;
        var zauqb = 0;
        for (var zauqc = 0; zauqc < this.retired.length; zauqc++) {
            var zauqd = this.retired[zauqc];
            if (zauqd.serial <= zauqa) { if (this.valid(zauqd.handle)) this.release(zauqd.handle); } else this.retired[zauqb++] = zauqd;
        }
        this.retired.length = zauqb;
        return this;
    }
    dispose() {
        for (var zauqa = 0; zauqa < this.slots.length; zauqa++) if (this.slots[zauqa] && this.slots[zauqa].alive) this.release({ index: zauqa, generation: this.generations[zauqa], type: this.slots[zauqa].type });
        this.retired.length = 0;
        this.scope = null;
        return this;
    }
    report() {
        var zauqa = 0;
        for (var zauqb = 0; zauqb < this.slots.length; zauqb++) if (this.slots[zauqb] && this.slots[zauqb].alive) zauqa++;
        return { live: zauqa, capacity: this.slots.length, free: this.free.length, retired: this.retired.length, serial: this.serial, activeScope: this.scope && this.scope.label || null, stats: Object.assign({}, this.stats) };
    }
}

export { SafeGPUResourceRegistry };
