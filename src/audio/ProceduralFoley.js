function foleyClamp(value, low = 0, high = 1) { return Math.max(low, Math.min(high, Number(value) || 0)); }
function foleyRandom(seed) { let state = seed >>> 0; return () => { state = state + 1831565813 >>> 0; let value = state; value = Math.imul(value ^ value >>> 15, value | 1); value ^= value + Math.imul(value ^ value >>> 7, value | 61); return ((value ^ value >>> 14) >>> 0) / 4294967296; }; }

const FOLEY_MATERIALS = Object.freeze({
    concrete: { hardness: .9, roughness: .7, damping: .35, resonance: 180 },
    wood: { hardness: .65, roughness: .55, damping: .25, resonance: 420 },
    metal: { hardness: 1, roughness: .3, damping: .08, resonance: 1100 },
    dirt: { hardness: .25, roughness: .9, damping: .8, resonance: 120 },
    grass: { hardness: .15, roughness: 1, damping: .92, resonance: 80 },
    glass: { hardness: .95, roughness: .15, damping: .06, resonance: 1800 }
});

class ProceduralFoley {
    constructor(options = {}) {
        this.sampleRate = Math.max(8000, options.sampleRate | 0 || 48000);
        this.seed = options.seed === undefined ? 1 : options.seed >>> 0;
        this.materials = new Map;
        for (const name of Object.keys(FOLEY_MATERIALS)) this.addMaterial(name, FOLEY_MATERIALS[name]);
        this.stats = { generated: 0, samples: 0, footsteps: 0, impacts: 0, scrapes: 0, rolls: 0, mixes: 0 };
    }
    addMaterial(id, profile = {}) { this.materials.set(id, { hardness: foleyClamp(profile.hardness === undefined ? .5 : profile.hardness), roughness: foleyClamp(profile.roughness === undefined ? .5 : profile.roughness), damping: foleyClamp(profile.damping === undefined ? .5 : profile.damping), resonance: Math.max(20, Number(profile.resonance) || 300) }); return this; }
    _profile(id) { const profile = this.materials.get(id || "concrete"); if (!profile) throw new Error(`Unknown Foley material ${id}`); return profile; }
    _buffer(duration) { return new Float32Array(Math.max(1, Math.ceil(Math.max(.001, duration) * this.sampleRate))); }
    _finish(type, samples) { let peak = 0; for (const value of samples) peak = Math.max(peak, Math.abs(value)); if (peak > 1) for (let i = 0; i < samples.length; i++) samples[i] /= peak; this.stats.generated++; this.stats.samples += samples.length; this.stats[type]++; return { type, sampleRate: this.sampleRate, samples, duration: samples.length / this.sampleRate, peak: Math.min(1, peak) }; }
    footstep(options = {}) {
        const profile = this._profile(options.material), intensity = foleyClamp(options.intensity === undefined ? .7 : options.intensity), duration = Number(options.duration) || (.12 + profile.damping * .18), samples = this._buffer(duration), random = foleyRandom(options.seed === undefined ? this.seed + this.stats.generated : options.seed), tone = profile.resonance * (.45 + intensity * .35);
        let low = 0;
        for (let i = 0; i < samples.length; i++) { const t = i / this.sampleRate, envelope = Math.exp(-t * (12 - profile.damping * 7)), noise = random() * 2 - 1; low += (noise - low) * (.04 + profile.roughness * .12); const heel = Math.sin(Math.PI * 2 * tone * t) * Math.exp(-t * 28) * profile.hardness; const toeTime = .055, toe = t > toeTime ? Math.sin(Math.PI * 2 * tone * 1.45 * (t - toeTime)) * Math.exp(-(t - toeTime) * 35) * .35 : 0; samples[i] = (low * (.25 + profile.roughness * .55) + heel + toe) * envelope * intensity; }
        return this._finish("footsteps", samples);
    }
    impact(options = {}) {
        const profile = this._profile(options.material), intensity = foleyClamp(options.intensity === undefined ? 1 : options.intensity), duration = Number(options.duration) || (.08 + profile.damping * .5), samples = this._buffer(duration), random = foleyRandom(options.seed === undefined ? this.seed + this.stats.generated : options.seed), modes = [ profile.resonance, profile.resonance * 1.61, profile.resonance * 2.37 ];
        for (let i = 0; i < samples.length; i++) { const t = i / this.sampleRate; let value = (random() * 2 - 1) * Math.exp(-t * 90) * profile.roughness * .5; for (let mode = 0; mode < modes.length; mode++) value += Math.sin(Math.PI * 2 * modes[mode] * t) * Math.exp(-t * (8 + profile.damping * 30 + mode * 4)) * profile.hardness / (mode + 1); samples[i] = value * intensity; }
        return this._finish("impacts", samples);
    }
    scrape(options = {}) {
        const profile = this._profile(options.material), intensity = foleyClamp(options.intensity === undefined ? .6 : options.intensity), speed = Math.max(.05, Number(options.speed) || 1), samples = this._buffer(Number(options.duration) || .6), random = foleyRandom(options.seed === undefined ? this.seed + this.stats.generated : options.seed); let low = 0, phase = 0;
        for (let i = 0; i < samples.length; i++) { const t = i / this.sampleRate, envelope = Math.sin(Math.PI * Math.min(1, t / .03)) * Math.min(1, (samples.length - i) / (this.sampleRate * .04)), noise = random() * 2 - 1; low += (noise - low) * (.08 + profile.roughness * .35); phase += speed * (20 + profile.roughness * 70) / this.sampleRate; const ridges = Math.max(0, Math.sin(phase * Math.PI * 2)) ** 8; samples[i] = (low * .65 + ridges * (random() * 2 - 1) * .45) * envelope * intensity * (1 - profile.damping * .45); }
        return this._finish("scrapes", samples);
    }
    roll(options = {}) {
        const profile = this._profile(options.material), intensity = foleyClamp(options.intensity === undefined ? .5 : options.intensity), speed = Math.max(.05, Number(options.speed) || 1), samples = this._buffer(Number(options.duration) || 1), random = foleyRandom(options.seed === undefined ? this.seed + this.stats.generated : options.seed); let phase = 0;
        for (let i = 0; i < samples.length; i++) { phase += speed * (8 + profile.roughness * 22) / this.sampleRate; const bump = Math.max(0, Math.sin(phase * Math.PI * 2)) ** 12, noise = random() * 2 - 1; samples[i] = (bump * profile.hardness + noise * profile.roughness * .12) * intensity; }
        return this._finish("rolls", samples);
    }
    generate(type, options) { if (type === "footstep") return this.footstep(options); if (type === "impact") return this.impact(options); if (type === "scrape") return this.scrape(options); if (type === "roll") return this.roll(options); throw new Error(`Unknown Foley event ${type}`); }
    mix(events, options = {}) {
        let frames = 1; for (const event of events) frames = Math.max(frames, Math.round((Number(event.time) || 0) * this.sampleRate) + event.clip.samples.length);
        const samples = new Float32Array(frames);
        for (const event of events) { const offset = Math.max(0, Math.round((Number(event.time) || 0) * this.sampleRate)), gain = Number(event.gain) || 1; for (let i = 0; i < event.clip.samples.length && offset + i < samples.length; i++) samples[offset + i] += event.clip.samples[i] * gain; }
        if (options.normalize !== false) { let peak = 0; for (const value of samples) peak = Math.max(peak, Math.abs(value)); if (peak > 1) for (let i = 0; i < samples.length; i++) samples[i] /= peak; }
        this.stats.mixes++; return { type: "mix", sampleRate: this.sampleRate, samples, duration: samples.length / this.sampleRate };
    }
    report() { return { sampleRate: this.sampleRate, materials: this.materials.size, stats: Object.assign({}, this.stats), limitations: "Deterministic procedural PCM synthesis, not recorded-sample matching or semantic contact inference." }; }
}

export { FOLEY_MATERIALS, ProceduralFoley };
