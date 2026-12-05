import assert from "node:assert/strict";
import { Object3D } from "../src/core/Object3D.js";
import { CRDTDocument, CRDTPresence, SceneCRDTBridge } from "../src/extras/CRDTDocument.js";

const alice = new CRDTDocument({ actor: "alice" }), bob = new CRDTDocument({ actor: "bob" });
alice.set("world/weather", "rain"); bob.set("world/weather", "clear");
alice.merge(bob.delta()); bob.merge(alice.delta());
assert.equal(alice.get("world/weather"), "clear"); assert.equal(bob.get("world/weather"), "clear");
alice.increment("score", 2); bob.increment("score", 3); alice.merge(bob.delta(alice.version())); bob.merge(alice.delta(bob.version()));
assert.equal(alice.getCounter("score"), 5); assert.equal(bob.getCounter("score"), 5);
const add = alice.add("inventory", { id: "key" }); bob.apply(add); const remove = alice.remove("inventory", { id: "key" }); bob.add("inventory", { id: "key" }); alice.merge(bob.delta()); bob.apply(remove); alice.apply(remove);
assert.deepEqual(alice.getSet("inventory"), [ { id: "key" } ]); assert.deepEqual(bob.getSet("inventory"), [ { id: "key" } ]);
assert.equal(alice.apply(add), false); assert.ok(alice.report().stats.duplicates > 0);
const ordered = new CRDTDocument({ actor: "ordered" }), unordered = new CRDTDocument({ actor: "unordered" }), firstOrdered = ordered.set("one", 1), secondOrdered = ordered.set("two", 2); unordered.apply(secondOrdered); assert.equal(unordered.version().ordered, 0); unordered.merge(ordered.delta(unordered.version())); assert.equal(unordered.version().ordered, 2); assert.equal(unordered.get("one"), 1);
alice.set("temporary", 1); alice.delete("temporary"); assert.equal(alice.has("temporary"), false);
const restored = new CRDTDocument({ actor: "restore" }).restore(alice.snapshot()); assert.equal(restored.getCounter("score"), 5); assert.deepEqual(restored.getSet("inventory"), [ { id: "key" } ]);
const version = bob.version(), operation = bob.set("late", 9); assert.deepEqual(bob.delta(version).map(value => value.id), [ operation.id ]);

const presence = new CRDTPresence({ actor: "alice", ttl: 100 }); const packet = presence.update({ cursor: [ 1, 2 ] }, 1000), remote = new CRDTPresence({ actor: "bob", ttl: 100 });
assert.equal(remote.receive(packet, 1000), true); assert.equal(remote.receive(packet, 1000), false); assert.equal(remote.list(1050).length, 1); assert.equal(remote.list(1200).length, 0);

const sceneA = new Object3D, sceneB = new Object3D, sceneDocA = new CRDTDocument({ actor: "one" }), sceneDocB = new CRDTDocument({ actor: "two" }), bridgeA = new SceneCRDTBridge(sceneDocA), bridgeB = new SceneCRDTBridge(sceneDocB);
bridgeA.bind("ship", sceneA); bridgeB.bind("ship", sceneB); sceneA.position.set(4, 5, 6); sceneA.scale.set(2, 2, 2); bridgeA.writeTransform("ship"); sceneDocB.merge(sceneDocA.delta()); assert.equal(bridgeB.applyAll(), 1); assert.deepEqual(sceneB.position.toArray([]), [ 4, 5, 6 ]); assert.deepEqual(sceneB.scale.toArray([]), [ 2, 2, 2 ]); assert.equal(bridgeB.applyAll(), 0);
assert.throws(() => new CRDTDocument(), /actor/); assert.throws(() => alice.apply({}), /Invalid/);
console.log("CRDT document passed");
