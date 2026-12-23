class ProbeVolume {
    constructor(options) {
        options = options || {};
        this.origin = (options.origin || [ 0, 0, 0 ]).slice();
        this.spacing = (options.spacing || [ 1, 1, 1 ]).slice();
        this.dimensions = (options.dimensions || [ 1, 1, 1 ]).slice();
        this.probes = options.probes || [];
        this.version = Number(options.version) || 0;
    }
    setBakedData(data) {
        data = data || {};
        this.probes = data.probes || [];
        if (data.origin) this.origin = data.origin.slice();
        if (data.spacing) this.spacing = data.spacing.slice();
        if (data.dimensions) this.dimensions = data.dimensions.slice();
        this.version++;
        return this;
    }
    index(x, y, z) { return (z * this.dimensions[1] + y) * this.dimensions[0] + x; }
    gridPosition(index) {
        var width = this.dimensions[0], height = this.dimensions[1], x = index % width, y = Math.floor(index / width) % height, z = Math.floor(index / (width * height));
        return [ this.origin[0] + x * this.spacing[0], this.origin[1] + y * this.spacing[1], this.origin[2] + z * this.spacing[2] ];
    }
    classify(options) {
        options = options || {};
        var classifier = options.classifier, minimumHits = Math.max(0, Number(options.minimumHits) || 0), minimumMeanDistance = Math.max(0, Number(options.minimumMeanDistance) || 0);
        for (var index = 0; index < this.probes.length; index++) {
            var probe = this.probes[index], visibility = probe.visibility || {}, active = classifier ? classifier(probe, index, this) !== false : (visibility.hits === undefined || visibility.hits >= minimumHits) && (visibility.meanDistance === undefined || visibility.meanDistance >= minimumMeanDistance);
            probe.active = active;
        }
        this.version++;
        return this;
    }
    relocate(resolver, options) {
        if (typeof resolver !== "function") throw new Error("ProbeVolume relocation requires a resolver");
        options = options || {};
        var maximumOffset = Number.isFinite(options.maximumOffset) ? Math.max(0, options.maximumOffset) : Infinity;
        for (var index = 0; index < this.probes.length; index++) {
            var probe = this.probes[index], base = this.gridPosition(index), resolved = resolver(base.slice(), probe, index, this);
            if (!resolved) continue;
            var position = Array.isArray(resolved) || ArrayBuffer.isView(resolved) ? resolved : resolved.position;
            if (!position || position.length < 3) continue;
            var dx = Number(position[0]) - base[0], dy = Number(position[1]) - base[1], dz = Number(position[2]) - base[2], distance = Math.hypot(dx, dy, dz), scale = distance > maximumOffset && distance > 0 ? maximumOffset / distance : 1;
            probe.position = [ base[0] + dx * scale, base[1] + dy * scale, base[2] + dz * scale ];
        }
        this.version++;
        return this;
    }
    pack() {
        var stride = 36, count = this.dimensions[0] * this.dimensions[1] * this.dimensions[2], data = new Float32Array(Math.max(1, count) * stride);
        for (var index = 0; index < count; index++) {
            var probe = this.probes[index] || {}, offset = index * stride, coefficients = probe.sphericalHarmonics || [], position = probe.position || this.gridPosition(index);
            for (var coefficient = 0; coefficient < 27; coefficient++) data[offset + coefficient] = coefficients[coefficient] || 0;
            data[offset + 27] = probe.visibility && Number.isFinite(probe.visibility.meanDistance) ? probe.visibility.meanDistance : 0;
            data[offset + 28] = probe.visibility && Number.isFinite(probe.visibility.meanSquaredDistance) ? probe.visibility.meanSquaredDistance : 0;
            data[offset + 29] = probe.visibility ? probe.visibility.hits || 0 : 0;
            data[offset + 30] = probe.samples || 0;
            data[offset + 31] = probe.active === false ? 0 : 1;
            var base = this.gridPosition(index); data[offset + 32] = position[0] - base[0]; data[offset + 33] = position[1] - base[1]; data[offset + 34] = position[2] - base[2]; data[offset + 35] = 0;
        }
        return { data: data, stride: stride, dimensions: this.dimensions.slice(), origin: this.origin.slice(), spacing: this.spacing.slice(), version: this.version };
    }
    sample(position, normal, target) {
        target = target || [ 0, 0, 0 ]; target[0] = 0; target[1] = 0; target[2] = 0;
        var gx = (position[0] - this.origin[0]) / this.spacing[0], gy = (position[1] - this.origin[1]) / this.spacing[1], gz = (position[2] - this.origin[2]) / this.spacing[2], baseX = Math.floor(gx), baseY = Math.floor(gy), baseZ = Math.floor(gz), fractionX = gx - baseX, fractionY = gy - baseY, fractionZ = gz - baseZ, basis = [ .282095, -.488603 * normal[1], .488603 * normal[2], -.488603 * normal[0], 1.092548 * normal[0] * normal[1], -1.092548 * normal[1] * normal[2], .315392 * (3 * normal[2] * normal[2] - 1), -1.092548 * normal[0] * normal[2], .546274 * (normal[0] * normal[0] - normal[1] * normal[1]) ], totalWeight = 0;
        for (var corner = 0; corner < 8; corner++) {
            var offsetX = corner & 1, offsetY = corner >> 1 & 1, offsetZ = corner >> 2 & 1, x = Math.max(0, Math.min(this.dimensions[0] - 1, baseX + offsetX)), y = Math.max(0, Math.min(this.dimensions[1] - 1, baseY + offsetY)), z = Math.max(0, Math.min(this.dimensions[2] - 1, baseZ + offsetZ)), probeIndex = this.index(x, y, z), probe = this.probes[probeIndex];
            if (!probe || probe.active === false) continue;
            var weight = (offsetX ? fractionX : 1 - fractionX) * (offsetY ? fractionY : 1 - fractionY) * (offsetZ ? fractionZ : 1 - fractionZ), probePosition = probe.position || this.gridPosition(probeIndex), distance = Math.hypot(position[0] - probePosition[0], position[1] - probePosition[1], position[2] - probePosition[2]), visibility = probe.visibility || {}, mean = visibility.meanDistance, second = visibility.meanSquaredDistance;
            if (Number.isFinite(mean) && Number.isFinite(second) && distance > mean) { var variance = Math.max(0, second - mean * mean); weight *= variance / Math.max(variance + (distance - mean) * (distance - mean), 1e-6); }
            var coefficients = probe.sphericalHarmonics || [], red = 0, green = 0, blue = 0;
            for (var coefficient = 0; coefficient < 9; coefficient++) { red += (coefficients[coefficient * 3] || 0) * basis[coefficient]; green += (coefficients[coefficient * 3 + 1] || 0) * basis[coefficient]; blue += (coefficients[coefficient * 3 + 2] || 0) * basis[coefficient]; }
            target[0] += red * weight; target[1] += green * weight; target[2] += blue * weight; totalWeight += weight;
        }
        if (totalWeight > 1e-6) { target[0] /= totalWeight; target[1] /= totalWeight; target[2] /= totalWeight; }
        return target;
    }
    serialize() {
        return { format: "faoxom-probe-volume-1", origin: this.origin.slice(), spacing: this.spacing.slice(), dimensions: this.dimensions.slice(), probes: this.probes.map(function(probe) { return { position: probe.position ? Array.from(probe.position) : undefined, sphericalHarmonics: Array.from(probe.sphericalHarmonics || []), visibility: probe.visibility ? Object.assign({}, probe.visibility) : undefined, samples: probe.samples || 0, active: probe.active !== false }; }) };
    }
    restore(data) {
        if (!data || data.format !== "faoxom-probe-volume-1") throw new Error("Unsupported ProbeVolume asset");
        this.origin = data.origin.slice(); this.spacing = data.spacing.slice(); this.dimensions = data.dimensions.slice(); this.probes = data.probes.map(function(probe) { return { position: probe.position ? probe.position.slice() : undefined, sphericalHarmonics: Float32Array.from(probe.sphericalHarmonics || []), visibility: probe.visibility ? Object.assign({}, probe.visibility) : undefined, samples: probe.samples || 0, active: probe.active !== false }; }); this.version++;
        return this;
    }
    static fromJSON(data) { return new ProbeVolume().restore(data); }
    static wgsl() { return "struct ProbeVolumeParams { origin: vec4<f32>, spacing: vec4<f32>, dimensions: vec4<u32> }; @group(3) @binding(0) var<storage, read> probeVolumeData: array<f32>; @group(3) @binding(1) var<uniform> probeVolumeParams: ProbeVolumeParams;"; }
}

export { ProbeVolume };
