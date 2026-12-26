import { PakArchiveBuilder, PakArchiveReader } from "./PakArchive.js";
import { ProductionWorkerPool } from "../extras/ProductionWorkerPool.js";

function compilerbytes(value) { return value instanceof Uint8Array ? value : new Uint8Array(value.buffer || value, value.byteOffset || 0, value.byteLength); }
async function compilerhash(bytes) {
    bytes = compilerbytes(bytes);
    if (typeof crypto !== "undefined" && crypto.subtle) {
        var digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
        return Array.from(digest).map(function(value) { return value.toString(16).padStart(2, "0"); }).join("");
    }
    var hash = 2166136261; for (var index = 0; index < bytes.length; index++) hash = Math.imul(hash ^ bytes[index], 16777619) >>> 0;
    return ("00000000" + hash.toString(16)).slice(-8);
}

class OPFSContentAddressedCache {
    constructor(options) { options = options || {}; this.directory = options.directory || "faoxom-assets-v1"; this.memory = new Map; this.root = null; this.stats = { hits: 0, misses: 0, writes: 0, bytes: 0, opfs: false }; }
    async open() {
        if (this.root) return this;
        if (typeof navigator !== "undefined" && navigator.storage && navigator.storage.getDirectory) {
            var storage = await navigator.storage.getDirectory(); this.root = await storage.getDirectoryHandle(this.directory, { create: true }); this.stats.opfs = true;
        }
        return this;
    }
    async get(key) {
        await this.open();
        if (this.root) try { var handle = await this.root.getFileHandle(key + ".pak"), file = await handle.getFile(); this.stats.hits++; return new Uint8Array(await file.arrayBuffer()); } catch (error) { if (error && error.name !== "NotFoundError") throw error; }
        if (this.memory.has(key)) { this.stats.hits++; return this.memory.get(key).slice(); }
        this.stats.misses++; return null;
    }
    async put(key, value) {
        value = compilerbytes(value); await this.open();
        if (this.root) { var handle = await this.root.getFileHandle(key + ".pak", { create: true }), writable = await handle.createWritable(); await writable.write(value); await writable.close(); }
        else this.memory.set(key, value.slice());
        this.stats.writes++; this.stats.bytes += value.length; return key;
    }
    async remove(key) { await this.open(); this.memory.delete(key); if (this.root) try { await this.root.removeEntry(key + ".pak"); } catch (error) { if (error && error.name !== "NotFoundError") throw error; } }
    report() { return { directory: this.directory, entries: this.memory.size, stats: Object.assign({}, this.stats) }; }
}

class RawGLBCompiler {
    constructor(options) {
        options = options || {}; this.cache = options.cache || new OPFSContentAddressedCache(options);
        this.workerPool = options.workerPool || new ProductionWorkerPool(options.workerOptions);
        this.ownsWorkerPool = !options.workerPool; this.optimizers = []; this.version = String(options.version || "1");
        this.stats = { compiles: 0, cacheHits: 0, workerCompiles: 0, optimizerRuns: 0, sourceBytes: 0, packageBytes: 0 };
    }
    use(name, optimizer) { if (typeof optimizer !== "function") throw new TypeError("GLB optimizer must be a function"); this.optimizers.push({ name: String(name), run: optimizer }); return this; }
    async compile(source, options) {
        options = options || {}; var bytes = compilerbytes(source), sourceHash = await compilerhash(bytes), key = await compilerhash(new TextEncoder().encode(sourceHash + ":" + this.version + ":" + (options.profile || "default")));
        if (options.cache !== false) { var cached = await this.cache.get(key); if (cached) { this.stats.cacheHits++; return this.result(key, cached, true); } }
        var working = bytes.slice(), metadata;
        if (this.workerPool) {
            var workerBytes = working.slice(), compiled = await this.workerPool.run("compile-glb", { bytes: workerBytes, profile: options.profile || "default" }, [ workerBytes.buffer ]);
            working = compiled.bytes; metadata = compiled.manifest; this.stats.workerCompiles++;
        }
        for (var index = 0; index < this.optimizers.length; index++) { var output = await this.optimizers[index].run(working, { manifest: metadata, options: options }); if (output) working = compilerbytes(output.bytes || output); this.stats.optimizerRuns++; }
        var manifest = Object.assign({ format: "faoxom-compiled-glb-1", key: key, sourceHash: sourceHash, profile: options.profile || "default", optimizers: this.optimizers.map(function(item) { return item.name; }), sourceBytes: bytes.length, optimizedBytes: working.length }, metadata || {});
        var builder = new PakArchiveBuilder; builder.add("scene.glb", working, { mime: "model/gltf-binary", group: "scene", priority: 100, metadata: { optimized: true } }); builder.add("manifest.json", JSON.stringify(manifest), { mime: "application/json", group: "metadata", priority: 100 });
        var pak = builder.build(); if (options.cache !== false) await this.cache.put(key, pak);
        this.stats.compiles++; this.stats.sourceBytes += bytes.length; this.stats.packageBytes += pak.length; return this.result(key, pak, false, manifest);
    }
    async result(key, pak, cached, manifest) {
        var reader = new PakArchiveReader(pak); await reader.open();
        if (!manifest) manifest = JSON.parse(await reader.readText("manifest.json"));
        return { key: key, pak: pak, reader: reader, manifest: manifest, cached: cached };
    }
    dispose() { if (this.ownsWorkerPool && this.workerPool && this.workerPool.terminate) this.workerPool.terminate(); }
    report() { return { optimizers: this.optimizers.map(function(item) { return item.name; }), cache: this.cache.report(), stats: Object.assign({}, this.stats) }; }
}

export { OPFSContentAddressedCache, RawGLBCompiler, compilerhash };
