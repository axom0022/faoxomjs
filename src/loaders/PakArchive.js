var paktextencoder = new TextEncoder;
var paktextdecoder = new TextDecoder;
var pakmagic = new Uint8Array([ 70, 65, 79, 88, 80, 65, 75, 12 ]);

function pakhash(zauqa) { var zauqb = 2166136261; for (var zauqc = 0; zauqc < zauqa.length; zauqc++) zauqb = Math.imul(zauqb ^ zauqa[zauqc], 16777619) >>> 0; return zauqb >>> 0; }
function pakpath(zauqa) { zauqa = String(zauqa).replace(/\\/g, "/").replace(/^\/+/, ""); var zauqb = zauqa.split("/"), zauqc = []; for (var zauqd = 0; zauqd < zauqb.length; zauqd++) { var zauqe = zauqb[zauqd]; if (!zauqe || zauqe === ".") continue; if (zauqe === "..") throw new Error("Pak archive path cannot escape its root"); zauqc.push(zauqe); } if (!zauqc.length) throw new Error("Pak archive path is empty"); return zauqc.join("/"); }
function pakalign(zauqa) { return zauqa + 15 & ~15; }
function pakbase64(zauqa) { if (typeof Buffer !== "undefined") return Buffer.from(zauqa).toString("base64"); var zauqb = ""; for (var zauqc = 0; zauqc < zauqa.length; zauqc++) zauqb += String.fromCharCode(zauqa[zauqc]); return btoa(zauqb); }
function pakunbase64(zauqa) { if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(zauqa, "base64")); var zauqb = atob(zauqa), zauqc = new Uint8Array(zauqb.length); for (var zauqd = 0; zauqd < zauqb.length; zauqd++) zauqc[zauqd] = zauqb.charCodeAt(zauqd); return zauqc; }
function paksubtle(zauqa) { var zauqb = zauqa || typeof crypto !== "undefined" && crypto; if (!zauqb || !zauqb.subtle) throw new Error("Pak archive signing requires WebCrypto"); return zauqb.subtle; }
function paksignedbytes(zauqa) { return paktextencoder.encode(JSON.stringify({ format: "faoxom-pak-12", entries: zauqa })); }

