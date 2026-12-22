class GutterFillGenerator {
    constructor(options) { options = options || {}; this.radius = Math.max(1, Math.floor(options.radius || 4)); this.diagonal = options.diagonal !== false; }
    generate(source, width, height, options) {
        options = options || {}; width = Math.floor(width); height = Math.floor(height);
        if (!(width > 0 && height > 0)) throw new Error("GutterFillGenerator requires positive dimensions");
        var channels = Math.max(1, Math.floor(options.channels || source.length / (width * height)));
        if (source.length !== width * height * channels) throw new Error("GutterFillGenerator source length does not match dimensions");
        var DataType = source.constructor, data = new DataType(source), mask = options.mask ? new Uint8Array(options.mask) : new Uint8Array(width * height);
        if (!options.mask) for (var pixel = 0; pixel < width * height; pixel++) mask[pixel] = channels < 4 || data[pixel * channels + 3] !== 0 ? 1 : 0;
        var radius = Math.max(1, Math.floor(options.radius || this.radius)), diagonal = options.diagonal === undefined ? this.diagonal : options.diagonal !== false;
        var directions = diagonal ? [ -1, 0, 1, 0, 0, -1, 0, 1, -1, -1, 1, -1, -1, 1, 1, 1 ] : [ -1, 0, 1, 0, 0, -1, 0, 1 ];
        for (var pass = 0; pass < radius; pass++) {
            var nextMask = new Uint8Array(mask), changed = 0;
            for (var y = 0; y < height; y++) for (var x = 0; x < width; x++) {
                var index = y * width + x; if (mask[index]) continue;
                var totals = new Float64Array(channels), count = 0;
                for (var direction = 0; direction < directions.length; direction += 2) {
                    var nx = x + directions[direction], ny = y + directions[direction + 1];
                    if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
                    var neighbor = ny * width + nx; if (!mask[neighbor]) continue;
                    for (var channel = 0; channel < channels; channel++) totals[channel] += data[neighbor * channels + channel];
                    count++;
                }
                if (!count) continue;
                for (var outputChannel = 0; outputChannel < channels; outputChannel++) data[index * channels + outputChannel] = totals[outputChannel] / count;
                nextMask[index] = 1; changed++;
            }
            mask = nextMask; if (!changed) break;
        }
        return { data: data, mask: mask, width: width, height: height, channels: channels };
    }
}

export { GutterFillGenerator };
