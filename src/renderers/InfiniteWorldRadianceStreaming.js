import { ProbeVolume } from "./ProbeVolume.js";

class InfiniteWorldRadianceStreaming {
    constructor(options) {
        options = options || {};
        this.loader = options.loader || null;
        this.unloader = options.unloader || null;
        this.maximumResidentRegions = Math.max(1, Math.floor(options.maximumResidentRegions || 32));
        this.maximumResidentBytes = Math.max(1024, Number(options.maximumResidentBytes || 268435456));
        this.loadRadius = Math.max(0, Number(options.loadRadius || 2048));
        this.prefetchRadius = Math.max(this.loadRadius, Number(options.prefetchRadius || this.loadRadius * 1.5));
        this.regions = new Map;
        this.resident = new Map;
        this.pending = new Map;
        this.frame = 0;
        this.stats = { requested: 0, loaded: 0, unloaded: 0, failed: 0, cancelled: 0, cacheHits: 0, bytesLoaded: 0 };
    }
    defineRegion(id, descriptor) { descriptor = Object.assign({}, descriptor); descriptor.id = id; descriptor.center = descriptor.center || [ 0, 0, 0 ]; descriptor.radius = Math.max(0, Number(descriptor.radius || 0)); descriptor.priority = Number(descriptor.priority || 0); descriptor.dependencies = descriptor.dependencies || []; this.regions.set(id, descriptor); return this; }
    distance(position, descriptor) { var dx = position[0] - descriptor.center[0], dy = position[1] - descriptor.center[1], dz = position[2] - descriptor.center[2]; return Math.max(0, Math.hypot(dx, dy, dz) - descriptor.radius); }
    desired(position, radius) { radius = radius === undefined ? this.loadRadius : radius; var result = []; this.regions.forEach(function(descriptor) { var distance = this.distance(position, descriptor); if (distance <= radius) result.push({ descriptor: descriptor, distance: distance }); }, this); result.sort(function(left, right) { return left.distance - right.distance || right.descriptor.priority - left.descriptor.priority || String(left.descriptor.id).localeCompare(String(right.descriptor.id)); }); return result; }
    estimateBytes(payload) { if (!payload) return 0; if (payload.bytes !== undefined) return Number(payload.bytes) || 0; var volume = payload.volume || payload; if (volume instanceof ProbeVolume) return volume.pack().data.byteLength; if (volume.data && volume.data.byteLength !== undefined) return volume.data.byteLength; return 0; }
    async load(id, options) {
        options = options || {}; if (this.resident.has(id)) { var hit = this.resident.get(id); hit.lastUsed = this.frame; this.stats.cacheHits++; return hit.payload; } if (this.pending.has(id)) return this.pending.get(id).promise;
        var descriptor = this.regions.get(id); if (!descriptor) throw new Error("Unknown radiance region"); var controller = typeof AbortController !== "undefined" ? new AbortController : null, streamer = this;
        var promise = Promise.resolve(this.loader ? this.loader(descriptor, { signal: controller ? controller.signal : null, priority: options.priority === undefined ? descriptor.priority : options.priority }) : descriptor.payload).then(function(payload) { streamer.pending.delete(id); var bytes = streamer.estimateBytes(payload); streamer.resident.set(id, { id: id, descriptor: descriptor, payload: payload, bytes: bytes, lastUsed: streamer.frame, loadedAt: streamer.frame }); streamer.stats.loaded++; streamer.stats.bytesLoaded += bytes; return streamer.trim().then(function() { return payload; }); }, function(error) { streamer.pending.delete(id); if (controller && controller.signal.aborted) streamer.stats.cancelled++; else streamer.stats.failed++; throw error; });
        this.pending.set(id, { promise: promise, controller: controller, descriptor: descriptor }); this.stats.requested++; return promise;
    }
    cancel(id) { var pending = this.pending.get(id); if (!pending) return false; if (pending.controller) pending.controller.abort(); this.pending.delete(id); this.stats.cancelled++; return true; }
    async unload(id) { var entry = this.resident.get(id); if (!entry) return false; this.resident.delete(id); if (this.unloader) await this.unloader(entry.payload, entry.descriptor); this.stats.unloaded++; return true; }
    residentBytes() { var bytes = 0; this.resident.forEach(function(entry) { bytes += entry.bytes; }); return bytes; }
    async trim(protectedIds) { protectedIds = protectedIds || new Set; while (this.resident.size > this.maximumResidentRegions || this.residentBytes() > this.maximumResidentBytes) { var candidate = null; this.resident.forEach(function(entry) { if (protectedIds.has(entry.id)) return; if (!candidate || entry.lastUsed < candidate.lastUsed || entry.lastUsed === candidate.lastUsed && entry.descriptor.priority < candidate.descriptor.priority) candidate = entry; }); if (!candidate) break; await this.unload(candidate.id); } return this; }
    async update(position, options) {
        options = options || {}; this.frame++; var required = this.desired(position, options.loadRadius === undefined ? this.loadRadius : options.loadRadius), prefetched = this.desired(position, options.prefetchRadius === undefined ? this.prefetchRadius : options.prefetchRadius), protectedIds = new Set, promises = [];
        for (var requiredIndex = 0; requiredIndex < required.length; requiredIndex++) { var requiredId = required[requiredIndex].descriptor.id; protectedIds.add(requiredId); promises.push(this.load(requiredId, { priority: 1000000 - requiredIndex })); }
        var prefetchLimit = Math.max(0, Math.floor(options.prefetchLimit === undefined ? 4 : options.prefetchLimit)); for (var prefetchIndex = 0; prefetchIndex < prefetched.length && promises.length < required.length + prefetchLimit; prefetchIndex++) { var prefetchId = prefetched[prefetchIndex].descriptor.id; if (protectedIds.has(prefetchId)) continue; promises.push(this.load(prefetchId, { priority: -prefetchIndex })); }
        var desiredIds = new Set(prefetched.map(function(item) { return item.descriptor.id; })); Array.from(this.pending.keys()).forEach(function(id) { if (!desiredIds.has(id)) this.cancel(id); }, this);
        var results = await Promise.allSettled(promises); await this.trim(protectedIds); return { required: required.map(function(item) { return item.descriptor.id; }), resident: Array.from(this.resident.keys()), results: results };
    }
    sample(position, normal, target) {
        target = target || [ 0, 0, 0 ]; target[0] = 0; target[1] = 0; target[2] = 0; var totalWeight = 0;
        this.resident.forEach(function(entry) { var volume = entry.payload && entry.payload.volume || entry.payload; if (!volume || typeof volume.sample !== "function") return; var distance = this.distance(position, entry.descriptor), blendDistance = Math.max(1e-6, Number(entry.descriptor.blendDistance || entry.descriptor.radius || 1)), weight = Math.max(0, 1 - distance / blendDistance); if (weight <= 0 && entry.descriptor.radius > 0) return; var sample = volume.sample(position, normal, [ 0, 0, 0 ]); target[0] += sample[0] * weight; target[1] += sample[1] * weight; target[2] += sample[2] * weight; totalWeight += weight; entry.lastUsed = this.frame; }, this);
        if (totalWeight > 0) { target[0] /= totalWeight; target[1] /= totalWeight; target[2] /= totalWeight; } return target;
    }
    manifest() { return { format: "faoxom-radiance-stream-manifest-1", maximumResidentRegions: this.maximumResidentRegions, maximumResidentBytes: this.maximumResidentBytes, loadRadius: this.loadRadius, prefetchRadius: this.prefetchRadius, regions: Array.from(this.regions.values()).map(function(region) { var descriptor = Object.assign({}, region); delete descriptor.payload; return descriptor; }) }; }
    restoreManifest(manifest) { if (!manifest || manifest.format !== "faoxom-radiance-stream-manifest-1") throw new Error("Unsupported radiance stream manifest"); this.maximumResidentRegions = manifest.maximumResidentRegions; this.maximumResidentBytes = manifest.maximumResidentBytes; this.loadRadius = manifest.loadRadius; this.prefetchRadius = manifest.prefetchRadius; this.regions.clear(); for (var index = 0; index < manifest.regions.length; index++) this.defineRegion(manifest.regions[index].id, manifest.regions[index]); return this; }
    report() { return { regions: this.regions.size, resident: this.resident.size, pending: this.pending.size, residentBytes: this.residentBytes(), frame: this.frame, stats: Object.assign({}, this.stats) }; }
}

export { InfiniteWorldRadianceStreaming };
