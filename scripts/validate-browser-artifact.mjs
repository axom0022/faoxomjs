import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";

const path = new URL("../dist/faoxom.module.min.js", import.meta.url);
const bytes = await readFile(path);
const gzipBytes = gzipSync(bytes, { level: 9 }).byteLength;
assert.ok(bytes.byteLength <= 800000, `browser artifact ${bytes.byteLength} bytes exceeds 800000`);
assert.ok(gzipBytes <= 225000, `browser artifact gzip ${gzipBytes} bytes exceeds 225000`);
const source = bytes.toString("utf8");
assert.doesNotMatch(source, /faoxomembeddeddecoderwasm/, "embedded decoder WASM leaked into the startup artifact");
assert.match(source, /WebGLRenderer/, "WebGLRenderer missing from browser artifact");
assert.match(source, /WebGPURenderer/, "WebGPURenderer missing from browser artifact");
console.log(JSON.stringify({ format: "faoxom-v10-browser-artifact-1", rawBytes: bytes.byteLength, gzipBytes, maximumRawBytes: 800000, maximumGzipBytes: 225000, decodersDeferred: true, correctness: true }, null, 2));
