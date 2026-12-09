import { SpatialAudioSystem } from "./SpatialAudioSystem.js";

class AudioEngine {
    constructor(options = {}) {
        const Context = typeof AudioContext !== "undefined" ? AudioContext : typeof webkitAudioContext !== "undefined" ? webkitAudioContext : null;
        this.context = options.context || (Context ? new Context(options.contextOptions) : null);
        if (!this.context || typeof this.context.createGain !== "function") throw new Error("AudioEngine requires a BaseAudioContext");
        this.output = options.output || this.context.destination;
        this.master = this.context.createGain();
        this.master.gain.value = options.volume === undefined ? 1 : options.volume;
        this.master.connect(this.output);
        this.buses = new Map();
        this.spatialSystems = new Set();
        this.buffers = new Map();
        this.disposed = false;
        this.createBus("music");
        this.createBus("sfx");
        this.createBus("voice");
    }
    assertAlive() { if (this.disposed) throw new Error("AudioEngine is disposed"); }
    createBus(name, options = {}) {
        this.assertAlive();
        name = String(name);
        if (!name || this.buses.has(name)) throw new Error("Audio bus already exists or has an invalid name: " + name);
        const gain = this.context.createGain();
        gain.gain.value = options.volume === undefined ? 1 : options.volume;
        gain.connect(options.output || this.master);
        const bus = { name, gain, muted: false, volume: gain.gain.value };
        this.buses.set(name, bus);
        return bus;
    }
    getBus(name) { return this.buses.get(String(name)) || null; }
    setBusVolume(name, volume) {
        const bus = this.getBus(name);
        if (!bus) throw new Error("Unknown audio bus: " + name);
        bus.volume = Math.max(0, Number(volume) || 0);
        bus.gain.gain.value = bus.muted ? 0 : bus.volume;
        return this;
    }
    muteBus(name, muted = true) {
        const bus = this.getBus(name);
        if (!bus) throw new Error("Unknown audio bus: " + name);
        bus.muted = !!muted;
        bus.gain.gain.value = bus.muted ? 0 : bus.volume;
        return this;
    }
    removeBus(name) {
        const bus = this.getBus(name);
        if (!bus) return false;
        try { bus.gain.disconnect(); } catch {}
        this.buses.delete(String(name));
        return true;
    }
    setMasterVolume(volume) { this.assertAlive(); this.master.gain.value = Math.max(0, Number(volume) || 0); return this; }
    async resume() { this.assertAlive(); if (this.context.resume) await this.context.resume(); return this; }
    async suspend() { this.assertAlive(); if (this.context.suspend) await this.context.suspend(); return this; }
    async decode(data, key) {
        this.assertAlive();
        const arrayBuffer = data instanceof ArrayBuffer ? data : data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
        const buffer = await this.context.decodeAudioData(arrayBuffer.slice(0));
        if (key !== undefined) this.buffers.set(String(key), buffer);
        return buffer;
    }
    async load(url, options = {}) {
        this.assertAlive();
        const response = await fetch(url, { signal: options.signal, credentials: options.credentials || "same-origin" });
        if (!response.ok) throw new Error("Audio request failed with status " + response.status);
        return this.decode(await response.arrayBuffer(), options.key === undefined ? url : options.key);
    }
    createSpatialSystem(options = {}) {
        this.assertAlive();
        const bus = options.bus ? this.getBus(options.bus) : null;
        if (options.bus && !bus) throw new Error("Unknown audio bus: " + options.bus);
        const system = new SpatialAudioSystem(this.context, { ...options, output: bus ? bus.gain : this.master });
        this.spatialSystems.add(system);
        return system;
    }
    dispose() {
        if (this.disposed) return this;
        for (const system of this.spatialSystems) if (system.dispose) system.dispose();
        this.spatialSystems.clear();
        for (const bus of this.buses.values()) try { bus.gain.disconnect(); } catch {}
        this.buses.clear();
        this.buffers.clear();
        try { this.master.disconnect(); } catch {}
        this.disposed = true;
        return this;
    }
}

export { AudioEngine };