class PakArchiveBuilder {
    constructor(zauqa) { zauqa = zauqa || {}; this.entries = new Map; this.maximumbytes = Math.max(1024, Number(zauqa.maximumBytes || 2147483647)); this.stats = { files: 0, sourceBytes: 0, packageBytes: 0, deduplicatedBytes: 0 }; }
    add(zauqa, zauqb, zauqc) {
        zauqa = pakpath(zauqa); zauqc = zauqc || {};
        var zauqd = typeof zauqb === "string" ? paktextencoder.encode(zauqb) : zauqb instanceof Uint8Array ? zauqb.slice() : new Uint8Array(zauqb.buffer || zauqb, zauqb.byteOffset || 0, zauqb.byteLength).slice();
        if (this.entries.has(zauqa)) throw new Error("Duplicate pak archive path " + zauqa);
        this.entries.set(zauqa, { path: zauqa, bytes: zauqd, hash: pakhash(zauqd), mime: zauqc.mime || "application/octet-stream", encoding: zauqc.encoding || "identity", priority: Number(zauqc.priority || 0), group: zauqc.group || "default", metadata: zauqc.metadata || null, encryption: zauqc.encryption || null });
        this.stats.files++; this.stats.sourceBytes += zauqd.length; return this;
    }
    async addEncrypted(zauqa, zauqb, zauqc, zauqd) { zauqa = pakpath(zauqa); zauqd = zauqd || {}; var zauqe = typeof zauqb === "string" ? paktextencoder.encode(zauqb) : zauqb instanceof Uint8Array ? zauqb : new Uint8Array(zauqb.buffer || zauqb, zauqb.byteOffset || 0, zauqb.byteLength), zauqf = zauqd.crypto || typeof crypto !== "undefined" && crypto; paksubtle(zauqf); if (!zauqf.getRandomValues && !zauqd.iv) throw new Error("Pak archive encryption requires secure random values"); var zauqg = zauqd.iv ? new Uint8Array(zauqd.iv) : zauqf.getRandomValues(new Uint8Array(12)), zauqh = await zauqf.subtle.encrypt({ name: "AES-GCM", iv: zauqg, additionalData: paktextencoder.encode(zauqa), tagLength: 128 }, zauqc, zauqe); return this.add(zauqa, new Uint8Array(zauqh), Object.assign({}, zauqd, { crypto: undefined, iv: undefined, encryption: { algorithm: "AES-GCM", keyId: zauqd.keyId === undefined ? null : String(zauqd.keyId), iv: pakbase64(zauqg), tagLength: 128 } })); }
    remove(zauqa) { zauqa = pakpath(zauqa); var zauqb = this.entries.get(zauqa); if (!zauqb) return false; this.entries.delete(zauqa); this.stats.files--; this.stats.sourceBytes -= zauqb.bytes.length; return true; }
    build() {
        this.stats.deduplicatedBytes = 0;
        var zauqa = Array.from(this.entries.values()).sort(function(zauqa, zauqb) { return zauqa.path < zauqb.path ? -1 : zauqa.path > zauqb.path ? 1 : 0; }), zauqb = 24, zauqc = new Map, zauqd = [];
        for (var zauqe = 0; zauqe < zauqa.length; zauqe++) {
            var zauqf = zauqa[zauqe], zauqg = zauqf.hash + ":" + zauqf.bytes.length, zauqh = zauqc.get(zauqg);
            if (zauqh && zauqh.bytes.length === zauqf.bytes.length) { var zauqi = true; for (var zauqj = 0; zauqj < zauqf.bytes.length; zauqj++) if (zauqh.bytes[zauqj] !== zauqf.bytes[zauqj]) { zauqi = false; break; } if (zauqi) { zauqf.offset = zauqh.offset; this.stats.deduplicatedBytes += zauqf.bytes.length; } }
            if (zauqf.offset === undefined) { zauqb = pakalign(zauqb); zauqf.offset = zauqb; zauqb += zauqf.bytes.length; zauqc.set(zauqg, zauqf); }
            zauqd.push({ path: zauqf.path, offset: zauqf.offset, length: zauqf.bytes.length, hash: zauqf.hash, mime: zauqf.mime, encoding: zauqf.encoding, priority: zauqf.priority, group: zauqf.group, metadata: zauqf.metadata, encryption: zauqf.encryption });
        }
        var zauqk = pakalign(zauqb), zauql = paktextencoder.encode(JSON.stringify({ format: "faoxom-pak-12", entries: zauqd })), zauqm = zauqk + zauql.length;
        if (zauqm > this.maximumbytes) throw new Error("Pak archive exceeds maximum size");
        var zauqn = new Uint8Array(zauqm), zauqo = new DataView(zauqn.buffer); zauqn.set(pakmagic, 0); zauqo.setUint32(8, 12, true); zauqo.setUint32(12, zauqd.length, true); zauqo.setUint32(16, zauqk, true); zauqo.setUint32(20, zauql.length, true);
        zauqc.forEach(function(zauqa) { zauqn.set(zauqa.bytes, zauqa.offset); }); zauqn.set(zauql, zauqk); this.stats.packageBytes = zauqn.length; return zauqn;
    }
    async buildSigned(zauqa, zauqb) {
        zauqb = zauqb || {}; var zauqc = this.build(), zauqd = new DataView(zauqc.buffer, zauqc.byteOffset, zauqc.byteLength), zauqe = zauqd.getUint32(16, true), zauqf = zauqd.getUint32(20, true), zauqg = JSON.parse(paktextdecoder.decode(zauqc.subarray(zauqe, zauqe + zauqf))), zauqh = await paksubtle(zauqb.crypto).sign({ name: "Ed25519" }, zauqa, paksignedbytes(zauqg.entries)), zauqi = { algorithm: "Ed25519", keyId: zauqb.keyId === undefined ? null : String(zauqb.keyId), value: pakbase64(new Uint8Array(zauqh)) }, zauqj = paktextencoder.encode(JSON.stringify({ format: "faoxom-pak-12", entries: zauqg.entries, signature: zauqi })), zauqk = new Uint8Array(zauqe + zauqj.length); zauqk.set(zauqc.subarray(0, zauqe)); zauqk.set(zauqj, zauqe); var zauql = new DataView(zauqk.buffer); zauql.setUint32(20, zauqj.length, true); if (zauqk.length > this.maximumbytes) throw new Error("Pak archive exceeds maximum size"); this.stats.packageBytes = zauqk.length; return zauqk;
    }
    report() { return { entries: this.entries.size, maximumBytes: this.maximumbytes, stats: Object.assign({}, this.stats) }; }
}

