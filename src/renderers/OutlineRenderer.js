import { Scene } from "../scenes/index.js";
import { EdgeOutlineGeometry } from "../geometries/index.js";
import { LineBasicMaterial } from "../materials/index.js";
import { LineSegments, Mesh } from "../objects/index.js";

class OutlineRenderer {
    constructor(renderer, options = {}) {
        if (!renderer || typeof renderer.render !== "function") throw new TypeError("OutlineRenderer requires a renderer");
        this.renderer = renderer;
        this.thresholdAngle = options.thresholdAngle === undefined ? 1 : options.thresholdAngle;
        this.includeInvisible = options.includeInvisible === true;
        this.material = options.material || new LineBasicMaterial({
            color: options.color === undefined ? 0x000000 : options.color,
            opacity: options.opacity === undefined ? 1 : options.opacity,
            transparent: options.opacity !== undefined && options.opacity < 1,
            depthTest: options.depthTest !== false,
            depthWrite: false,
            linewidth: options.linewidth || 1
        });
        this.scene = new Scene();
        this.scene.matrixAutoUpdate = false;
        this.cache = typeof WeakMap !== "undefined" ? new WeakMap() : null;
        this.disposed = false;
        this.stats = { frames: 0, objects: 0, geometries: 0 };
    }
    geometryFor(geometry) {
        if (!geometry) return null;
        let records = this.cache && this.cache.get(geometry);
        if (!records) {
            records = new Map();
            if (this.cache) this.cache.set(geometry, records);
        }
        const key = String(this.thresholdAngle);
        let outline = records.get(key);
        if (!outline) {
            outline = new EdgeOutlineGeometry(geometry, this.thresholdAngle);
            records.set(key, outline);
            this.stats.geometries++;
        }
        return outline;
    }
    collect(objects) {
        const roots = Array.isArray(objects) ? objects : objects ? [objects] : [];
        const selected = [];
        const visit = object => {
            if (!object || (!this.includeInvisible && object.visible === false)) return;
            if (object instanceof Mesh && object.geometry) selected.push(object);
            for (const child of object.children || []) visit(child);
        };
        for (const root of roots) visit(root);
        return selected;
    }
    render(scene, camera, objects = scene) {
        if (this.disposed) throw new Error("OutlineRenderer is disposed");
        if (!camera) throw new TypeError("OutlineRenderer requires a camera");
        if (scene && scene.updateMatrixWorld) scene.updateMatrixWorld(false);
        this.scene.children.length = 0;
        const selected = this.collect(objects);
        for (const object of selected) {
            const geometry = this.geometryFor(object.geometry);
            if (!geometry || !geometry.attributes.position || geometry.attributes.position.count === 0) continue;
            const line = new LineSegments(geometry, this.material);
            line.name = object.name ? object.name + ":outline" : "outline";
            line.matrixAutoUpdate = false;
            line.matrix.copy(object.matrixWorld);
            line.matrixWorld.copy(object.matrixWorld);
            line.frustumCulled = object.frustumCulled;
            this.scene.add(line);
        }
        const autoClear = this.renderer.autoClear;
        this.renderer.autoClear = false;
        try { this.renderer.render(this.scene, camera); } finally { this.renderer.autoClear = autoClear; }
        this.stats.frames++;
        this.stats.objects = selected.length;
        return this;
    }
    invalidate(geometry) {
        if (!geometry || !this.cache) return this;
        const records = this.cache.get(geometry);
        if (records) for (const outline of records.values()) if (outline.dispose) outline.dispose();
        this.cache.delete(geometry);
        return this;
    }
    dispose() {
        if (this.disposed) return this;
        this.disposed = true;
        this.scene.children.length = 0;
        if (this.material && this.material.dispose) this.material.dispose();
        this.cache = null;
        return this;
    }
}

export { OutlineRenderer };
