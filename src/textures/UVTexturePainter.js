import { DataTexture } from "./DataTexture.js";

function channel(value) { value = Number(value) || 0; return Math.max(0, Math.min(255, value <= 1 ? Math.round(value * 255) : Math.round(value))); }
function rgba(color) { return [ channel(color && (color.r !== undefined ? color.r : color[0])), channel(color && (color.g !== undefined ? color.g : color[1])), channel(color && (color.b !== undefined ? color.b : color[2])), channel(color && (color.a !== undefined ? color.a : color[3] === undefined ? 1 : color[3])) ]; }
function coordinate(value, size, wrap) { value = Number(value) || 0; if (wrap) value = value - Math.floor(value); else value = Math.max(0, Math.min(1, value)); return value * (size - 1); }

class UVTexturePainter {
    constructor(width = 512, height = 512, options = {}) {
        this.width = Math.max(1, width | 0); this.height = Math.max(1, height | 0);
        this.data = new Uint8ClampedArray(this.width * this.height * 4);
        this.mask = new Uint8Array(this.width * this.height);
        this.wrap = options.wrap === true; this.flipY = options.flipY !== false;
        this.background = rgba(options.background || [ 0, 0, 0, 0 ]);
        this.clear(this.background, false);
        this.stats = { dabs: 0, strokes: 0, triangles: 0, pixelsPainted: 0, inpaintIterations: 0, pixelsInpainted: 0 };
    }
    index(x, y) { return y * this.width + x; }
    clear(color = this.background, covered = false) { const value = rgba(color); for (let i = 0; i < this.width * this.height; i++) { const offset = i * 4; this.data[offset] = value[0]; this.data[offset + 1] = value[1]; this.data[offset + 2] = value[2]; this.data[offset + 3] = value[3]; this.mask[i] = covered ? 255 : 0; } return this; }
    setImage(data, mask) { if (!data || data.length !== this.data.length) throw new Error("UVTexturePainter image size does not match"); this.data.set(data); if (mask) { if (mask.length !== this.mask.length) throw new Error("UVTexturePainter mask size does not match"); this.mask.set(mask); } else for (let i = 0; i < this.mask.length; i++) this.mask[i] = this.data[i * 4 + 3] ? 255 : 0; return this; }
    blendPixel(x, y, color, alpha = 1) {
        if (this.wrap) { x = (x % this.width + this.width) % this.width; y = (y % this.height + this.height) % this.height; } else if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
        const index = this.index(x, y), offset = index * 4, sourceAlpha = Math.max(0, Math.min(1, alpha * color[3] / 255));
        if (sourceAlpha <= 0) return false;
        for (let channelIndex = 0; channelIndex < 3; channelIndex++) this.data[offset + channelIndex] = Math.round(this.data[offset + channelIndex] * (1 - sourceAlpha) + color[channelIndex] * sourceAlpha);
        this.data[offset + 3] = Math.round(255 - (255 - this.data[offset + 3]) * (1 - sourceAlpha));
        const wasEmpty = this.mask[index] === 0; this.mask[index] = Math.max(this.mask[index], Math.round(sourceAlpha * 255)); if (wasEmpty) this.stats.pixelsPainted++;
        return true;
    }
    paintPoint(u, v, color, options = {}) {
        const cx = coordinate(u, this.width, this.wrap), cy = coordinate(this.flipY ? 1 - v : v, this.height, this.wrap), radius = Math.max(.5, Number(options.radius) || 1), hardness = Math.max(0, Math.min(1, options.hardness === undefined ? .75 : Number(options.hardness))), value = rgba(color);
        const minimumX = Math.floor(cx - radius), maximumX = Math.ceil(cx + radius), minimumY = Math.floor(cy - radius), maximumY = Math.ceil(cy + radius);
        for (let y = minimumY; y <= maximumY; y++) for (let x = minimumX; x <= maximumX; x++) { const dx = x - cx, dy = y - cy, distance = Math.sqrt(dx * dx + dy * dy) / radius; if (distance > 1) continue; const falloff = distance <= hardness ? 1 : 1 - (distance - hardness) / Math.max(1e-6, 1 - hardness); this.blendPixel(x, y, value, falloff * (options.opacity === undefined ? 1 : options.opacity)); }
        this.stats.dabs++; return this;
    }
    paintStroke(points, color, options = {}) {
        if (!points || !points.length) return this;
        const spacingPixels = Math.max(.25, Number(options.spacing) || Math.max(.5, (Number(options.radius) || 1) * .5));
        this.paintPoint(points[0].u === undefined ? points[0][0] : points[0].u, points[0].v === undefined ? points[0][1] : points[0].v, color, options);
        for (let pointIndex = 1; pointIndex < points.length; pointIndex++) { const a = points[pointIndex - 1], b = points[pointIndex], au = a.u === undefined ? a[0] : a.u, av = a.v === undefined ? a[1] : a.v, bu = b.u === undefined ? b[0] : b.u, bv = b.v === undefined ? b[1] : b.v, dx = (bu - au) * this.width, dy = (bv - av) * this.height, steps = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy) / spacingPixels)); for (let step = 1; step <= steps; step++) { const t = step / steps; this.paintPoint(au + (bu - au) * t, av + (bv - av) * t, color, options); } }
        this.stats.strokes++; return this;
    }
    rasterizeTriangle(uv0, uv1, uv2, color0, color1 = color0, color2 = color0) {
        const point = uv => [ coordinate(uv.x === undefined ? uv[0] : uv.x, this.width, this.wrap), coordinate(this.flipY ? 1 - (uv.y === undefined ? uv[1] : uv.y) : uv.y === undefined ? uv[1] : uv.y, this.height, this.wrap) ];
        const a = point(uv0), b = point(uv1), c = point(uv2), ca = rgba(color0), cb = rgba(color1), cc = rgba(color2), denominator = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
        if (Math.abs(denominator) < 1e-8) return this;
        const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), maxX = Math.min(this.width - 1, Math.ceil(Math.max(a[0], b[0], c[0]))), minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), maxY = Math.min(this.height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
        for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) { const px = x + .5, py = y + .5, w0 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / denominator, w1 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / denominator, w2 = 1 - w0 - w1; if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue; const color = [ ca[0] * w0 + cb[0] * w1 + cc[0] * w2, ca[1] * w0 + cb[1] * w1 + cc[1] * w2, ca[2] * w0 + cb[2] * w1 + cc[2] * w2, ca[3] * w0 + cb[3] * w1 + cc[3] * w2 ]; this.blendPixel(x, y, color, 1); }
        this.stats.triangles++; return this;
    }
    rasterizeGeometry(geometry, options = {}) {
        const uv = geometry && geometry.attributes && geometry.attributes.uv, color = geometry && geometry.attributes && geometry.attributes.color, index = geometry && geometry.index;
        if (!uv) throw new Error("UVTexturePainter.rasterizeGeometry requires a uv attribute");
        const count = index ? index.length : uv.array.length / uv.itemSize, fallback = options.color || [ 1, 1, 1, 1 ];
        const readUV = id => [ uv.array[id * uv.itemSize], uv.array[id * uv.itemSize + 1] ], readColor = id => color ? [ color.array[id * color.itemSize], color.array[id * color.itemSize + 1], color.array[id * color.itemSize + 2], color.itemSize > 3 ? color.array[id * color.itemSize + 3] : 1 ] : fallback;
        for (let offset = 0; offset + 2 < count; offset += 3) { const ids = [ index ? index[offset] : offset, index ? index[offset + 1] : offset + 1, index ? index[offset + 2] : offset + 2 ]; this.rasterizeTriangle(readUV(ids[0]), readUV(ids[1]), readUV(ids[2]), readColor(ids[0]), readColor(ids[1]), readColor(ids[2])); }
        return this;
    }
    inpaint(iterations = 8, options = {}) {
        iterations = Math.max(0, iterations | 0); const diagonal = options.diagonal !== false, offsets = diagonal ? [ -1, 0, 1 ] : [ -1, 0, 1 ];
        for (let iteration = 0; iteration < iterations; iteration++) {
            const nextData = new Uint8ClampedArray(this.data), nextMask = new Uint8Array(this.mask); let changed = 0;
            for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) { const index = this.index(x, y); if (this.mask[index] > 0) continue; const sums = [ 0, 0, 0, 0 ]; let samples = 0;
                for (const oy of offsets) for (const ox of offsets) { if (ox === 0 && oy === 0 || !diagonal && ox !== 0 && oy !== 0) continue; let nx = x + ox, ny = y + oy; if (this.wrap) { nx = (nx + this.width) % this.width; ny = (ny + this.height) % this.height; } else if (nx < 0 || ny < 0 || nx >= this.width || ny >= this.height) continue; const neighbor = this.index(nx, ny); if (!this.mask[neighbor]) continue; const source = neighbor * 4; for (let channelIndex = 0; channelIndex < 4; channelIndex++) sums[channelIndex] += this.data[source + channelIndex]; samples++; }
                if (samples) { const target = index * 4; for (let channelIndex = 0; channelIndex < 4; channelIndex++) nextData[target + channelIndex] = Math.round(sums[channelIndex] / samples); nextMask[index] = 255; changed++; }
            }
            this.data = nextData; this.mask = nextMask; this.stats.inpaintIterations++; this.stats.pixelsInpainted += changed; if (!changed) break;
        }
        return this;
    }
    dilate(iterations = 4, options) { return this.inpaint(iterations, options); }
    sample(u, v, target = []) { const x = Math.round(coordinate(u, this.width, this.wrap)), y = Math.round(coordinate(this.flipY ? 1 - v : v, this.height, this.wrap)), offset = this.index(x, y) * 4; target[0] = this.data[offset]; target[1] = this.data[offset + 1]; target[2] = this.data[offset + 2]; target[3] = this.data[offset + 3]; return target; }
    toTexture(options = {}) { return new DataTexture(this.data, this.width, this.height, Object.assign({ format: "rgba", type: "unsignedByte", colorSpace: options.colorSpace || "srgb", flipY: false, minFilter: options.minFilter || "linear", magFilter: options.magFilter || "linear", generateMipmaps: options.generateMipmaps !== false }, options)); }
    snapshot() { return { width: this.width, height: this.height, data: new Uint8ClampedArray(this.data), mask: new Uint8Array(this.mask), stats: Object.assign({}, this.stats) }; }
    report() { let covered = 0; for (const value of this.mask) if (value) covered++; return { width: this.width, height: this.height, coveredPixels: covered, coverage: covered / this.mask.length, stats: Object.assign({}, this.stats), limitations: "Neighbor diffusion and UV-space dilation baseline, not semantic or generative in-painting. UV seams and island barriers require authored masks or padding policy." }; }
}

export { UVTexturePainter };
