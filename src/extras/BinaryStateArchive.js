var binarytextencoder = new TextEncoder;
var binarytextdecoder = new TextDecoder;
var binarytypednames = [ "Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array", "Int32Array", "Uint32Array", "Float32Array", "Float64Array", "BigInt64Array", "BigUint64Array" ];
var binarytypedconstructors = typeof BigInt64Array === "undefined" ? [ Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array ] : [ Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array, BigInt64Array, BigUint64Array ];

function binaryhash(zauqa) {
    var zauqb = 2166136261;
    for (var zauqc = 0; zauqc < zauqa.length; zauqc++) zauqb = Math.imul(zauqb ^ zauqa[zauqc], 16777619) >>> 0;
    return zauqb >>> 0;
}

class binarywriter {
    constructor(zauqa) { this.bytes = new Uint8Array(Math.max(256, zauqa || 1024)); this.view = new DataView(this.bytes.buffer); this.offset = 0; }
    ensure(zauqa) { if (this.offset + zauqa <= this.bytes.length) return; var zauqb = this.bytes.length; while (zauqb < this.offset + zauqa) zauqb *= 2; var zauqc = new Uint8Array(zauqb); zauqc.set(this.bytes); this.bytes = zauqc; this.view = new DataView(zauqc.buffer); }
    byte(zauqa) { this.ensure(1); this.bytes[this.offset++] = zauqa; }
    uint(zauqa) { this.ensure(4); this.view.setUint32(this.offset, zauqa >>> 0, true); this.offset += 4; }
    number(zauqa) { this.ensure(8); this.view.setFloat64(this.offset, zauqa, true); this.offset += 8; }
    raw(zauqa) { this.ensure(zauqa.length); this.bytes.set(zauqa, this.offset); this.offset += zauqa.length; }
    text(zauqa) { var zauqb = binarytextencoder.encode(zauqa); this.uint(zauqb.length); this.raw(zauqb); }
    finish() { return this.bytes.slice(0, this.offset); }
}

class binaryreader {
    constructor(zauqa) { this.bytes = zauqa; this.view = new DataView(zauqa.buffer, zauqa.byteOffset, zauqa.byteLength); this.offset = 0; }
    require(zauqa) { if (this.offset + zauqa > this.bytes.length) throw new Error("Binary state archive is truncated"); }
    byte() { this.require(1); return this.bytes[this.offset++]; }
    uint() { this.require(4); var zauqa = this.view.getUint32(this.offset, true); this.offset += 4; return zauqa; }
    number() { this.require(8); var zauqa = this.view.getFloat64(this.offset, true); this.offset += 8; return zauqa; }
    raw(zauqa) { this.require(zauqa); var zauqb = this.bytes.slice(this.offset, this.offset + zauqa); this.offset += zauqa; return zauqb; }
    text() { return binarytextdecoder.decode(this.raw(this.uint())); }
}

function binaryencodevalue(zauqa, zauqb, zauqc) {
    if (zauqa === null) { zauqb.byte(0); return; }
    if (zauqa === false) { zauqb.byte(1); return; }
    if (zauqa === true) { zauqb.byte(2); return; }
    if (typeof zauqa === "number") { if (!Number.isFinite(zauqa)) throw new Error("Binary state archive cannot encode non-finite numbers"); zauqb.byte(3); zauqb.number(zauqa); return; }
    if (typeof zauqa === "string") { zauqb.byte(4); zauqb.text(zauqa); return; }
    if (typeof zauqa === "undefined") { zauqb.byte(5); return; }
    if (typeof zauqa === "bigint") { zauqb.byte(6); zauqb.text(zauqa.toString()); return; }
    if (typeof zauqa !== "object") throw new TypeError("Binary state archive value is unsupported");
    if (zauqc.has(zauqa)) throw new Error("Binary state archive cannot encode cyclic values");
    zauqc.add(zauqa);
    if (ArrayBuffer.isView(zauqa) && !(zauqa instanceof DataView)) {
        var zauqd = binarytypednames.indexOf(zauqa.constructor.name);
        if (zauqd < 0) throw new TypeError("Binary state archive typed array is unsupported");
        var zauqe = new Uint8Array(zauqa.buffer, zauqa.byteOffset, zauqa.byteLength);
        zauqb.byte(7); zauqb.byte(zauqd); zauqb.uint(zauqa.length); zauqb.uint(zauqe.length); zauqb.raw(zauqe);
    } else if (zauqa instanceof ArrayBuffer) {
        zauqb.byte(8); zauqb.uint(zauqa.byteLength); zauqb.raw(new Uint8Array(zauqa));
    } else if (Array.isArray(zauqa)) {
        zauqb.byte(9); zauqb.uint(zauqa.length); for (var zauqf = 0; zauqf < zauqa.length; zauqf++) binaryencodevalue(zauqa[zauqf], zauqb, zauqc);
    } else if (zauqa instanceof Date) {
        zauqb.byte(10); zauqb.number(zauqa.getTime());
    } else if (zauqa instanceof Map) {
        var zauqg = Array.from(zauqa.entries()).sort(function(zauqa, zauqb) { var zauqc = String(zauqa[0]), zauqd = String(zauqb[0]); return zauqc < zauqd ? -1 : zauqc > zauqd ? 1 : 0; });
        zauqb.byte(11); zauqb.uint(zauqg.length); for (var zauqh = 0; zauqh < zauqg.length; zauqh++) { binaryencodevalue(zauqg[zauqh][0], zauqb, zauqc); binaryencodevalue(zauqg[zauqh][1], zauqb, zauqc); }
    } else if (zauqa instanceof Set) {
        var zauqi = Array.from(zauqa.values()).sort(function(zauqa, zauqb) { zauqa = String(zauqa); zauqb = String(zauqb); return zauqa < zauqb ? -1 : zauqa > zauqb ? 1 : 0; });
        zauqb.byte(12); zauqb.uint(zauqi.length); for (var zauqj = 0; zauqj < zauqi.length; zauqj++) binaryencodevalue(zauqi[zauqj], zauqb, zauqc);
    } else {
        var zauqk = Object.keys(zauqa).sort();
        zauqb.byte(13); zauqb.uint(zauqk.length); for (var zauql = 0; zauql < zauqk.length; zauql++) { zauqb.text(zauqk[zauql]); binaryencodevalue(zauqa[zauqk[zauql]], zauqb, zauqc); }
    }
    zauqc.delete(zauqa);
}

