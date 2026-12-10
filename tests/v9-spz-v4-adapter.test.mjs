import assert from "node:assert/strict";
import { SPZLoader } from "../src/loaders/SPZLoader.js";

const payload = new Uint8Array(16);
const view = new DataView(payload.buffer);
view.setUint32(0, 1347635022, true);
view.setUint32(4, 4, true);
const canonical = () => ({ count: 1, positions: new Float32Array([1, 2, 3]), scales: new Float32Array([1, 1, 1]), rotations: new Float32Array([0, 0, 0, 1]), colors: new Float32Array([1, 1, 1, 1]), sh: null, flags: 0 });
const loader = new SPZLoader(null, { version4Decoder: async bytes => { assert.equal(new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true), 4); return canonical(); } });
const decoded = await loader.parse(payload);
assert.equal(decoded.version, 4);
assert.deepEqual(Array.from(decoded.positions), [1, 2, 3]);

const zstd = new Uint8Array([40, 181, 47, 253, 0]);
let decompressed = false;
loader.setZstdDecompressor(async bytes => { assert.equal(bytes, zstd); decompressed = true; return payload; });
assert.equal((await loader.parse(zstd)).version, 4);
assert.equal(decompressed, true);
await assert.rejects(() => new SPZLoader().parse(zstd), /zstdDecompress/);
await assert.rejects(() => new SPZLoader().parse(payload), /version4Decoder/);
assert.throws(() => loader.setMaxPoints(0), /positive integer/);
console.log("v9 SPZ v4 adapter: ok");
