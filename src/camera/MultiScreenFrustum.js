import { Matrix4, Quaternion, Vector3 } from "../math/index.js";
import { PerspectiveCamera } from "./PerspectiveCamera.js";

function multiScreenVector(value, fallback) { if (value && value.x !== undefined) return value.clone ? value.clone() : new Vector3(Number(value.x) || 0, Number(value.y) || 0, Number(value.z) || 0); if (value && value.length !== undefined) return new Vector3(Number(value[0]) || 0, Number(value[1]) || 0, Number(value[2]) || 0); return fallback ? fallback.clone() : new Vector3; }
function multiScreenAddScaled(origin, right, rightScale, up, upScale) { return origin.clone().addScaledVector(right, rightScale).addScaledVector(up, upScale); }

class MultiScreenFrustum {
    constructor(options = {}) {
        this.near = Math.max(1e-4, Number(options.near) || .1);
        this.far = Math.max(this.near + 1e-3, Number(options.far) || 2000);
        this.displays = new Map;
        this.eye = multiScreenVector(options.eye, new Vector3(0, 0, 1));
        this.stats = { frames: 0, views: 0, renders: 0, calibrations: 0 };
    }
    addDisplay(id, specification = {}) {
        if (id === undefined || id === null) throw new Error("MultiScreenFrustum display requires an id");
        if (this.displays.has(id)) throw new Error(`MultiScreenFrustum duplicate display ${id}`);
        let lowerLeft, lowerRight, upperLeft;
        if (specification.lowerLeft && specification.lowerRight && specification.upperLeft) { lowerLeft = multiScreenVector(specification.lowerLeft); lowerRight = multiScreenVector(specification.lowerRight); upperLeft = multiScreenVector(specification.upperLeft); }
        else {
            const center = multiScreenVector(specification.center), right = multiScreenVector(specification.right, new Vector3(1, 0, 0)).normalize(), up = multiScreenVector(specification.up, new Vector3(0, 1, 0)).normalize(), width = Number(specification.width) || 1, height = Number(specification.height) || 1;
            lowerLeft = multiScreenAddScaled(center, right, -width * .5, up, -height * .5); lowerRight = multiScreenAddScaled(center, right, width * .5, up, -height * .5); upperLeft = multiScreenAddScaled(center, right, -width * .5, up, height * .5);
        }
        const rightVector = lowerRight.clone().sub(lowerLeft), upVector = upperLeft.clone().sub(lowerLeft), width = rightVector.length(), height = upVector.length();
        if (!(width > 1e-6) || !(height > 1e-6)) throw new Error("MultiScreenFrustum display dimensions must be non-zero");
        const orthogonality = Math.abs(rightVector.clone().normalize().dot(upVector.clone().normalize()));
        if (orthogonality > (specification.orthogonalityTolerance === undefined ? .01 : specification.orthogonalityTolerance)) throw new Error("MultiScreenFrustum display axes must be approximately perpendicular");
        const bezel = specification.bezel || {}, vr = rightVector.clone().normalize(), vu = upVector.clone().normalize();
        lowerLeft.addScaledVector(vr, Number(bezel.left) || 0).addScaledVector(vu, Number(bezel.bottom) || 0);
        lowerRight.addScaledVector(vr, -(Number(bezel.right) || 0)).addScaledVector(vu, Number(bezel.bottom) || 0);
        upperLeft.addScaledVector(vr, Number(bezel.left) || 0).addScaledVector(vu, -(Number(bezel.top) || 0));
        const camera = specification.camera || new PerspectiveCamera(50, width / height, this.near, this.far);
        const record = { id, lowerLeft, lowerRight, upperLeft, viewport: Object.assign({ x: 0, y: 0, width: 1, height: 1 }, specification.viewport), camera, enabled: specification.enabled !== false, metadata: specification.metadata || null, bezel: Object.assign({ left: 0, right: 0, bottom: 0, top: 0 }, bezel), projection: null };
        this.displays.set(id, record); this.stats.calibrations++; return record;
    }
    removeDisplay(id) { return this.displays.delete(id); }
    getDisplay(id) { return this.displays.get(id) || null; }
    setDisplayEnabled(id, enabled = true) { const record = this.displays.get(id); if (!record) throw new Error(`Unknown multi-screen display ${id}`); record.enabled = enabled !== false; return this; }
    setEnabledDisplays(ids) { const selected = new Set(ids); for (const record of this.displays.values()) record.enabled = selected.has(record.id); return this; }
    setEye(eye) { this.eye.copy(multiScreenVector(eye)); return this; }
    configureWall(options = {}) {
        const rows = Math.max(1, options.rows | 0 || 1), columns = Math.max(1, options.columns | 0 || 1), width = Number(options.width) || 1, height = Number(options.height) || 1, gapX = options.gapX === undefined ? Number(options.gap) || 0 : Number(options.gapX) || 0, gapY = options.gapY === undefined ? Number(options.gap) || 0 : Number(options.gapY) || 0;
        const viewportWidth = Number(options.viewportWidth === undefined ? options.pixelWidth : options.viewportWidth) || width, viewportHeight = Number(options.viewportHeight === undefined ? options.pixelHeight : options.viewportHeight) || height, viewportGapX = Number(options.viewportGapX) || 0, viewportGapY = Number(options.viewportGapY) || 0, viewportX = Number(options.viewportX) || 0, viewportY = Number(options.viewportY) || 0;
        const origin = multiScreenVector(options.origin), right = multiScreenVector(options.right, new Vector3(1, 0, 0)).normalize(), up = multiScreenVector(options.up, new Vector3(0, 1, 0)).normalize(), prefix = options.prefix || "display";
        for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) { const lowerLeft = multiScreenAddScaled(origin, right, column * (width + gapX), up, row * (height + gapY)); this.addDisplay(`${prefix}-${row}-${column}`, { lowerLeft, lowerRight: lowerLeft.clone().addScaledVector(right, width), upperLeft: lowerLeft.clone().addScaledVector(up, height), viewport: { x: viewportX + column * (viewportWidth + viewportGapX), y: viewportY + row * (viewportHeight + viewportGapY), width: viewportWidth, height: viewportHeight }, bezel: options.bezel, metadata: { row, column } }); }
        return this;
    }
    calculate(record, eye = this.eye) {
        const pa = record.lowerLeft, pb = record.lowerRight, pc = record.upperLeft, vr = pb.clone().sub(pa).normalize(), vu = pc.clone().sub(pa).normalize(), vn = vr.clone().cross(vu).normalize();
        const va = pa.clone().sub(eye), vb = pb.clone().sub(eye), vc = pc.clone().sub(eye); const distance = -va.dot(vn);
        if (!(distance > 1e-6)) throw new Error(`Eye must remain in front of display ${record.id}`);
        const near = record.camera.near || this.near, far = record.camera.far || this.far, left = vr.dot(va) * near / distance, right = vr.dot(vb) * near / distance, bottom = vu.dot(va) * near / distance, top = vu.dot(vc) * near / distance;
        const projection = new Matrix4().set(2 * near / (right - left), 0, (right + left) / (right - left), 0, 0, 2 * near / (top - bottom), (top + bottom) / (top - bottom), 0, 0, 0, -(far + near) / (far - near), -2 * far * near / (far - near), 0, 0, -1, 0);
        const rotation = new Matrix4().makeBasis(vr, vu, vn), quaternion = new Quaternion().setFromRotationMatrix(rotation);
        return { left, right, bottom, top, near, far, distance, vr, vu, vn, projection, quaternion };
    }
    update(eye) {
        if (eye) this.setEye(eye);
        const views = [];
        for (const record of this.displays.values()) {
            if (!record.enabled) continue;
            const result = this.calculate(record, this.eye); record.projection = result; record.camera.position.copy(this.eye); record.camera.quaternion.copy(result.quaternion); record.camera.rotation.setFromQuaternion(record.camera.quaternion, record.camera.rotation.order); record.camera.projectionMatrix.copy(result.projection); record.camera.projectionMatrixInverse.copy(result.projection).invert(); record.camera.updateMatrixWorld(true); views.push(record);
        }
        this.stats.frames++; this.stats.views += views.length; return views;
    }
    render(renderer, scene, eye, options = {}) {
        const views = this.update(eye), renderView = options.renderView;
        if (renderer.setScissorTest) renderer.setScissorTest(true);
        for (const record of views) { const viewport = record.viewport; if (renderer.setViewport) renderer.setViewport(viewport.x, viewport.y, viewport.width, viewport.height); if (renderer.setScissor) renderer.setScissor(viewport.x, viewport.y, viewport.width, viewport.height); if (renderView) renderView(renderer, scene, record.camera, record); else renderer.render(scene, record.camera); this.stats.renders++; }
        if (renderer.setScissorTest) renderer.setScissorTest(false);
        return views;
    }
    getViews() { return Array.from(this.displays.values()); }
    calibration() { return { near: this.near, far: this.far, eye: this.eye.toArray([]), displays: this.getViews().map(record => ({ id: record.id, lowerLeft: record.lowerLeft.toArray([]), lowerRight: record.lowerRight.toArray([]), upperLeft: record.upperLeft.toArray([]), viewport: Object.assign({}, record.viewport), bezel: Object.assign({}, record.bezel), enabled: record.enabled, metadata: record.metadata })) }; }
    restore(calibration) { this.displays.clear(); this.near = calibration.near; this.far = calibration.far; this.setEye(calibration.eye); for (const display of calibration.displays || []) { const record = this.addDisplay(display.id, Object.assign({}, display, { bezel: null })); record.bezel = Object.assign({}, display.bezel); } return this; }
    report() { return { displays: this.displays.size, enabled: this.getViews().filter(record => record.enabled).length, eye: this.eye.toArray([]), stats: Object.assign({}, this.stats), limitations: "Sequential multi-display camera and viewport orchestration. Cross-device frame lock, swap synchronization, network transport, and hardware calibration remain external." }; }
}

export { MultiScreenFrustum };
