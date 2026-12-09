import assert from "node:assert/strict";
import { AudioEngine } from "../src/audio/AudioEngine.js";

const nodes = [];
const context = {
    destination: { destination: true },
    state: "suspended",
    createGain() {
        const node = { gain: { value: 1 }, connections: [], connect(target) { this.connections.push(target); }, disconnect() { this.connections.length = 0; } };
        nodes.push(node);
        return node;
    },
    async resume() { this.state = "running"; },
    async suspend() { this.state = "suspended"; },
    async decodeAudioData(data) { return { byteLength: data.byteLength }; }
};

const engine = new AudioEngine({ context, volume: .8 });
assert.equal(engine.master.gain.value, .8);
assert.ok(engine.getBus("music"));
engine.setBusVolume("music", .4).muteBus("music");
assert.equal(engine.getBus("music").gain.gain.value, 0);
engine.muteBus("music", false);
assert.equal(engine.getBus("music").gain.gain.value, .4);
engine.createBus("ambience", { volume: .25 });
assert.equal(engine.getBus("ambience").gain.gain.value, .25);
assert.equal(engine.removeBus("ambience"), true);
await engine.resume();
assert.equal(context.state, "running");
const decoded = await engine.decode(new Uint8Array([1, 2, 3]), "tone");
assert.equal(decoded.byteLength, 3);
assert.equal(engine.buffers.get("tone"), decoded);
engine.dispose();
assert.equal(engine.disposed, true);
assert.throws(() => engine.createBus("late"), /disposed/);

console.log("v9 audio engine: ok");
