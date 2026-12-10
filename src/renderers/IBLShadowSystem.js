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
        this.temporalBlend = options.temporalBlend === undefined ? 1 : Math.max(0, Math.min(1, options.temporalBlend));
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
    _trace(probe, occluders, output, blend = 1) {
        const origin = probe.position;
        for (let i = 0; i < this.directionCount; i++) {
            const direction = this.directions[i];
            this.raycaster.near = this.bias;
            this.raycaster.far = this.maxDistance;
            this.raycaster.set(origin, direction);
            const hits = this.raycaster.intersectObjects(occluders, true, []);
            const hit = hits.find(item => item.distance >= this.bias && item.distance <= this.maxDistance);
            let visibility;
            if (!hit) visibility = 1;
            else if (this.softness <= 0) visibility = 0;
            else visibility = Math.max(0, Math.min(1, hit.distance / this.softness));
            output[i] += (visibility - output[i]) * blend;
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
            this._trace(probe, this.dynamicOccluders, probe.dynamicVisibility, this.temporalBlend);
            this._combine(probe);
        }
        this.stats.dynamicUpdates += count;
        return count;
    }
    async updateDynamicGPU(rayQuery, budget = this.dynamicUpdateBudget) {
        if (!rayQuery || typeof rayQuery.trace !== "function") throw new TypeError("updateDynamicGPU requires a ray-query provider with trace()");
        if (!this.probes.length) return 0;
        const count = Math.min(this.probes.length, Math.max(0, Math.floor(budget)));
        const origins = new Float32Array(count * this.directionCount * 3);
        const directions = new Float32Array(origins.length);
        const selected = [];
        for (let probeIndex = 0; probeIndex < count; probeIndex++) {
            const probe = this.probes[this.dynamicCursor % this.probes.length];
            this.dynamicCursor = (this.dynamicCursor + 1) % this.probes.length;
            selected.push(probe);
            for (let directionIndex = 0; directionIndex < this.directionCount; directionIndex++) {
                const offset = (probeIndex * this.directionCount + directionIndex) * 3;
                origins[offset] = probe.position.x; origins[offset + 1] = probe.position.y; origins[offset + 2] = probe.position.z;
                const direction = this.directions[directionIndex];
                directions[offset] = direction.x; directions[offset + 1] = direction.y; directions[offset + 2] = direction.z;
            }
        }
        const distances = await rayQuery.trace(origins, directions, count * this.directionCount, { near: this.bias, far: this.maxDistance });
        if (!distances || distances.length < count * this.directionCount) throw new Error("ray-query provider returned too few distances");
        for (let probeIndex = 0; probeIndex < count; probeIndex++) {
            const probe = selected[probeIndex];
            for (let directionIndex = 0; directionIndex < this.directionCount; directionIndex++) {
                const distance = Number(distances[probeIndex * this.directionCount + directionIndex]);
                const visibility = !Number.isFinite(distance) || distance < 0 || distance > this.maxDistance ? 1 : this.softness <= 0 ? 0 : Math.max(0, Math.min(1, distance / this.softness));
                probe.dynamicVisibility[directionIndex] += (visibility - probe.dynamicVisibility[directionIndex]) * this.temporalBlend;
            }
            this._combine(probe);
        }
        this.stats.rays += count * this.directionCount;
        this.stats.dynamicUpdates += count;
        return count;
    }
    samplePosition(position, normal, options = {}) {
        if (!this.probes.length) return 1;
        const probeCount = Math.max(1, Math.min(this.probes.length, Math.floor(options.probeCount || 4)));
        const nearest = this.probes.map(probe => ({ probe, distanceSq: probe.position.distanceToSquared(position) })).sort((a, b) => a.distanceSq - b.distanceSq).slice(0, probeCount);
        if (nearest[0].distanceSq <= 1e-12) return this.sample(nearest[0].probe, normal, options);
        let value = 0, weight = 0;
        for (const item of nearest) { const itemWeight = 1 / Math.max(1e-12, item.distanceSq); value += this.sample(item.probe, normal, options) * itemWeight; weight += itemWeight; }
        return value / weight;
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
