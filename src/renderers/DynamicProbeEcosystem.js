import { ProbeVolume } from "./ProbeVolume.js";

class DynamicProbeEcosystem {
    constructor(options) {
        options = options || {};
        this.maximumProbes = Math.max(1, Math.floor(options.maximumProbes || 65536));
        this.minimumSpacing = Math.max(1e-4, Number(options.minimumSpacing || .5));
        this.volumes = new Map;
        this.dirtyRegions = new Set;
        this.frame = 0;
        this.stats = { spawned: 0, removed: 0, relocated: 0, classified: 0, merged: 0, split: 0, updates: 0 };
    }
    addRegion(id, volume, options) {
        if (this.volumes.has(id)) throw new Error("Probe region already exists");
        if (!(volume instanceof ProbeVolume)) volume = new ProbeVolume(volume);
        options = options || {};
        this.volumes.set(id, { id: id, volume: volume, priority: Number(options.priority) || 0, bounds: options.bounds || this.volumeBounds(volume), lastUsed: this.frame, dynamic: options.dynamic !== false });
        this.dirtyRegions.add(id);
        return volume;
    }
    removeRegion(id) { var entry = this.volumes.get(id); if (!entry) return false; this.stats.removed += entry.volume.probes.length; this.volumes.delete(id); this.dirtyRegions.delete(id); return true; }
    volumeBounds(volume) { return { minimum: volume.origin.slice(), maximum: [ volume.origin[0] + Math.max(0, volume.dimensions[0] - 1) * volume.spacing[0], volume.origin[1] + Math.max(0, volume.dimensions[1] - 1) * volume.spacing[1], volume.origin[2] + Math.max(0, volume.dimensions[2] - 1) * volume.spacing[2] ] }; }
    totalProbes() { var count = 0; this.volumes.forEach(function(entry) { count += entry.volume.probes.length; }); return count; }
    spawn(regionId, probe) {
        var entry = this.volumes.get(regionId); if (!entry) throw new Error("Unknown probe region"); if (this.totalProbes() >= this.maximumProbes) this.trim(1); if (this.totalProbes() >= this.maximumProbes) return -1;
        entry.volume.probes.push(Object.assign({ active: true, samples: 0, sphericalHarmonics: new Float32Array(27) }, probe)); entry.volume.version++; this.dirtyRegions.add(regionId); this.stats.spawned++; return entry.volume.probes.length - 1;
    }
    classify(regionId, options) { var entry = this.volumes.get(regionId); if (!entry) throw new Error("Unknown probe region"); entry.volume.classify(options); this.dirtyRegions.add(regionId); this.stats.classified += entry.volume.probes.length; return entry.volume; }
    relocate(regionId, resolver, options) { var entry = this.volumes.get(regionId); if (!entry) throw new Error("Unknown probe region"); var before = entry.volume.probes.map(function(probe) { return probe.position ? probe.position.slice() : null; }); entry.volume.relocate(resolver, options); for (var index = 0; index < entry.volume.probes.length; index++) { var previous = before[index], current = entry.volume.probes[index].position; if (current && (!previous || current[0] !== previous[0] || current[1] !== previous[1] || current[2] !== previous[2])) this.stats.relocated++; } this.dirtyRegions.add(regionId); return entry.volume; }
    importance(position, probe, options) { options = options || {}; var probePosition = probe.position || [ 0, 0, 0 ], dx = position[0] - probePosition[0], dy = position[1] - probePosition[1], dz = position[2] - probePosition[2], distance = Math.hypot(dx, dy, dz), samples = Math.max(1, probe.samples || 0), variance = probe.visibility ? Math.max(0, (probe.visibility.meanSquaredDistance || 0) - Math.pow(probe.visibility.meanDistance || 0, 2)) : 0; return (probe.active === false ? 0 : 1) * (1 + variance) * Math.sqrt(samples) / Math.max(this.minimumSpacing, distance); }
    split(regionId, index, options) {
        var entry = this.volumes.get(regionId), probe = entry && entry.volume.probes[index]; if (!probe) return [];
        options = options || {}; var distance = Math.max(this.minimumSpacing, Number(options.distance || this.minimumSpacing)), base = probe.position || entry.volume.gridPosition(index), offsets = [ [ -1, 0, 0 ], [ 1, 0, 0 ], [ 0, -1, 0 ], [ 0, 1, 0 ], [ 0, 0, -1 ], [ 0, 0, 1 ] ], created = [];
        for (var offsetIndex = 0; offsetIndex < offsets.length && this.totalProbes() < this.maximumProbes; offsetIndex++) { var clone = Object.assign({}, probe, { position: [ base[0] + offsets[offsetIndex][0] * distance, base[1] + offsets[offsetIndex][1] * distance, base[2] + offsets[offsetIndex][2] * distance ], sphericalHarmonics: Float32Array.from(probe.sphericalHarmonics || []) }); created.push(this.spawn(regionId, clone)); }
        this.stats.split++; return created;
    }
    merge(regionId, indices) {
        var entry = this.volumes.get(regionId); if (!entry || !indices || indices.length < 2) return -1;
        indices = Array.from(new Set(indices)).filter(function(index) { return index >= 0 && index < entry.volume.probes.length; }).sort(function(a, b) { return a - b; }); if (indices.length < 2) return -1;
        var position = [ 0, 0, 0 ], coefficients = new Float64Array(27), samples = 0, active = false;
        for (var listIndex = 0; listIndex < indices.length; listIndex++) { var probe = entry.volume.probes[indices[listIndex]], probePosition = probe.position || entry.volume.gridPosition(indices[listIndex]), weight = Math.max(1, probe.samples || 0); position[0] += probePosition[0] * weight; position[1] += probePosition[1] * weight; position[2] += probePosition[2] * weight; for (var coefficient = 0; coefficient < 27; coefficient++) coefficients[coefficient] += (probe.sphericalHarmonics[coefficient] || 0) * weight; samples += weight; active = active || probe.active !== false; }
        position[0] /= samples; position[1] /= samples; position[2] /= samples; for (var output = 0; output < 27; output++) coefficients[output] /= samples;
        var first = indices[0]; entry.volume.probes[first] = { position: position, sphericalHarmonics: Float32Array.from(coefficients), samples: samples, active: active }; for (var remove = indices.length - 1; remove > 0; remove--) entry.volume.probes.splice(indices[remove], 1); entry.volume.version++; this.dirtyRegions.add(regionId); this.stats.merged++; this.stats.removed += indices.length - 1; return first;
    }
    update(position, options) {
        options = options || {}; this.frame++; var splitThreshold = Number(options.splitThreshold || Infinity), mergeThreshold = Number(options.mergeThreshold || -1);
        this.volumes.forEach(function(entry, id) { entry.lastUsed = this.frame; if (!entry.dynamic) return; var high = [], low = []; for (var index = 0; index < entry.volume.probes.length; index++) { var probe = entry.volume.probes[index], score = this.importance(position, probe, options); probe.importance = score; if (score > splitThreshold) high.push(index); else if (score < mergeThreshold) low.push(index); } if (high.length) this.split(id, high[0], options); if (low.length > 1) this.merge(id, low.slice(0, Math.min(8, low.length))); }, this);
        this.trim(0); this.stats.updates++; return this.report();
    }
    trim(required) { required = Math.max(0, Math.floor(required || 0)); while (this.totalProbes() + required > this.maximumProbes) { var candidate = null; this.volumes.forEach(function(entry) { for (var index = 0; index < entry.volume.probes.length; index++) { var probe = entry.volume.probes[index], score = probe.importance === undefined ? 0 : probe.importance; if (!candidate || score < candidate.score) candidate = { entry: entry, index: index, score: score }; } }); if (!candidate) break; candidate.entry.volume.probes.splice(candidate.index, 1); candidate.entry.volume.version++; this.dirtyRegions.add(candidate.entry.id); this.stats.removed++; } return this; }
    consumeDirty() { var dirty = Array.from(this.dirtyRegions); this.dirtyRegions.clear(); return dirty; }
    serialize() { return { format: "faoxom-dynamic-probe-ecosystem-1", maximumProbes: this.maximumProbes, minimumSpacing: this.minimumSpacing, regions: Array.from(this.volumes.values()).map(function(entry) { return { id: entry.id, priority: entry.priority, bounds: entry.bounds, dynamic: entry.dynamic, volume: entry.volume.serialize() }; }) }; }
    restore(asset) { if (!asset || asset.format !== "faoxom-dynamic-probe-ecosystem-1") throw new Error("Unsupported probe ecosystem asset"); this.maximumProbes = asset.maximumProbes; this.minimumSpacing = asset.minimumSpacing; this.volumes.clear(); for (var index = 0; index < asset.regions.length; index++) { var region = asset.regions[index]; this.addRegion(region.id, ProbeVolume.fromJSON(region.volume), region); } return this; }
    report() { return { regions: this.volumes.size, probes: this.totalProbes(), maximumProbes: this.maximumProbes, dirtyRegions: this.dirtyRegions.size, frame: this.frame, stats: Object.assign({}, this.stats) }; }
}

export { DynamicProbeEcosystem };
