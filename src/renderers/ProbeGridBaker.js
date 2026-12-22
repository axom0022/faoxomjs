class ProbeGridBaker {
    constructor(options) { options = options || {}; this.raysPerProbe = Math.max(6, Math.floor(options.raysPerProbe || 64)); this.maximumBounces = Math.max(1, Math.floor(options.maximumBounces || 1)); this.seed = Math.floor(options.seed || 1) >>> 0; this.batchSize = Math.max(1, Math.floor(options.batchSize || 8)); this.invalidated = new Set; }
    directions(count) {
        count = Math.max(1, Math.floor(count || this.raysPerProbe)); var result = new Float32Array(count * 3), golden = Math.PI * (3 - Math.sqrt(5));
        for (var index = 0; index < count; index++) { var y = 1 - 2 * (index + .5) / count, radius = Math.sqrt(Math.max(0, 1 - y * y)), angle = golden * (index + this.seed); result[index * 3] = Math.cos(angle) * radius; result[index * 3 + 1] = y; result[index * 3 + 2] = Math.sin(angle) * radius; }
        return result;
    }
    basis(direction) { var x = direction[0], y = direction[1], z = direction[2]; return [ .282095, -.488603 * y, .488603 * z, -.488603 * x, 1.092548 * x * y, -1.092548 * y * z, .315392 * (3 * z * z - 1), -1.092548 * x * z, .546274 * (x * x - y * y) ]; }
    invalidate(index) { if (index === undefined) this.invalidated.add("all"); else this.invalidated.add(Math.floor(index)); return this; }
    async bakeProbe(position, probeIndex, trace, directions, options) {
        var sum = [ 0, 0, 0 ], coefficients = new Float64Array(27), distance = 0, distanceSquared = 0, hits = 0;
        for (var ray = 0; ray < directions.length; ray += 3) {
            if (options.signal && options.signal.aborted) throw new Error("Probe bake aborted");
            var direction = [ directions[ray], directions[ray + 1], directions[ray + 2] ], traced = await trace(position, direction, { probe: probeIndex, ray: ray / 3, maximumBounces: this.maximumBounces });
            if (!traced) continue; var radiance = traced.radiance || traced.color || traced, sampleDistance = Number(traced.distance);
            var red = Number(radiance[0] === undefined ? radiance.r : radiance[0]) || 0, green = Number(radiance[1] === undefined ? radiance.g : radiance[1]) || 0, blue = Number(radiance[2] === undefined ? radiance.b : radiance[2]) || 0;
            sum[0] += red; sum[1] += green; sum[2] += blue; var basis = this.basis(direction); for (var coefficient = 0; coefficient < 9; coefficient++) { var weight = basis[coefficient] * 4 * Math.PI / (directions.length / 3); coefficients[coefficient * 3] += red * weight; coefficients[coefficient * 3 + 1] += green * weight; coefficients[coefficient * 3 + 2] += blue * weight; }
            if (Number.isFinite(sampleDistance) && sampleDistance >= 0) { distance += sampleDistance; distanceSquared += sampleDistance * sampleDistance; hits++; }
        }
        var rays = directions.length / 3; return { position: position, irradiance: [ sum[0] / rays, sum[1] / rays, sum[2] / rays ], sphericalHarmonics: Float32Array.from(coefficients), visibility: { meanDistance: hits ? distance / hits : Infinity, meanSquaredDistance: hits ? distanceSquared / hits : Infinity, hits: hits, rays: rays }, samples: rays };
    }
    async bake(probes, trace, options) {
        if (typeof trace !== "function") throw new Error("ProbeGridBaker requires a trace function"); options = options || {}; var directions = this.directions(options.raysPerProbe), output = [], start = Math.max(0, Math.floor(options.start || 0)), end = Math.min(probes.length, options.count === undefined ? probes.length : start + Math.max(0, Math.floor(options.count)));
        for (var probeIndex = start; probeIndex < end; probeIndex++) { output.push(await this.bakeProbe(probes[probeIndex], probeIndex, trace, directions, options)); if (options.onProgress) options.onProgress({ completed: probeIndex - start + 1, total: end - start, probe: probeIndex }); }
        this.invalidated.clear(); return { version: 2, raysPerProbe: directions.length / 3, maximumBounces: this.maximumBounces, probes: output };
    }
    async bakeIncremental(probes, trace, options) { options = options || {}; var results = [], batchSize = Math.max(1, Math.floor(options.batchSize || this.batchSize)); for (var start = 0; start < probes.length; start += batchSize) { var batch = await this.bake(probes, trace, Object.assign({}, options, { start: start, count: batchSize })); results.push.apply(results, batch.probes); if (options.yield) await options.yield({ completed: results.length, total: probes.length }); } return { version: 2, raysPerProbe: options.raysPerProbe || this.raysPerProbe, maximumBounces: this.maximumBounces, probes: results }; }
}

export { ProbeGridBaker };
