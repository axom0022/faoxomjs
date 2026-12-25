import assert from "node:assert/strict";
import { WebXRManager } from "../src/extras/WebXRManager.js";
import { WebXRAR } from "../src/extras/WebXRAR.js";

function session(features) { const listeners = new Map; return { enabledFeatures: features, inputSources: [], async requestReferenceSpace(type) { return { type }; }, addEventListener(type, callback) { listeners.set(type, callback); }, requestAnimationFrame(callback) { this.frameCallback = callback; return 1; }, async requestHitTestSource(options) { return { options, cancelled: false, cancel() { this.cancelled = true; } }; }, async end() { const callback = listeners.get("end"); if (callback) callback(); } }; }
let requested = [], active = null;
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { xr: { async isSessionSupported(mode) { return mode === "immersive-vr" || mode === "immersive-ar"; }, async requestSession(mode, options) { requested.push({ mode, options }); active = session(options.requiredFeatures.concat(options.optionalFeatures || [])); return active; } } } });
const manager = new WebXRManager({ renderer: { gl: { async makeXRCompatible() {} } } });
assert.equal(await manager.isSupported("immersive-vr"), true);
await manager.request("immersive-vr", { requiredFeatures: [ "local-floor" ] });
assert.equal(requested[0].mode, "immersive-vr");
assert.equal(manager.referenceSpace.type, "local-floor");
await manager.end();
assert.equal(manager.session, null);
const ar = new WebXRAR;
assert.equal(await WebXRAR.isSupported(), true);
await ar.request([ "anchors", "plane-detection", "mesh-detection", "hand-tracking", "passthrough" ]);
assert.equal(requested[1].mode, "immersive-ar");
assert.ok(ar.enabledFeatures.includes("anchors"));
const source = await ar.enableHitTest("viewer");
assert.equal(source.options.space.type, "viewer");
ar.update({ getHitTestResults() { return [ { getPose() { return { transform: { position: { x: 1, y: 2, z: 3 }, orientation: { x: 0, y: 0, z: 0, w: 1 }, matrix: new Float32Array(16) } }; } } ]; } });
assert.equal(ar.hits.length, 1);
ar.disableHitTest();
assert.equal(source.cancelled, true);
await ar.end();
assert.equal(ar.session, null);
console.log(JSON.stringify({ format: "faoxom-v12-xr-contract-validation-1", passed: true, immersiveVR: true, immersiveAR: true, referenceSpaces: true, hitTesting: true, featureNegotiation: true, physicalSessionRequired: true }, null, 2));
