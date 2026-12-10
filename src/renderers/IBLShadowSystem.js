import { Raycaster } from "../core/index.js";
import { Vector3 } from "../math/index.js";

const fibonacciDirections = count => {
    const result = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
        const y = 1 - (i + .5) * 2 / count;
        const radius = Math.sqrt(Math.max(0, 1 - y * y));
        const angle = golden * i;
        result.push(new Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
    }
    return result;
};

class IBLShadowProbe {
    constructor(position, directionCount) {
        this.position = position.clone ? position.clone() : new Vector3(position.x, position.y, position.z);
        this.staticVisibility = new Float32Array(directionCount).fill(1);
        this.dynamicVisibility = new Float32Array(directionCount).fill(1);
        this.visibility = new Float32Array(directionCount).fill(1);
        this.version = 0;
        this.dirty = true;
    }
}

class IBLShadowSystem {
    constructor(options = {}) {
        this.directionCount = Math.max(6, Math.floor(options.directionCount || 64));
        this.maxDistance = options.maxDistance === undefined ? 25 : Math.max(0, options.maxDistance);
        this.bias = options.bias === undefined ? 1e-3 : Math.max(0, options.bias);
        this.dynamicUpdateBudget = Math.max(1, Math.floor(options.dynamicUpdateBudget || 4));
        this.softness = Math.max(0, options.softness || 0);
        this.directions = fibonacciDirections(this.directionCount);
        this.probes = [];
        this.staticOccluders = [];
        this.dynamicOccluders = [];
        this.dynamicCursor = 0;
        this.raycaster = new Raycaster();
        this.stats = { rays: 0, staticBakes: 0, dynamicUpdates: 0 };
        this.isIBLShadowSystem = true;
    }
    addProbe(position) { const probe = new IBLShadowProbe(position, this.directionCount); this.probes.push(probe); return probe; }
    removeProbe(probe) { const index = this.probes.indexOf(probe); if (index >= 0) this.probes.splice(index, 1); return this; }
    setStaticOccluders(objects = []) { this.staticOccluders = Array.from(objects); for (const probe of this.probes) probe.dirty = true; return this; }
    setDynamicOccluders(objects = []) { this.dynamicOccluders = Array.from(objects); return this; }
    _trace(probe, occluders, output) {
        const origin = probe.position;
        for (let i = 0; i < this.directionCount; i++) {
            const direction = this.directions[i];
            this.raycaster.near = this.bias;
            this.raycaster.far = this.maxDistance;
            this.raycaster.set(origin, direction);
            const hits = this.raycaster.intersectObjects(occluders, true, []);
            const hit = hits.find(item => item.distance >= this.bias && item.distance <= this.maxDistance);
            if (!hit) output[i] = 1;
            else if (this.softness <= 0) output[i] = 0;
            else output[i] = Math.max(0, Math.min(1, hit.distance / this.softness));
            this.stats.rays++;
        }
    }
    _combine(probe) {
        for (let i = 0; i < this.directionCount; i++) probe.visibility[i] = Math.min(probe.staticVisibility[i], probe.dynamicVisibility[i]);
        probe.version++;
        probe.dirty = false;
    }
    bakeStatic() {
        for (const probe of this.probes) {
            this._trace(probe, this.staticOccluders, probe.staticVisibility);
            this._combine(probe);
        }
        this.stats.staticBakes++;
        return this;
    }
    updateDynamic(budget = this.dynamicUpdateBudget) {
        if (!this.probes.length) return 0;
        const count = Math.min(this.probes.length, Math.max(0, Math.floor(budget)));
        for (let i = 0; i < count; i++) {
            const probe = this.probes[this.dynamicCursor % this.probes.length];
            this.dynamicCursor = (this.dynamicCursor + 1) % this.probes.length;
            this._trace(probe, this.dynamicOccluders, probe.dynamicVisibility);
            this._combine(probe);
        }
        this.stats.dynamicUpdates += count;
        return count;
    }
    sample(probe, normal, options = {}) {
        if (!probe || probe.visibility.length !== this.directionCount) throw new TypeError("sample requires a probe owned by this IBLShadowSystem");
        const n = normal.clone ? normal.clone().normalize() : new Vector3(normal.x, normal.y, normal.z).normalize();
        let visible = 0, weight = 0;
        for (let i = 0; i < this.directionCount; i++) {
            const cosine = Math.max(0, n.dot(this.directions[i]));
            visible += probe.visibility[i] * cosine;
            weight += cosine;
        }
        const visibility = weight > 0 ? visible / weight : 1;
        const strength = options.strength === undefined ? 1 : Math.max(0, Math.min(1, options.strength));
        const minimum = options.minimum === undefined ? 0 : Math.max(0, Math.min(1, options.minimum));
        return Math.max(minimum, 1 - (1 - visibility) * strength);
    }
    applyToMaterial(probe, normal, material, options = {}) {
        if (!material) throw new TypeError("applyToMaterial requires a material");
        material.iblShadowVisibility = this.sample(probe, normal, options);
        return material;
    }
    invalidateStatic(probe = null) { if (probe) probe.dirty = true; else for (const item of this.probes) item.dirty = true; return this; }
    dispose() { this.probes.length = 0; this.staticOccluders.length = 0; this.dynamicOccluders.length = 0; return this; }
}

export { IBLShadowProbe, IBLShadowSystem, fibonacciDirections };
