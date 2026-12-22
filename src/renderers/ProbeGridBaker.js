class ProbeGridBaker {
    constructor(options) { options = options || {}; this.raysPerProbe = Math.max(6, Math.floor(options.raysPerProbe || 64)); this.maximumBounces = Math.max(1, Math.floor(options.maximumBounces || 1)); this.seed = Math.floor(options.seed || 1) >>> 0; }
    directions(count) {
        count = Math.max(1, Math.floor(count || this.raysPerProbe)); var result = new Float32Array(count * 3), golden = Math.PI * (3 - Math.sqrt(5));
        for (var index = 0; index < count; index++) { var y = 1 - 2 * (index + .5) / count, radius = Math.sqrt(Math.max(0, 1 - y * y)), angle = golden * (index + this.seed); result[index * 3] = Math.cos(angle) * radius; result[index * 3 + 1] = y; result[index * 3 + 2] = Math.sin(angle) * radius; }
        return result;
    }
    async bake(probes, trace, options) {
        if (typeof trace !== "function") throw new Error("ProbeGridBaker requires a trace function"); options = options || {}; var directions = this.directions(options.raysPerProbe), output = [];
        for (var probeIndex = 0; probeIndex < probes.length; probeIndex++) { var sum = [ 0, 0, 0 ], position = probes[probeIndex]; for (var ray = 0; ray < directions.length; ray += 3) { var sample = await trace(position, [ directions[ray], directions[ray + 1], directions[ray + 2] ], { probe: probeIndex, ray: ray / 3, maximumBounces: this.maximumBounces }); if (!sample) continue; sum[0] += Number(sample[0] === undefined ? sample.r : sample[0]) || 0; sum[1] += Number(sample[1] === undefined ? sample.g : sample[1]) || 0; sum[2] += Number(sample[2] === undefined ? sample.b : sample[2]) || 0; } var rays = directions.length / 3; output.push({ position: position, irradiance: [ sum[0] / rays, sum[1] / rays, sum[2] / rays ], samples: rays }); }
        return { version: 1, raysPerProbe: directions.length / 3, maximumBounces: this.maximumBounces, probes: output };
    }
}

export { ProbeGridBaker };
