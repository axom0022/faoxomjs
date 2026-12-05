import assert from "node:assert/strict";
import { AssetStreamManager } from "../src/loaders/AssetStreamManager.js";

const order = [], progress = [];
const manager = new AssetStreamManager({
    maxConcurrent: 2,
    byteBudget: 10,
    onProgress: event => progress.push(event),
    loader: async (asset, level, context) => {
        order.push(`${asset.id}:${level.id}`);
        context.reportProgress(level.bytes, level.bytes);
        await Promise.resolve();
        return { value: { id: asset.id, level: level.id, bytes: level.bytes }, bytes: level.bytes };
    }
});
manager.register({ id: "shared", bytes: 4 });
manager.register({ id: "hero", dependencies: [ "shared" ], levels: [ { id: "low", quality: .5, bytes: 5 }, { id: "high", quality: 1, bytes: 12 } ] });
manager.register({ id: "other", bytes: 8 });
const first = manager.request("hero", { quality: .4 }), second = manager.request("hero", { quality: .4 });
const [ a, b ] = await Promise.all([ first, second ]);
assert.equal(a, b);
assert.deepEqual(order.slice(0, 2), [ "shared:0", "hero:low" ]);
assert.equal(manager.report().entries.find(entry => entry.id === "hero").references, 2);
assert.equal(manager.stats.deduplicated, 1);
assert.ok(progress.length >= 2);
manager.release("hero", .4); manager.release("hero", .4);
await manager.request("other");
assert.ok(manager.residentBytes <= 10);
assert.equal(manager.report().entries.some(entry => entry.id === "other"), true);
assert.equal(manager.report().entries.some(entry => entry.id === "hero"), false);
manager.release("other"); manager.pin("other", true);
manager.byteBudget = 0; manager.enforceBudget();
assert.equal(manager.report().entries.some(entry => entry.id === "other"), true);
manager.pin("other", false); manager.enforceBudget();
assert.equal(manager.residentBytes, 0);

let unblock;
const blocked = new Promise(resolve => { unblock = resolve; });
const cancelManager = new AssetStreamManager({ maxConcurrent: 1, loader: async asset => { if (asset.id === "block") await blocked; return new Uint8Array(1); } });
cancelManager.register({ id: "block", bytes: 1 }); cancelManager.register({ id: "cancel", bytes: 1 });
const blocking = cancelManager.request("block"), cancelled = cancelManager.request("cancel");
assert.equal(cancelManager.cancel("cancel"), true);
await assert.rejects(cancelled, error => error.name === "AbortError");
unblock(); await blocking;
assert.equal(cancelManager.report().stats.aborted, 1);
assert.equal(manager.unregister("missing"), false);
manager.clear(); cancelManager.clear();
console.log("Asset stream manager passed");
