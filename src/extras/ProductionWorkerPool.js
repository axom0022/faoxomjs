import { TaskPool } from "./TaskPool.js";

function productionradix(zauqa, zauqb) { var zauqc = zauqa.length, zauqd = new Uint32Array(zauqc), zauqe = new Uint32Array(zauqc), zauqf = new Uint32Array(256); for (var zauqg = 0; zauqg < 4; zauqg++) { zauqf.fill(0); var zauqh = zauqg * 8; for (var zauqi = 0; zauqi < zauqc; zauqi++) zauqf[zauqa[zauqi] >>> zauqh & 255]++; var zauqj = 0; for (var zauqk = 0; zauqk < 256; zauqk++) { var zauql = zauqf[zauqk]; zauqf[zauqk] = zauqj; zauqj += zauql; } for (var zauqm = 0; zauqm < zauqc; zauqm++) { var zauqn = zauqf[zauqa[zauqm] >>> zauqh & 255]++; zauqd[zauqn] = zauqa[zauqm]; zauqe[zauqn] = zauqb[zauqm]; } var zauqo = zauqa; zauqa = zauqd; zauqd = zauqo; var zauqp = zauqb; zauqb = zauqe; zauqe = zauqp; } return { keys: zauqa, values: zauqb }; }
function productioncompileglb(value, profile) {
    var bytes = value instanceof Uint8Array ? value : new Uint8Array(value), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes.length < 20 || view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== bytes.length) throw new Error("compile-glb requires a valid GLB 2.0 buffer");
    var offset = 12, json = null, chunks = [];
    while (offset + 8 <= bytes.length) {
        var length = view.getUint32(offset, true), type = view.getUint32(offset + 4, true); offset += 8;
        if (offset + length > bytes.length) throw new Error("GLB chunk range is invalid");
        var data = bytes.slice(offset, offset + length); chunks.push({ type: type, bytes: length, data: data });
        if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(data).replace(/\u0000+$/g, "")); offset += length;
    }
    if (!json) throw new Error("GLB JSON chunk is missing");
    var compact = new TextEncoder().encode(JSON.stringify(json)), jsonLength = compact.length + (4 - compact.length % 4) % 4, total = 12;
    for (var chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) total += 8 + (chunks[chunkIndex].type === 0x4e4f534a ? jsonLength : chunks[chunkIndex].data.length);
    var output = new Uint8Array(total), outputView = new DataView(output.buffer), target = 12;
    outputView.setUint32(0, 0x46546c67, true); outputView.setUint32(4, 2, true); outputView.setUint32(8, total, true);
    for (var writeIndex = 0; writeIndex < chunks.length; writeIndex++) {
        var chunk = chunks[writeIndex], chunkData = chunk.type === 0x4e4f534a ? compact : chunk.data, paddedLength = chunk.type === 0x4e4f534a ? jsonLength : chunkData.length;
        outputView.setUint32(target, paddedLength, true); outputView.setUint32(target + 4, chunk.type, true); target += 8; output.set(chunkData, target);
        if (chunk.type === 0x4e4f534a) for (var pad = chunkData.length; pad < paddedLength; pad++) output[target + pad] = 0x20; target += paddedLength;
    }
    return { bytes: output, manifest: { profile: profile, scenes: (json.scenes || []).length, nodes: (json.nodes || []).length, meshes: (json.meshes || []).length, materials: (json.materials || []).length, textures: (json.textures || []).length, animations: (json.animations || []).length, sourceBytes: bytes.length, compactedBytes: output.length, chunks: chunks.map(function(chunk) { return { type: chunk.type, bytes: chunk.bytes }; }) } };
}

class ProductionWorkerPool extends TaskPool {
    constructor(options) { options = options || {}; if (!options.workerUrl) options.workerUrl = new URL("./production-worker.js", import.meta.url); super(options); }
    run(task, payload, transfer) { if (this._workers.length) return super.run(task, payload, transfer); if (task === "physics-integrate") { var state = payload.state, stride = payload.stride || 6, delta = Number(payload.delta || 0), gravity = payload.gravity || [ 0, -9.81, 0 ]; for (var index = 0; index < state.length; index += stride) { state[index + 3] += gravity[0] * delta; state[index + 4] += gravity[1] * delta; state[index + 5] += gravity[2] * delta; state[index] += state[index + 3] * delta; state[index + 1] += state[index + 4] * delta; state[index + 2] += state[index + 5] * delta; } return Promise.resolve({ state: state }); } if (task === "animation-sample") { for (var valueIndex = 0; valueIndex < payload.output.length; valueIndex++) payload.output[valueIndex] = payload.values[valueIndex * 2] + (payload.values[valueIndex * 2 + 1] - payload.values[valueIndex * 2]) * payload.alpha; return Promise.resolve({ output: payload.output }); } if (task === "importance-score") { for (var positionIndex = 0, scoreIndex = 0; positionIndex < payload.positions.length; positionIndex += 3, scoreIndex++) { var dx = payload.positions[positionIndex] - payload.observer[0], dy = payload.positions[positionIndex + 1] - payload.observer[1], dz = payload.positions[positionIndex + 2] - payload.observer[2], distance = Math.hypot(dx, dy, dz); payload.scores[scoreIndex] = Math.min(1, payload.radius / Math.max(payload.radius, distance)); } return Promise.resolve({ scores: payload.scores }); } if (task === "radix-sort") return Promise.resolve(productionradix(payload.keys, payload.values)); if (task === "compile-glb") return Promise.resolve(productioncompileglb(payload.bytes, payload.profile)); return Promise.reject(new Error("Unknown production worker task")); }
    shared(buffer) { return typeof SharedArrayBuffer !== "undefined" && buffer instanceof SharedArrayBuffer; }
    integratePhysics(state, delta, gravity) { return this.run("physics-integrate", { state: state, delta: delta, gravity: gravity }, this.shared(state.buffer) ? [] : [ state.buffer ]); }
    sampleAnimation(values, output, alpha) { var transfer = []; if (!this.shared(values.buffer)) transfer.push(values.buffer); if (!this.shared(output.buffer)) transfer.push(output.buffer); return this.run("animation-sample", { values: values, output: output, alpha: alpha }, transfer); }
    scoreImportance(positions, observer, scores, radius) { var transfer = []; if (!this.shared(positions.buffer)) transfer.push(positions.buffer); if (!this.shared(scores.buffer)) transfer.push(scores.buffer); return this.run("importance-score", { positions: positions, observer: observer, scores: scores, radius: radius }, transfer); }
    sortPairs(keys, values) { if (!(keys instanceof Uint32Array) || !(values instanceof Uint32Array) || keys.length !== values.length) return Promise.reject(new TypeError("Radix sort requires equal Uint32Array keys and values")); var transfer = []; if (!this.shared(keys.buffer)) transfer.push(keys.buffer); if (!this.shared(values.buffer)) transfer.push(values.buffer); return this.run("radix-sort", { keys: keys, values: values }, transfer); }
}

export { ProductionWorkerPool };
