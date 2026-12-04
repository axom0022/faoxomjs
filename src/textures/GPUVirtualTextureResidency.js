import { VirtualTexture } from "./VirtualTexture.js";
import { VTStreamer } from "./VTStreamer.js";

const gpuVirtualTextureFeedbackWGSL = `
struct Requests { count: u32, ids: array<u32> };
struct Feedback { words: array<atomic<u32>> };
@group(0) @binding(0) var<storage, read> requests: Requests;
@group(0) @binding(1) var<storage, read_write> feedback: Feedback;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) invocation: vec3<u32>) {
    if (invocation.x >= requests.count) { return; }
    let pageId = requests.ids[invocation.x];
    atomicOr(&feedback.words[pageId >> 5u], 1u << (pageId & 31u));
}`;

class VirtualTexturePageCodec {
    constructor(options = {}) { this.maxOutputBytes = Math.max(1024, options.maxOutputBytes || 64 * 1024 * 1024); }
    bytes(value) { return value instanceof Uint8Array ? value : new Uint8Array(value.buffer || value, value.byteOffset || 0, value.byteLength === undefined ? value.length : value.byteLength); }
    encode(value) {
        const source = this.bytes(value), packets = [];
        let offset = 0;
        while (offset < source.length) {
            let run = 1; while (offset + run < source.length && source[offset + run] === source[offset] && run < 128) run++;
            if (run >= 3) { packets.push(Uint8Array.of(0x80 | (run - 1), source[offset])); offset += run; continue; }
            const start = offset; offset += run;
            while (offset < source.length && offset - start < 128) {
                run = 1; while (offset + run < source.length && source[offset + run] === source[offset] && run < 128) run++;
                if (run >= 3) break; offset += Math.min(run, 128 - (offset - start));
            }
            const length = offset - start, packet = new Uint8Array(1 + length); packet[0] = length - 1; packet.set(source.subarray(start, offset), 1); packets.push(packet);
        }
        let compressedLength = 0; for (const packet of packets) compressedLength += packet.length;
        const compressed = compressedLength < source.length, output = new Uint8Array(9 + (compressed ? compressedLength : source.length));
        output.set([70, 88, 84, 67], 0); output[4] = compressed ? 1 : 0; new DataView(output.buffer).setUint32(5, source.length, true);
        if (compressed) { let cursor = 9; for (const packet of packets) { output.set(packet, cursor); cursor += packet.length; } } else output.set(source, 9);
        return output;
    }
    decode(value) {
        const source = this.bytes(value);
        if (source.length < 9 || source[0] !== 70 || source[1] !== 88 || source[2] !== 84 || source[3] !== 67) throw new Error("Invalid virtual-texture page payload");
        const length = new DataView(source.buffer, source.byteOffset, source.byteLength).getUint32(5, true);
        if (length > this.maxOutputBytes) throw new Error("Virtual-texture page exceeds decode limit");
        if (source[4] === 0) { if (source.length - 9 < length) throw new Error("Truncated virtual-texture page"); return source.slice(9, 9 + length); }
        if (source[4] !== 1) throw new Error("Unsupported virtual-texture page codec");
        const output = new Uint8Array(length); let input = 9, cursor = 0;
        while (input < source.length && cursor < length) {
            const control = source[input++], count = (control & 0x7f) + 1;
            if (cursor + count > length) throw new Error("Invalid virtual-texture page run");
            if (control & 0x80) { if (input >= source.length) throw new Error("Truncated virtual-texture page run"); output.fill(source[input++], cursor, cursor + count); }
            else { if (input + count > source.length) throw new Error("Truncated virtual-texture page literal"); output.set(source.subarray(input, input + count), cursor); input += count; }
            cursor += count;
        }
        if (cursor !== length) throw new Error("Truncated virtual-texture page output");
        return output;
    }
}

