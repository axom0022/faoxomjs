import assert from "node:assert/strict";
import { clearAssetCache, dispatchFiberEvent, Portal, preloadAsset } from "../src/extras/FaoxomFiber.js";

var eventorder = [], root = { parent: null, faoxomEvents: { onClickCapture: function() { eventorder.push("root-capture"); }, onClick: function() { eventorder.push("root-bubble"); } } }, child = { parent: root, faoxomEvents: { onClickCapture: function() { eventorder.push("child-capture"); }, onClick: function(event) { eventorder.push("child-bubble"); event.setPointerCapture(7); } } };
assert.equal(dispatchFiberEvent(child, "click", { pointerId: 7 }), true);
assert.deepEqual(eventorder, [ "root-capture", "child-capture", "child-bubble", "root-bubble" ]);
eventorder.length = 0;
dispatchFiberEvent(root, "click", { pointerId: 7 });
assert.deepEqual(eventorder, [ "root-capture", "child-capture", "child-bubble", "root-bubble" ]);
var loads = 0, loader = { load: async function() { loads++; return { ready: true }; } }, assets = await Promise.all([ preloadAsset(loader, "scene.glb", "model"), preloadAsset(loader, "scene.glb", "model") ]);
assert.equal(assets[0], assets[1]);
assert.equal(loads, 1);
assert.equal(typeof Portal, "function");
clearAssetCache();
console.log(JSON.stringify({ format: "faoxom-react-fiber-validation-1", correctness: true, eventOrder: eventorder, deduplicatedLoads: loads }, null, 2));