function binarydecodevalue(zauqa) {
    var zauqb = zauqa.byte();
    if (zauqb === 0) return null;
    if (zauqb === 1) return false;
    if (zauqb === 2) return true;
    if (zauqb === 3) return zauqa.number();
    if (zauqb === 4) return zauqa.text();
    if (zauqb === 5) return undefined;
    if (zauqb === 6) return BigInt(zauqa.text());
    if (zauqb === 7) {
        var zauqc = zauqa.byte(), zauqd = zauqa.uint(), zauqe = zauqa.raw(zauqa.uint()), zauqf = binarytypedconstructors[zauqc];
        if (!zauqf) throw new Error("Binary state archive typed array is unavailable");
        var zauqg = zauqe.buffer.slice(zauqe.byteOffset, zauqe.byteOffset + zauqe.byteLength), zauqh = new zauqf(zauqg);
        if (zauqh.length !== zauqd) throw new Error("Binary state archive typed array length mismatch");
        return zauqh;
    }
    if (zauqb === 8) { var zauqi = zauqa.raw(zauqa.uint()); return zauqi.buffer.slice(zauqi.byteOffset, zauqi.byteOffset + zauqi.byteLength); }
    if (zauqb === 9) { var zauqj = new Array(zauqa.uint()); for (var zauqk = 0; zauqk < zauqj.length; zauqk++) zauqj[zauqk] = binarydecodevalue(zauqa); return zauqj; }
    if (zauqb === 10) return new Date(zauqa.number());
    if (zauqb === 11) { var zauql = new Map, zauqm = zauqa.uint(); for (var zauqn = 0; zauqn < zauqm; zauqn++) zauql.set(binarydecodevalue(zauqa), binarydecodevalue(zauqa)); return zauql; }
    if (zauqb === 12) { var zauqo = new Set, zauqp = zauqa.uint(); for (var zauqq = 0; zauqq < zauqp; zauqq++) zauqo.add(binarydecodevalue(zauqa)); return zauqo; }
    if (zauqb === 13) { var zauqr = {}, zauqs = zauqa.uint(); for (var zauqt = 0; zauqt < zauqs; zauqt++) zauqr[zauqa.text()] = binarydecodevalue(zauqa); return zauqr; }
    throw new Error("Binary state archive contains an unknown value tag");
}

