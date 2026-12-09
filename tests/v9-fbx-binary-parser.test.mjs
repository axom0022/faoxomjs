import assert from "node:assert/strict";
import { faoxomfbxparsenode } from "../src/core/faoxomfbxparsenode.js";

function node7400() {
    const buffer = new ArrayBuffer(27);
    const view = new DataView(buffer);
    view.setUint32(0, 27, true);
    view.setUint32(4, 0, true);
    view.setUint32(8, 0, true);
    view.setUint8(12, 1);
    view.setUint8(13, 65);
    return buffer;
}

function node7500() {
    const buffer = new ArrayBuffer(51);
    const view = new DataView(buffer);
    view.setUint32(0, 51, true);
    view.setUint32(4, 0, true);
    view.setUint32(8, 0, true);
    view.setUint32(12, 0, true);
    view.setUint32(16, 0, true);
    view.setUint32(20, 0, true);
    view.setUint8(24, 1);
    view.setUint8(25, 66);
    return buffer;
}

for (const [version, make, name, size] of [[7400, node7400, "A", 27], [7500, node7500, "B", 51]]) {
    const buffer = make();
    const cursor = { offset: 0 };
    const node = faoxomfbxparsenode(new DataView(buffer), cursor, buffer, version, buffer.byteLength);
    assert.equal(node.name, name);
    assert.equal(node.endOffset, size);
    assert.equal(cursor.offset, size);
}

const sentinel7500 = new ArrayBuffer(25);
const sentinelCursor = { offset: 0 };
assert.equal(faoxomfbxparsenode(new DataView(sentinel7500), sentinelCursor, sentinel7500, 7500, 25), null);
assert.equal(sentinelCursor.offset, 25);

const truncated = node7400();
new DataView(truncated).setUint32(0, 200, true);
assert.throws(() => faoxomfbxparsenode(new DataView(truncated), { offset: 0 }, truncated, 7400, truncated.byteLength), /end offset/);

const invalidProperties = node7400();
new DataView(invalidProperties).setUint32(4, 1, true);
assert.throws(() => faoxomfbxparsenode(new DataView(invalidProperties), { offset: 0 }, invalidProperties, 7400, invalidProperties.byteLength), /property count/);

console.log("v9 FBX binary parser: ok");