class PakArchiveReader {
    constructor(zauqa, zauqb) {
        zauqb = zauqb || {}; this.source = zauqa; this.size = Number(zauqb.size || zauqa && zauqa.byteLength || 0); this.entries = new Map; this.groups = new Map; this.ready = false; this.verify = zauqb.verify !== false; this.publickey = zauqb.publicKey || null; this.requiresignature = zauqb.requireSignature === true; this.cryptoprovider = zauqb.crypto || null; this.decryptionkeys = zauqb.decryptionKeys || null; this.signature = null; this.signatureverified = false; this.maximumconcurrency = Math.max(1, Number(zauqb.maximumConcurrency || 6) | 0); this.maximumcachebytes = Math.max(0, Number(zauqb.maximumCacheBytes === undefined ? 67108864 : zauqb.maximumCacheBytes)); this.cachebytes = 0; this.stats = { rangeRequests: 0, bytesRead: 0, filesRead: 0, integrityFailures: 0, cacheHits: 0, signatureChecks: 0, signatureFailures: 0, decryptions: 0, decryptionFailures: 0, cacheEvictions: 0 }; this.cache = new Map;
    }
    async range(zauqa, zauqb) {
        if (!Number.isSafeInteger(zauqa) || !Number.isSafeInteger(zauqb) || zauqa < 0 || zauqb < zauqa || this.size && zauqb > this.size) throw new RangeError("Invalid pak archive range");
        this.stats.rangeRequests++; var zauqc;
        if (typeof this.source === "function") zauqc = await this.source(zauqa, zauqb); else { var zauqd = this.source instanceof Uint8Array ? this.source : new Uint8Array(this.source); zauqc = zauqd.slice(zauqa, zauqb); }
        zauqc = zauqc instanceof Uint8Array ? zauqc : new Uint8Array(zauqc); if (zauqc.length !== zauqb - zauqa) throw new Error("Pak archive range length mismatch"); this.stats.bytesRead += zauqc.length; return zauqc;
    }
    async open() {
        var zauqa = await this.range(0, 24); for (var zauqb = 0; zauqb < pakmagic.length; zauqb++) if (zauqa[zauqb] !== pakmagic[zauqb]) throw new Error("Pak archive magic mismatch");
        var zauqc = new DataView(zauqa.buffer, zauqa.byteOffset, zauqa.byteLength), zauqd = zauqc.getUint32(8, true), zauqe = zauqc.getUint32(12, true), zauqf = zauqc.getUint32(16, true), zauqg = zauqc.getUint32(20, true); if (zauqd !== 12) throw new Error("Pak archive version mismatch"); if (this.size && zauqf + zauqg > this.size) throw new Error("Pak archive index range is invalid");
        var zauqh = JSON.parse(paktextdecoder.decode(await this.range(zauqf, zauqf + zauqg))); if (!zauqh || zauqh.format !== "faoxom-pak-12" || !Array.isArray(zauqh.entries) || zauqh.entries.length !== zauqe) throw new Error("Pak archive index is invalid");
        this.signature = zauqh.signature || null; if ((this.requiresignature || this.publickey) && !this.signature) { this.stats.signatureFailures++; throw new Error("Pak archive signature is required"); } if (this.signature) { if (this.signature.algorithm !== "Ed25519") { this.stats.signatureFailures++; throw new Error("Pak archive signature algorithm is unsupported"); } if (this.publickey) { this.stats.signatureChecks++; var signaturevalid = await paksubtle(this.cryptoprovider).verify({ name: "Ed25519" }, this.publickey, pakunbase64(this.signature.value), paksignedbytes(zauqh.entries)); if (!signaturevalid) { this.stats.signatureFailures++; throw new Error("Pak archive signature verification failed"); } this.signatureverified = true; } else if (this.requiresignature) { this.stats.signatureFailures++; throw new Error("Pak archive public key is required"); } }
        for (var zauqi = 0; zauqi < zauqh.entries.length; zauqi++) { var zauqj = zauqh.entries[zauqi]; zauqj.path = pakpath(zauqj.path); if (!Number.isSafeInteger(zauqj.offset) || !Number.isSafeInteger(zauqj.length) || zauqj.offset < 24 || zauqj.length < 0 || zauqj.offset + zauqj.length > zauqf) throw new Error("Pak archive entry range is invalid"); if (this.entries.has(zauqj.path)) throw new Error("Pak archive index contains duplicate paths"); this.entries.set(zauqj.path, zauqj); var zauqk = this.groups.get(zauqj.group) || []; zauqk.push(zauqj.path); this.groups.set(zauqj.group, zauqk); }
        this.ready = true; return this;
    }
    entry(zauqa) { if (!this.ready) throw new Error("Pak archive reader is not open"); zauqa = pakpath(zauqa); var zauqb = this.entries.get(zauqa); if (!zauqb) throw new Error("Pak archive entry is unavailable " + zauqa); return zauqb; }
    cacheEntry(zauqa, zauqb) { if (!this.maximumcachebytes || zauqb.length > this.maximumcachebytes) return false; var zauqc = this.cache.get(zauqa); if (zauqc) { this.cachebytes -= zauqc.length; this.cache.delete(zauqa); } while (this.cache.size && this.cachebytes + zauqb.length > this.maximumcachebytes) { var zauqd = this.cache.keys().next().value, zauqe = this.cache.get(zauqd); this.cache.delete(zauqd); this.cachebytes -= zauqe.length; this.stats.cacheEvictions++; } this.cache.set(zauqa, zauqb); this.cachebytes += zauqb.length; return true; }
    async read(zauqa, zauqb) {
        zauqb = zauqb || {}; var zauqc = this.entry(zauqa), zauqd = this.cache.get(zauqc.path); if (zauqd) { this.cache.delete(zauqc.path); this.cache.set(zauqc.path, zauqd); this.stats.cacheHits++; return zauqd.slice(); }
        var zauqe = await this.range(zauqc.offset, zauqc.offset + zauqc.length); if ((zauqb.verify === undefined ? this.verify : zauqb.verify) && pakhash(zauqe) !== zauqc.hash) { this.stats.integrityFailures++; throw new Error("Pak archive entry checksum mismatch " + zauqc.path); }
        if (zauqc.encryption) { if (zauqc.encryption.algorithm !== "AES-GCM") throw new Error("Pak archive encryption algorithm is unsupported"); var keysource = zauqb.decryptionKeys || this.decryptionkeys, encryptionkey = typeof keysource === "function" ? await keysource(zauqc.encryption.keyId, zauqc) : keysource instanceof Map ? keysource.get(zauqc.encryption.keyId) : keysource && keysource.type && keysource.algorithm ? keysource : keysource && keysource[zauqc.encryption.keyId]; if (!encryptionkey) { this.stats.decryptionFailures++; throw new Error("Pak archive decryption key is unavailable " + String(zauqc.encryption.keyId)); } try { var decrypted = await paksubtle(zauqb.crypto || this.cryptoprovider).decrypt({ name: "AES-GCM", iv: pakunbase64(zauqc.encryption.iv), additionalData: paktextencoder.encode(zauqc.path), tagLength: Number(zauqc.encryption.tagLength || 128) }, encryptionkey, zauqe); zauqe = new Uint8Array(decrypted); this.stats.decryptions++; } catch (zauqf) { this.stats.decryptionFailures++; throw new Error("Pak archive decryption failed " + zauqc.path); } }
        if (zauqb.cache !== false) this.cacheEntry(zauqc.path, zauqe); this.stats.filesRead++; return zauqe.slice();
    }
    async readText(zauqa, zauqb) { return paktextdecoder.decode(await this.read(zauqa, zauqb)); }
    async readGroup(zauqa, zauqb) {
        zauqb = zauqb || {}; var zauqc = (this.groups.get(String(zauqa)) || []).slice(), zauqd = this; zauqc.sort(function(zauqa, zauqb) { return zauqd.entry(zauqb).priority - zauqd.entry(zauqa).priority || (zauqa < zauqb ? -1 : 1); }); var zauqe = {}, zauqf = 0;
        async function pakworker() { while (zauqf < zauqc.length) { var zauqa = zauqc[zauqf++]; zauqe[zauqa] = await zauqd.read(zauqa, zauqb); } }
        var zauqg = [], zauqh = Math.min(this.maximumconcurrency, zauqc.length); for (var zauqi = 0; zauqi < zauqh; zauqi++) zauqg.push(pakworker()); await Promise.all(zauqg); return zauqe;
    }
    clearCache() { this.cache.clear(); this.cachebytes = 0; return this; }
    report() { return { ready: this.ready, entries: this.entries.size, groups: this.groups.size, cached: this.cache.size, cacheBytes: this.cachebytes, maximumCacheBytes: this.maximumcachebytes, maximumConcurrency: this.maximumconcurrency, signed: !!this.signature, signatureVerified: this.signatureverified, keyId: this.signature && this.signature.keyId, stats: Object.assign({}, this.stats) }; }
}

export { PakArchiveBuilder, PakArchiveReader, pakhash, pakpath };