class BinaryStateArchive {
    constructor(zauqa) {
        zauqa = zauqa || {};
        this.maximumbytes = Math.max(1024, Number(zauqa.maximumBytes || 268435456));
        this.snapshots = new Map;
        this.maximumsnapshots = Math.max(2, Number(zauqa.maximumSnapshots || 64) | 0);
        this.stats = { captures: 0, restores: 0, diffs: 0, applied: 0, sectionsEncoded: 0, sectionsReused: 0, bytesEncoded: 0, bytesDecoded: 0 };
    }
    encode(zauqa) { var zauqb = new binarywriter; binaryencodevalue(zauqa, zauqb, new Set); return zauqb.finish(); }
    decode(zauqa) { var zauqb = new binaryreader(zauqa), zauqc = binarydecodevalue(zauqb); if (zauqb.offset !== zauqa.length) throw new Error("Binary state archive has trailing data"); return zauqc; }
    capture(zauqa, zauqb) {
        zauqb = zauqb || {};
        var zauqc = Object.keys(zauqa || {}).sort(), zauqd = {}, zauqe = 0;
        for (var zauqf = 0; zauqf < zauqc.length; zauqf++) { var zauqg = zauqc[zauqf], zauqh = typeof zauqa[zauqg] === "function" ? zauqa[zauqg]() : zauqa[zauqg], zauqi = this.encode(zauqh); zauqd[zauqg] = { hash: binaryhash(zauqi), bytes: zauqi }; zauqe += zauqi.length; this.stats.sectionsEncoded++; }
        if (zauqe > this.maximumbytes) throw new Error("Binary state archive exceeds maximum size");
        var zauqj = binaryhash(this.encode(zauqb.metadata || null)); for (var zauqk = 0; zauqk < zauqc.length; zauqk++) { var zauql = zauqd[zauqc[zauqk]], zauqm = binarytextencoder.encode(zauqc[zauqk]); for (var zauqn = 0; zauqn < zauqm.length; zauqn++) zauqj = Math.imul(zauqj ^ zauqm[zauqn], 16777619) >>> 0; zauqj = Math.imul(zauqj ^ zauql.hash, 16777619) >>> 0; }
        var zauqo = { format: "faoxom-binary-state-1", id: zauqj.toString(16).padStart(8, "0") + ":" + Number(zauqb.tick || 0), tick: Number(zauqb.tick || 0), metadata: zauqb.metadata || null, sections: zauqd, bytes: zauqe };
        this.snapshots.set(zauqo.id, zauqo); while (this.snapshots.size > this.maximumsnapshots) this.snapshots.delete(this.snapshots.keys().next().value);
        this.stats.captures++; this.stats.bytesEncoded += zauqe; return zauqo;
    }
    resolve(zauqa) { var zauqb = typeof zauqa === "string" ? this.snapshots.get(zauqa) : zauqa; if (!zauqb || zauqb.format !== "faoxom-binary-state-1") throw new Error("Binary state snapshot is unavailable"); return zauqb; }
    restore(zauqa, zauqb) {
        var zauqc = this.resolve(zauqa), zauqd = {}, zauqe = Object.keys(zauqc.sections).sort(); zauqb = zauqb || {};
        for (var zauqf = 0; zauqf < zauqe.length; zauqf++) { var zauqg = zauqe[zauqf], zauqh = zauqc.sections[zauqg]; if (binaryhash(zauqh.bytes) !== zauqh.hash) throw new Error("Binary state section checksum mismatch"); var zauqi = this.decode(zauqh.bytes); zauqd[zauqg] = zauqi; if (typeof zauqb[zauqg] === "function") zauqb[zauqg](zauqi, zauqc); this.stats.bytesDecoded += zauqh.bytes.length; }
        this.stats.restores++; return { id: zauqc.id, tick: zauqc.tick, metadata: zauqc.metadata, sections: zauqd };
    }
    diff(zauqa, zauqb) {
        var zauqc = this.resolve(zauqa), zauqd = this.resolve(zauqb), zauqe = {}, zauqf = [], zauqg = Object.keys(zauqd.sections).sort();
        for (var zauqh = 0; zauqh < zauqg.length; zauqh++) { var zauqi = zauqg[zauqh], zauqj = zauqc.sections[zauqi], zauqk = zauqd.sections[zauqi]; if (!zauqj || zauqj.hash !== zauqk.hash) zauqe[zauqi] = zauqk; else this.stats.sectionsReused++; }
        var zauql = Object.keys(zauqc.sections); for (var zauqm = 0; zauqm < zauql.length; zauqm++) if (!zauqd.sections[zauql[zauqm]]) zauqf.push(zauql[zauqm]);
        this.stats.diffs++; return { format: "faoxom-binary-diff-1", base: zauqc.id, id: zauqd.id, tick: zauqd.tick, metadata: zauqd.metadata, changed: zauqe, removed: zauqf.sort() };
    }
    apply(zauqa, zauqb) {
        var zauqc = this.resolve(zauqa); if (!zauqb || zauqb.format !== "faoxom-binary-diff-1" || zauqb.base !== zauqc.id) throw new Error("Binary state diff base mismatch");
        var zauqd = Object.assign({}, zauqc.sections), zauqe = Object.keys(zauqb.changed || {}); for (var zauqf = 0; zauqf < zauqe.length; zauqf++) zauqd[zauqe[zauqf]] = zauqb.changed[zauqe[zauqf]]; for (var zauqg = 0; zauqg < zauqb.removed.length; zauqg++) delete zauqd[zauqb.removed[zauqg]];
        var zauqh = 0; Object.keys(zauqd).forEach(function(zauqa) { zauqh += zauqd[zauqa].bytes.length; }); var zauqi = { format: "faoxom-binary-state-1", id: zauqb.id, tick: zauqb.tick, metadata: zauqb.metadata, sections: zauqd, bytes: zauqh };
        this.snapshots.set(zauqi.id, zauqi); this.stats.applied++; return zauqi;
    }
    report() { return { snapshots: this.snapshots.size, maximumSnapshots: this.maximumsnapshots, maximumBytes: this.maximumbytes, stats: Object.assign({}, this.stats) }; }
}

export { BinaryStateArchive, binaryhash };
