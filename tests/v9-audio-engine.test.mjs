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
    async decodeAudioData(data) { return { byteLength: data.byteLength }; },
    createMediaElementSource(element) { return { element, target: null, connect(target) { this.target = target; }, disconnect() { this.target = null; } }; },
    audioWorklet: { modules: [], async addModule(url) { this.modules.push(url); } }
};
const mediaElement = { src: "", currentTime: 0, paused: true, async play() { this.paused = false; }, pause() { this.paused = true; } };
const workletNodes = [];
const engine = new AudioEngine({ context, volume: .8, mediaElementFactory: source => ({ ...mediaElement, src: source }), workletNodeFactory: (ctx, name) => { const node = { name, connected: null, connect(target) { this.connected = target; }, disconnect() { this.connected = null; } }; workletNodes.push(node); return node; } });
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
const stream = engine.createStream("music.ogg", { bus: "music", loop: true });
await stream.play();
assert.equal(stream.element.paused, false);
stream.seek(12).pause();
assert.equal(stream.element.currentTime, 12);
assert.equal(stream.element.paused, true);
await engine.loadWorklet("processor.js");
assert.deepEqual(context.audioWorklet.modules, ["processor.js"]);
const worklet = engine.createWorklet("meter", { bus: "sfx" });
assert.equal(worklet.connected, engine.getBus("sfx").gain);
assert.equal(engine.removeWorklet(worklet), true);
engine.dispose();
assert.equal(stream.disposed, true);
assert.equal(engine.disposed, true);
assert.throws(() => engine.createBus("late"), /disposed/);

console.log("v9 audio engine: ok");
