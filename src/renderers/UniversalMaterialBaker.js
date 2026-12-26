import { NeuralMaterialCodec } from "./NeuralMaterialCodec.js";

class UniversalMaterialBaker {
    constructor(options) { options = options || {}; this.width = Math.max(1, Math.floor(options.width || 256)); this.height = Math.max(1, Math.floor(options.height || 256)); this.channels = [ "baseColor", "normal", "roughness", "metalness", "emissive", "opacity" ]; this.codec = options.codec || new NeuralMaterialCodec({ features: 12, latent: options.latent || 6 }); this.cache = new Map; this.stats = { bakes: 0, pixels: 0, cacheHits: 0, lods: 0, neuralMaterials: 0 }; }
    key(material, options) { var values = [ material.uuid || material.id || material.name || "material", options.width, options.height, options.samples || 1, options.lodLevels || 1 ]; return values.join(":"); }
    value(source, uv, context, fallback) { if (typeof source === "function") return source(uv, context); if (source && typeof source.sample === "function") return source.sample(uv, context); return source === undefined || source === null ? fallback : source; }
    color(value, fallback) { value = value === undefined ? fallback : value; if (Array.isArray(value) || ArrayBuffer.isView(value)) return [ Number(value[0]) || 0, Number(value[1]) || 0, Number(value[2]) || 0, value[3] === undefined ? 1 : Number(value[3]) ]; if (value && value.r !== undefined) return [ value.r, value.g, value.b, value.a === undefined ? 1 : value.a ]; if (typeof value === "number") return [ value, value, value, 1 ]; return fallback.slice(); }
    sample(material, uv, context) { var base = this.color(this.value(material.baseColor || material.color || material.diffuseMap, uv, context, [ 1, 1, 1, 1 ]), [ 1, 1, 1, 1 ]), normal = this.color(this.value(material.normal || material.normalMap, uv, context, [ .5, .5, 1, 1 ]), [ .5, .5, 1, 1 ]), emissive = this.color(this.value(material.emissive || material.emissiveMap, uv, context, [ 0, 0, 0, 1 ]), [ 0, 0, 0, 1 ]); return { baseColor: base, normal: normal, roughness: Number(this.value(material.roughnessMap || material.roughness, uv, context, .5)), metalness: Number(this.value(material.metalnessMap || material.metalness, uv, context, 0)), emissive: emissive, opacity: Number(this.value(material.alphaMap || material.opacity, uv, context, 1)) }; }
    downsample(source, width, height, channels) { var targetWidth = Math.max(1, width >> 1), targetHeight = Math.max(1, height >> 1), target = new Float32Array(targetWidth * targetHeight * channels); for (var y = 0; y < targetHeight; y++) for (var x = 0; x < targetWidth; x++) for (var channel = 0; channel < channels; channel++) { var sum = 0, count = 0; for (var oy = 0; oy < 2; oy++) for (var ox = 0; ox < 2; ox++) { var sx = Math.min(width - 1, x * 2 + ox), sy = Math.min(height - 1, y * 2 + oy); sum += source[(sy * width + sx) * channels + channel]; count++; } target[(y * targetWidth + x) * channels + channel] = sum / count; } return { data: target, width: targetWidth, height: targetHeight, channels: channels }; }
    async bake(material, options) {
        options = options || {};
        var width = Math.max(1, Math.floor(options.width || this.width)), height = Math.max(1, Math.floor(options.height || this.height)), key = this.key(material, { width: width, height: height, samples: options.samples, lodLevels: options.lodLevels });
        if (this.cache.has(key)) { this.stats.cacheHits++; return this.cache.get(key); }
        var textures = { baseColor: new Float32Array(width * height * 4), normal: new Float32Array(width * height * 4), roughness: new Float32Array(width * height), metalness: new Float32Array(width * height), emissive: new Float32Array(width * height * 4), opacity: new Float32Array(width * height) }, neuralEnabled = options.neural !== false, features = neuralEnabled ? new Array(width * height) : null, samples = Math.max(1, Math.floor(options.samples || 1)), accumulated = new Float64Array(16), uv = [ 0, 0 ], context = { x: 0, y: 0, width: width, height: height, sample: 0 }, inverseSamples = 1 / samples;
        context.width = width; context.height = height;
        for (var y = 0; y < height; y++) for (var x = 0; x < width; x++) {
            accumulated.fill(0); context.x = x; context.y = y;
            for (var sampleIndex = 0; sampleIndex < samples; sampleIndex++) {
                context.sample = sampleIndex; uv[0] = (x + (sampleIndex + .5) / samples) / width; uv[1] = (y + (sampleIndex + .5) / samples) / height;
                var value = await this.sample(material, uv, context);
                for (var channel = 0; channel < 4; channel++) { accumulated[channel] += value.baseColor[channel] * inverseSamples; accumulated[4 + channel] += value.normal[channel] * inverseSamples; accumulated[10 + channel] += value.emissive[channel] * inverseSamples; }
                accumulated[8] += value.roughness * inverseSamples; accumulated[9] += value.metalness * inverseSamples; accumulated[14] += value.opacity * inverseSamples;
            }
            var pixel = y * width + x, offset = pixel * 4;
            for (var outputChannel = 0; outputChannel < 4; outputChannel++) { textures.baseColor[offset + outputChannel] = accumulated[outputChannel]; textures.normal[offset + outputChannel] = accumulated[4 + outputChannel]; textures.emissive[offset + outputChannel] = accumulated[10 + outputChannel]; }
            textures.roughness[pixel] = accumulated[8]; textures.metalness[pixel] = accumulated[9]; textures.opacity[pixel] = accumulated[14];
            if (features) features[pixel] = [ accumulated[0], accumulated[1], accumulated[2], accumulated[4], accumulated[5], accumulated[6], accumulated[8], accumulated[9], accumulated[10], accumulated[11], accumulated[12], accumulated[14] ];
        }
        var lods = [], lodLevels = Math.max(1, Math.floor(options.lodLevels || 1)), current = { data: textures.baseColor, width: width, height: height, channels: 4 };
        for (var level = 1; level < lodLevels; level++) { current = this.downsample(current.data, current.width, current.height, current.channels); lods.push(current); this.stats.lods++; }
        var neural = null;
        if (neuralEnabled) { this.codec.train(features, { iterations: options.trainingIterations || 32 }); var encoded = features.map(this.codec.encode.bind(this.codec)), packet = this.codec.quantize(encoded); neural = { packet: packet, decoder: this.codec.packDecoder(), shader: this.codec.shader(), report: this.codec.report() }; this.stats.neuralMaterials++; }
        var result = { format: "faoxom-material-bake-1", width: width, height: height, textures: textures, lods: lods, neural: neural, metadata: { source: material.uuid || material.id || material.name || null, colorSpace: options.colorSpace || "linear", samples: samples } };
        this.cache.set(key, result); this.stats.bakes++; this.stats.pixels += width * height; return result;
    }
    atlas(bakes, options) { options = options || {}; var padding = Math.max(0, Math.floor(options.padding || 2)), width = Math.max(1, Math.floor(options.width || 2048)), placements = [], x = padding, y = padding, rowHeight = 0; for (var index = 0; index < bakes.length; index++) { var bake = bakes[index]; if (x + bake.width + padding > width) { x = padding; y += rowHeight + padding; rowHeight = 0; } placements.push({ index: index, x: x, y: y, width: bake.width, height: bake.height, uv: [ x / width, y, (x + bake.width) / width, y + bake.height ] }); x += bake.width + padding; rowHeight = Math.max(rowHeight, bake.height); } var height = y + rowHeight + padding; for (var placementIndex = 0; placementIndex < placements.length; placementIndex++) { placements[placementIndex].uv[1] /= height; placements[placementIndex].uv[3] /= height; } return { format: "faoxom-material-atlas-1", width: width, height: height, placements: placements, bakes: bakes }; }
    report() { return { cacheEntries: this.cache.size, codec: this.codec.report(), stats: Object.assign({}, this.stats) }; }
}

export { UniversalMaterialBaker };
