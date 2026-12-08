const WEATHER_PRESETS = {
    clear: { coverage: .08, humidity: .25, precipitation: 0, storm: 0, windSpeed: 3, temperature: 22, lightningRate: 0 },
    cloudy: { coverage: .65, humidity: .7, precipitation: .05, storm: .15, windSpeed: 7, temperature: 16, lightningRate: 0 },
    rain: { coverage: .9, humidity: .92, precipitation: .75, storm: .55, windSpeed: 12, temperature: 12, lightningRate: .03 },
    storm: { coverage: 1, humidity: 1, precipitation: 1, storm: 1, windSpeed: 24, temperature: 9, lightningRate: .2 },
    snow: { coverage: .85, humidity: .85, precipitation: .7, storm: .35, windSpeed: 9, temperature: -5, lightningRate: 0 }
};

function clamp01(value) { return Math.max(0, Math.min(1, Number(value) || 0)); }
function mix(a, b, t) { return a + (b - a) * t; }
function hash(value) { value = value | 0; value = Math.imul(value ^ value >>> 16, 0x45d9f3b); value = Math.imul(value ^ value >>> 16, 0x45d9f3b); return ((value ^ value >>> 16) >>> 0) / 4294967296; }

class WeatherSystem {
    constructor(options = {}) {
        this.seed = options.seed === undefined ? 1717 : options.seed | 0;
        this.time = Number(options.time) || 0;
        this.transitionSeconds = Math.max(.001, Number(options.transitionSeconds) || 20);
        this.windDirection = Number(options.windDirection) || 0;
        this.state = Object.assign({}, WEATHER_PRESETS.clear, WEATHER_PRESETS[options.preset] || {}, options.state || {});
        this.target = Object.assign({}, this.state);
        this.zones = new Map;
        this.nextZone = 1;
        this.events = [];
        this.lightningCursor = 0;
        this.stats = { steps: 0, queries: 0, transitions: 0, lightning: 0, zonesAdded: 0, zonesRemoved: 0 };
    }
    setPreset(name, transitionSeconds) {
        if (!WEATHER_PRESETS[name]) throw new Error(`Unknown weather preset: ${name}`);
        Object.assign(this.target, WEATHER_PRESETS[name]);
        if (transitionSeconds !== undefined) this.transitionSeconds = Math.max(.001, Number(transitionSeconds) || .001);
        this.stats.transitions++;
        return this;
    }
    setTarget(values = {}) { Object.assign(this.target, values); this.stats.transitions++; return this; }
    setWind(direction, speed) { this.windDirection = Number(direction) || 0; if (speed !== undefined) this.target.windSpeed = Math.max(0, Number(speed) || 0); return this; }
    addZone(options = {}) {
        const id = this.nextZone++;
        this.zones.set(id, { id, x: Number(options.x) || 0, z: Number(options.z) || 0, radius: Math.max(.001, Number(options.radius) || 1000), falloff: Math.max(.001, Number(options.falloff) || 1), state: Object.assign({}, options.state || {}) });
        this.stats.zonesAdded++;
        return id;
    }
    updateZone(id, patch = {}) { const zone = this.zones.get(id); if (!zone) return false; if (patch.state) Object.assign(zone.state, patch.state); for (const key of [ "x", "z", "radius", "falloff" ]) if (patch[key] !== undefined) zone[key] = key === "radius" || key === "falloff" ? Math.max(.001, Number(patch[key]) || .001) : Number(patch[key]) || 0; return true; }
    removeZone(id) { const removed = this.zones.delete(id); if (removed) this.stats.zonesRemoved++; return removed; }
    update(deltaSeconds) {
        const dt = Math.max(0, Number(deltaSeconds) || 0), blend = 1 - Math.exp(-dt / this.transitionSeconds);
        this.time += dt;
        for (const key of [ "coverage", "humidity", "precipitation", "storm", "windSpeed", "temperature", "lightningRate" ]) this.state[key] = mix(Number(this.state[key]) || 0, Number(this.target[key]) || 0, blend);
        this.state.coverage = clamp01(this.state.coverage); this.state.humidity = clamp01(this.state.humidity); this.state.precipitation = clamp01(this.state.precipitation); this.state.storm = clamp01(this.state.storm);
        const expected = Math.max(0, this.state.lightningRate) * dt;
        this.lightningCursor += expected;
        while (this.lightningCursor >= 1) { this.lightningCursor--; this.emitLightning(); }
        this.stats.steps++;
        return this;
    }
    emitLightning() {
        const index = this.stats.lightning++, angle = hash(this.seed + index * 17) * Math.PI * 2, distance = Math.sqrt(hash(this.seed + index * 31)) * 10000;
        this.events.push({ type: "lightning", time: this.time, x: Math.cos(angle) * distance, z: Math.sin(angle) * distance, intensity: 1 + hash(this.seed + index * 47) * 2 });
    }
    sample(position = {}) {
        const result = Object.assign({}, this.state), x = Number(position.x) || 0, z = Number(position.z) || 0;
        let total = 1;
        for (const zone of this.zones.values()) {
            const dx = x - zone.x, dz = z - zone.z, distance = Math.sqrt(dx * dx + dz * dz);
            if (distance >= zone.radius) continue;
            const weight = Math.pow(1 - distance / zone.radius, zone.falloff);
            for (const key of Object.keys(zone.state)) result[key] = (Number(result[key]) * total + Number(zone.state[key]) * weight) / (total + weight);
            total += weight;
        }
        result.windX = Math.cos(this.windDirection) * result.windSpeed;
        result.windZ = Math.sin(this.windDirection) * result.windSpeed;
        result.precipitationType = result.precipitation <= 0 ? "none" : result.temperature <= 0 ? "snow" : "rain";
        this.stats.queries++;
        return result;
    }
    consumeEvents() { const events = this.events.slice(); this.events.length = 0; return events; }
    uniformData(position) {
        const state = this.sample(position);
        return new Float32Array([ state.windX, state.windZ, state.coverage, state.humidity, state.precipitation, state.storm, state.temperature, state.windSpeed, this.time, this.seed, state.lightningRate, 0 ]);
    }
    report() { return { time: this.time, state: Object.assign({}, this.state), target: Object.assign({}, this.target), zones: this.zones.size, pendingEvents: this.events.length, stats: Object.assign({}, this.stats) }; }
}

export { WeatherSystem, WEATHER_PRESETS };