class GPUVirtualTextureResidency {
    constructor(deviceOrRenderer, options = {}) {
        this.renderer = deviceOrRenderer && deviceOrRenderer.device ? deviceOrRenderer : { device: deviceOrRenderer };
        this.device = this.renderer.device;
        if (!this.device) throw new Error("GPUVirtualTextureResidency requires a WebGPU device or renderer");
        this.codec = options.codec || new VirtualTexturePageCodec(options);
        this.virtualTexture = options.virtualTexture || new VirtualTexture(this.renderer, options);
        this.ownsVirtualTexture = !options.virtualTexture;
        this.provider = options.provider || null;
        this.cacheBudgetBytes = Math.max(0, options.cacheBudgetBytes === undefined ? 64 * 1024 * 1024 : options.cacheBudgetBytes);
        this.cache = new Map(); this.cacheBytes = 0; this.clock = 0;
        this.feedbackWords = Math.ceil(this.virtualTexture.totalPages / 32);
        const B = typeof GPUBufferUsage !== "undefined" ? GPUBufferUsage : {};
        this.feedbackBuffer = this.device.createBuffer({ size: Math.max(4, this.feedbackWords * 4), usage: (B.STORAGE || 128) | (B.COPY_SRC || 4) | (B.COPY_DST || 8) });
        this.feedbackReadback = this.device.createBuffer({ size: Math.max(4, this.feedbackWords * 4), usage: (B.MAP_READ || 1) | (B.COPY_DST || 8) });
        this.requestBuffer = null; this.requestCapacity = 0; this.feedbackPipeline = null; this.feedbackBindGroup = null; this.disposed = false;
        this.streamer = new VTStreamer(this.virtualTexture, { budget: options.residentPages || this.virtualTexture.tileCount, maxInflight: options.maxInflight || 4, pinLowMips: options.pinLowMips === undefined ? 1 : options.pinLowMips, provider: request => this.loadPage(request) });
        this.stats = { frames: 0, feedbackReads: 0, feedbackRequests: 0, cacheHits: 0, cacheMisses: 0, cachedPages: 0, compressedBytes: 0, rawBytes: 0, evictedCachePages: 0 };
        this.device.queue.writeBuffer(this.feedbackBuffer, 0, new Uint32Array(this.feedbackWords));
    }
    assertAlive() { if (this.disposed) throw new Error("GPUVirtualTextureResidency has been disposed"); }
    key(page) { return this.virtualTexture.pageKey(page.mip, page.layer || 0, page.px, page.py); }
    cachePage(page, bytes, options = {}) {
        this.assertAlive(); const key = this.key(page), encoded = options.encoded ? this.codec.bytes(bytes).slice() : this.codec.encode(bytes), rawBytes = options.rawBytes || (options.encoded ? this.codec.decode(encoded).byteLength : this.codec.bytes(bytes).byteLength);
        const previous = this.cache.get(key); if (previous) this.cacheBytes -= previous.data.byteLength;
        this.cache.set(key, { data: encoded, rawBytes, touched: ++this.clock, pinned: !!options.pinned }); this.cacheBytes += encoded.byteLength; this.enforceCacheBudget();
        this.stats.cachedPages = this.cache.size; this.stats.compressedBytes = this.cacheBytes; this.stats.rawBytes = [...this.cache.values()].reduce((sum, entry) => sum + entry.rawBytes, 0); return key;
    }
    enforceCacheBudget() {
        if (!this.cacheBudgetBytes) { this.cache.clear(); this.cacheBytes = 0; return; }
        if (this.cacheBytes <= this.cacheBudgetBytes) return;
        const candidates = [...this.cache.entries()].filter(([, entry]) => !entry.pinned).sort((a, b) => a[1].touched - b[1].touched);
        for (const [key, entry] of candidates) { if (this.cacheBytes <= this.cacheBudgetBytes) break; this.cache.delete(key); this.cacheBytes -= entry.data.byteLength; this.stats.evictedCachePages++; }
    }
    async loadPage(page) {
        const key = this.key(page), cached = this.cache.get(key);
        if (cached) { cached.touched = ++this.clock; this.stats.cacheHits++; return this.codec.decode(cached.data); }
        this.stats.cacheMisses++; if (!this.provider) throw new Error("GPUVirtualTextureResidency has no page provider for " + key);
        const result = await this.provider(page), data = result && result.data !== undefined ? result.data : result, encoded = !!(result && result.encoded);
        if (encoded) { this.cachePage(page, data, { encoded: true, rawBytes: result.rawBytes, pinned: result.pinned }); return this.codec.decode(data); }
        this.cachePage(page, data, { pinned: result && result.pinned }); return this.codec.bytes(data);
    }
    requestPage(mip, layer, px, py, priority = 0) { this.assertAlive(); return this.streamer.requestPage(mip, layer, px, py, priority); }
    ensureFeedbackPipeline(count) {
        const B = typeof GPUBufferUsage !== "undefined" ? GPUBufferUsage : {}; let capacity = Math.max(1, this.requestCapacity || 1); while (capacity < count) capacity *= 2;
        if (!this.requestBuffer || capacity !== this.requestCapacity) { if (this.requestBuffer && this.requestBuffer.destroy) this.requestBuffer.destroy(); this.requestBuffer = this.device.createBuffer({ size: 4 + capacity * 4, usage: (B.STORAGE || 128) | (B.COPY_DST || 8) }); this.requestCapacity = capacity; this.feedbackBindGroup = null; }
        if (!this.feedbackPipeline) this.feedbackPipeline = this.device.createComputePipeline({ layout: "auto", compute: { module: this.device.createShaderModule({ code: gpuVirtualTextureFeedbackWGSL }), entryPoint: "main" } });
        if (!this.feedbackBindGroup) this.feedbackBindGroup = this.device.createBindGroup({ layout: this.feedbackPipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: this.requestBuffer } }, { binding: 1, resource: { buffer: this.feedbackBuffer } }] });
    }
    encodeRequests(encoder, pageIds, options = {}) {
        this.assertAlive(); const ids = pageIds instanceof Uint32Array ? pageIds : Uint32Array.from(pageIds || []); if (!ids.length) return this;
        for (const id of ids) if (id >= this.virtualTexture.totalPages) throw new Error("Virtual-texture feedback page ID out of range: " + id);
        this.ensureFeedbackPipeline(ids.length); if (options.clear) encoder.clearBuffer(this.feedbackBuffer);
        const upload = new Uint32Array(1 + ids.length); upload[0] = ids.length; upload.set(ids, 1); this.device.queue.writeBuffer(this.requestBuffer, 0, upload);
        const pass = encoder.beginComputePass({ label: "Virtual-texture feedback requests" }); pass.setPipeline(this.feedbackPipeline); pass.setBindGroup(0, this.feedbackBindGroup); pass.dispatchWorkgroups(Math.ceil(ids.length / 64)); pass.end(); return this;
    }
    async readFeedback(process = true) {
        this.assertAlive(); const encoder = this.device.createCommandEncoder({ label: "Virtual-texture feedback readback" }); encoder.copyBufferToBuffer(this.feedbackBuffer, 0, this.feedbackReadback, 0, this.feedbackWords * 4); this.device.queue.submit([encoder.finish()]); await this.device.queue.onSubmittedWorkDone(); await this.feedbackReadback.mapAsync(GPUMapMode.READ);
        const words = new Uint32Array(this.feedbackReadback.getMappedRange()).slice(); this.feedbackReadback.unmap(); this.device.queue.writeBuffer(this.feedbackBuffer, 0, new Uint32Array(this.feedbackWords));
        this.stats.feedbackReads++; if (process) this.stats.feedbackRequests += this.streamer.processFeedback(words); return words;
    }
    async update() { this.assertAlive(); this.virtualTexture.advanceFrame(); await this.streamer.update(); this.stats.frames++; return this; }
    feedbackWGSL(group = 0, binding = 0, name = "vtFeedback") { return `struct VTFeedback { words: array<atomic<u32>> }; @group(${group}) @binding(${binding}) var<storage, read_write> ${name}: VTFeedback; fn vtRequest(pageId: u32) { atomicOr(&${name}.words[pageId >> 5u], 1u << (pageId & 31u)); }`; }
    sampleWGSL(options = {}) {
        const table = options.table || "vtPageTable", atlas = options.atlas || "vtAtlas", sampler = options.sampler || "vtSampler", feedback = options.feedback || "vtFeedback";
        const tableSize = this.virtualTexture.tableSize, maxMip = this.virtualTexture.maxMip, tiles = this.virtualTexture.tiles, pageSize = this.virtualTexture.pageSize, pagesPerLayer = this.virtualTexture.pagesPerLayer;
        const bases = this.virtualTexture.mipBases.map(value => value + "u").join(",");
        return `const vtMipBases = array<u32, ${this.virtualTexture.mipCount}>(${bases}); fn vtPageId(mip: u32, layer: u32, page: vec2<u32>) -> u32 { let side = max(1u, ${tableSize}u >> mip); return layer * ${pagesPerLayer}u + vtMipBases[mip] + page.y * side + page.x; } fn vtSample(uv: vec2<f32>, layer: u32, desiredMip: u32) -> vec4<f32> { let requestedMip = min(desiredMip, ${maxMip}u); let requestedSide = max(1u, ${tableSize}u >> requestedMip); let requestedPage = min(vec2<u32>(uv * f32(requestedSide)), vec2<u32>(requestedSide - 1u)); atomicOr(&${feedback}.words[vtPageId(requestedMip, layer, requestedPage) >> 5u], 1u << (vtPageId(requestedMip, layer, requestedPage) & 31u)); for (var mip = requestedMip; mip <= ${maxMip}u; mip++) { let side = max(1u, ${tableSize}u >> mip); let page = min(vec2<u32>(uv * f32(side)), vec2<u32>(side - 1u)); let entry = textureLoad(${table}, vec2<i32>(page), i32(layer), i32(mip)); if (entry.a > 0.5) { let tile = u32(round(entry.r * 255.0)); let tileXY = vec2<u32>(tile % ${tiles}u, tile / ${tiles}u); let local = clamp(fract(uv * f32(side)), vec2<f32>(${(0.5 / pageSize).toFixed(8)}), vec2<f32>(${(1 - 0.5 / pageSize).toFixed(8)})); return textureSampleLevel(${atlas}, ${sampler}, (vec2<f32>(tileXY) + local) / ${tiles}.0, 0.0); } } return vec4<f32>(0.5, 0.5, 0.5, 1.0); }`;
    }
    bindings() { return { pageTable: this.virtualTexture.tableView, atlas: this.virtualTexture.atlasView, tableSampler: this.virtualTexture.tableSampler, atlasSampler: this.virtualTexture.atlasSampler, feedback: this.feedbackBuffer }; }
    report() { return { virtualSize: this.virtualTexture.virtualSize, pageSize: this.virtualTexture.pageSize, totalPages: this.virtualTexture.totalPages, residentPages: this.virtualTexture.pages.size, cacheBudgetBytes: this.cacheBudgetBytes, cacheBytes: this.cacheBytes, streamer: { ...this.streamer.stats }, stats: { ...this.stats } }; }
    dispose() { if (this.disposed) return this; this.disposed = true; for (const buffer of [this.feedbackBuffer, this.feedbackReadback, this.requestBuffer]) if (buffer && buffer.destroy) buffer.destroy(); if (this.ownsVirtualTexture) this.virtualTexture.dispose(); this.cache.clear(); this.feedbackBuffer = this.feedbackReadback = this.requestBuffer = null; return this; }
}

export { VirtualTexturePageCodec, GPUVirtualTextureResidency, gpuVirtualTextureFeedbackWGSL };
