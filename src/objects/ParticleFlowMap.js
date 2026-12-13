import { Vector2, Vector3 } from "../math/index.js";

class ParticleFlowMap {
    constructor(options = {}) {
        this.width = Math.max(1, options.width | 0 || options.texture?.image?.width | 0 || 1);
        this.height = Math.max(1, options.height | 0 || options.texture?.image?.height | 0 || 1);
        this.data = options.data || options.texture?.image?.data || new Float32Array(this.width * this.height * 2);
        this.channels = Math.max(2, options.channels | 0 || (this.data.length / (this.width * this.height) | 0) || 2);
        if (this.data.length < this.width * this.height * this.channels) throw new RangeError("flow-map data is smaller than width * height * channels");
        this.boundsMin = options.boundsMin?.clone ? options.boundsMin.clone() : new Vector2(options.boundsMin?.x ?? -1, options.boundsMin?.y ?? -1);
        this.boundsMax = options.boundsMax?.clone ? options.boundsMax.clone() : new Vector2(options.boundsMax?.x ?? 1, options.boundsMax?.y ?? 1);
        if (this.boundsMax.x === this.boundsMin.x || this.boundsMax.y === this.boundsMin.y) throw new RangeError("flow-map bounds must have non-zero area");
        this.strength = Number.isFinite(options.strength) ? options.strength : 1;
        this.encoding = options.encoding || (this.data instanceof Uint8Array || this.data instanceof Uint8ClampedArray ? "unorm" : "signed");
        this.wrap = options.wrap || "clamp";
        this.axis = options.axis || "xz";
        this.verticalChannel = options.verticalChannel === undefined ? -1 : options.verticalChannel | 0;
        this.isParticleFlowMap = true;
    }
    _coordinate(value, minimum, maximum) {
        let coordinate = (value - minimum) / (maximum - minimum);
        if (this.wrap === "repeat") coordinate = coordinate - Math.floor(coordinate);
        return Math.max(0, Math.min(1, coordinate));
    }
    _component(x, y, channel) {
        const value = this.data[(y * this.width + x) * this.channels + channel] ?? 0;
        return this.encoding === "unorm" ? value / 255 * 2 - 1 : value;
    }
    sample(position, target = new Vector3()) {
        const a = this.axis === "xy" ? position.x : position.x;
        const b = this.axis === "xy" ? position.y : position.z;
        const u = this._coordinate(a, this.boundsMin.x, this.boundsMax.x) * (this.width - 1);
        const v = this._coordinate(b, this.boundsMin.y, this.boundsMax.y) * (this.height - 1);
        const x0 = Math.floor(u), y0 = Math.floor(v), x1 = Math.min(this.width - 1, x0 + 1), y1 = Math.min(this.height - 1, y0 + 1);
        const tx = u - x0, ty = v - y0;
        const interpolate = channel => {
            const top = this._component(x0, y0, channel) * (1 - tx) + this._component(x1, y0, channel) * tx;
            const bottom = this._component(x0, y1, channel) * (1 - tx) + this._component(x1, y1, channel) * tx;
            return (top * (1 - ty) + bottom * ty) * this.strength;
        };
        const first = interpolate(0), second = interpolate(1);
        const vertical = this.verticalChannel >= 0 && this.verticalChannel < this.channels ? interpolate(this.verticalChannel) : 0;
        return this.axis === "xy" ? target.set(first, second, vertical) : target.set(first, vertical, second);
    }
    apply(particle, delta, options = {}) {
        if (!particle || !particle.position || !particle.velocity) return particle;
        const flow = this.sample(particle.position, options.target || new Vector3());
        const mode = options.mode || "acceleration";
        const influence = Number.isFinite(options.influence) ? options.influence : 1;
        if (mode === "velocity") particle.velocity.copy(flow).multiplyScalar(influence);
        else if (mode === "blend") particle.velocity.lerp(flow, Math.max(0, Math.min(1, influence * delta)));
        else particle.velocity.addScaledVector(flow, influence * delta);
        return particle;
    }
}

export { ParticleFlowMap };
