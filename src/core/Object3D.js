import { Box3 } from "../math/Box3.js";
import { Euler } from "../math/Euler.js";
import { Matrix4 } from "../math/Matrix4.js";
import { Quaternion } from "../math/Quaternion.js";
import { Vector3 } from "../math/Vector3.js";
import { RenderLayers } from "./RenderLayers.js";

import { faoxomidnext } from "./faoxomidnext.js";

function objectRotationChanged(rotation) {
    var object = rotation && rotation._object3D;
    if (!object) return;
    if (!object._syncingRotation) {
        object._syncingRotation = true;
        object.quaternion.setFromEuler(object.rotation);
        object._syncingRotation = false;
    }
    object._rotationSnapshotX = object.rotation.x;
    object._rotationSnapshotY = object.rotation.y;
    object._rotationSnapshotZ = object.rotation.z;
    object._rotationSnapshotOrder = object.rotation.order;
    object.matrixWorldNeedsUpdate = true;
}

function objectQuaternionChanged(quaternion) {
    var object = quaternion && quaternion._object3D;
    if (!object) return;
    if (!object._syncingRotation) {
        object._syncingRotation = true;
        object.rotation.setFromQuaternion(object.quaternion, object.rotation.order);
        object._syncingRotation = false;
    }
    object.matrixWorldNeedsUpdate = true;
}

class Object3D {
    constructor() {
        this.id = faoxomidnext();
        this.uuid = String(this.id);
        this.name = "";
        this.type = "Object3D";
        this.parent = null;
        this.children = [];
        this._hierarchyVersion = 0;
        this.position = new Vector3;
        this.rotation = new Euler(0, 0, 0, "XYZ");
        this.quaternion = new Quaternion;
        this.scale = new Vector3(1, 1, 1);
        this.matrix = new Matrix4;
        this.matrixWorld = new Matrix4;
        this.matrixWorldNeedsUpdate = true;
        this.matrixAutoUpdate = true;
        this.visible = true;
        this.renderLayers = new RenderLayers;
        this.castShadow = false;
        this.receiveShadow = false;
        this.renderOrder = 0;
        this.userData = {};
        this._listeners = {};
        this._syncingRotation = false;
        this._rotationSnapshotX = 0;
        this._rotationSnapshotY = 0;
        this._rotationSnapshotZ = 0;
        this._rotationSnapshotOrder = "XYZ";
        this._transformVersion = 0;
        this._transformSnapshotPX = 0;
        this._transformSnapshotPY = 0;
        this._transformSnapshotPZ = 0;
        this._transformSnapshotQX = 0;
        this._transformSnapshotQY = 0;
        this._transformSnapshotQZ = 0;
        this._transformSnapshotQW = 1;
        this._transformSnapshotSX = 1;
        this._transformSnapshotSY = 1;
        this._transformSnapshotSZ = 1;
        this.rotation._object3D = this;
        this.quaternion._object3D = this;
        this.rotation.onChange = objectRotationChanged;
        this.quaternion.onChange = objectQuaternionChanged;
    }
    setRotation(zadba, zadbb, zadbc, zadbd) {
        this.rotation.set(zadba, zadbb, zadbc, zadbd);
        return this;
    }
    freezeTransform() {
        this.updateMatrixWorld(true);
        this.matrixAutoUpdate = false;
        this.userData.static = true;
        return this;
    }
    unfreezeTransform() {
        this.matrixAutoUpdate = true;
        this.userData.static = false;
        this.matrixWorldNeedsUpdate = true;
        return this;
    }
    markHierarchyChanged() {
        var root = this;
        while (root.parent) root = root.parent;
        root._hierarchyVersion++;
        return this;
    }
    add() {
        var changed = false;
        for (var zadba = 0; zadba < arguments.length; zadba++) {
            var zadbb = arguments[zadba];
            if (!zadbb || zadbb === this) continue;
            if (zadbb.parent) zadbb.parent.remove(zadbb);
            zadbb.parent = this;
            this.children.push(zadbb);
            changed = true;
        }
        if (changed) this.markHierarchyChanged();
        return this;
    }
    addMany(zadba) {
        if (!zadba) return this;
        for (var zadbb = 0; zadbb < zadba.length; zadbb++) this.add(zadba[zadbb]);
        return this;
    }
    remove() {
        var changed = false;
        for (var zadba = 0; zadba < arguments.length; zadba++) {
            var zadbb = arguments[zadba];
            var zadbc = this.children.indexOf(zadbb);
            if (zadbc !== -1) {
                zadbb.parent = null;
                this.children.splice(zadbc, 1);
                changed = true;
            }
        }
        if (changed) this.markHierarchyChanged();
        return this;
    }
    removeMany(zadba) {
        if (!zadba) return this;
        for (var zadbb = 0; zadbb < zadba.length; zadbb++) this.remove(zadba[zadbb]);
        return this;
    }
    touchesFrustum(zadba) {
        if (!zadba || !zadba.intersectsBox) return false;
        this.updateMatrixWorld(true);
        var zadbb = (new Box3).makeEmpty();
        var zadbc = function(zadba) {
            if (zadba.geometry && zadba.geometry.attributes && zadba.geometry.attributes.position) {
                if (!zadba.geometry.boundingBox) zadba.geometry.computeBoundingBox();
                if (zadba.geometry.boundingBox && !zadba.geometry.boundingBox.isEmpty()) zadbb.union(zadba.geometry.boundingBox.clone().applyMatrix4(zadba.matrixWorld));
            }
            for (var zadbd = 0; zadbd < zadba.children.length; zadbd++) zadbc(zadba.children[zadbd]);
        };
        zadbc(this);
        if (zadbb.isEmpty()) return false;
        return zadba.intersectsBox(zadbb);
    }
    release() {
        this.traverse(function(zadba) {
            if (zadba.geometry && zadba.geometry.dispose) zadba.geometry.dispose();
            var zadbb = zadba.material;
            if (!zadbb) return;
            var zadbc = Array.isArray(zadbb) ? zadbb : [ zadbb ];
            for (var zadbd = 0; zadbd < zadbc.length; zadbd++) if (zadbc[zadbd] && zadbc[zadbd].dispose) zadbc[zadbd].dispose();
        });
        return this;
    }
    attach(zadba) {
        if (zadba.parent) zadba.parent.remove(zadba);
        var zadbb = this.matrixWorld.clone().invert();
        zadba.applyMatrix4(zadbb);
        this.add(zadba);
        return this;
    }
    applyMatrix4(zadba) {
        this.matrix.premultiply(zadba);
        this.matrix.decompose(this.position, this.quaternion, this.scale);
        this.rotation.setFromQuaternion(this.quaternion, this.rotation.order);
        this.matrixWorldNeedsUpdate = true;
        return this;
    }
    rotateOnAxis(zadba, zadbb) {
        var q = this.quaternion, half = zadbb * .5, s = Math.sin(half), bx = zadba.x * s, by = zadba.y * s, bz = zadba.z * s, bw = Math.cos(half), x = q.x, y = q.y, z = q.z, w = q.w;
        q.set(x * bw + w * bx + y * bz - z * by, y * bw + w * by + z * bx - x * bz, z * bw + w * bz + x * by - y * bx, w * bw - x * bx - y * by - z * bz); return this;
    }
    rotateX(zadba) {
        var q = this.quaternion, half = zadba * .5, s = Math.sin(half), c = Math.cos(half), x = q.x, y = q.y, z = q.z, w = q.w;
        q.set(w * s + x * c, y * c + z * s, z * c - y * s, w * c - x * s); return this;
    }
    rotateY(zadba) {
        var q = this.quaternion, half = zadba * .5, s = Math.sin(half), c = Math.cos(half), x = q.x, y = q.y, z = q.z, w = q.w;
        q.set(x * c - z * s, w * s + y * c, z * c + x * s, w * c - y * s); return this;
    }
    rotateZ(zadba) {
        var q = this.quaternion, half = zadba * .5, s = Math.sin(half), c = Math.cos(half), x = q.x, y = q.y, z = q.z, w = q.w;
        q.set(x * c + y * s, y * c - x * s, w * s + z * c, w * c - z * s); return this;
    }
    translateOnAxis(zadba, zadbb) {
        var q = this.quaternion, ax = zadba.x, ay = zadba.y, az = zadba.z, qx = q.x, qy = q.y, qz = q.z, qw = q.w;
        var ix = qw * ax + qy * az - qz * ay, iy = qw * ay + qz * ax - qx * az, iz = qw * az + qx * ay - qy * ax, iw = -qx * ax - qy * ay - qz * az, p = this.position;
        p.x += (ix * qw + iw * -qx + iy * -qz - iz * -qy) * zadbb; p.y += (iy * qw + iw * -qy + iz * -qx - ix * -qz) * zadbb; p.z += (iz * qw + iw * -qz + ix * -qy - iy * -qx) * zadbb;
        this.matrixWorldNeedsUpdate = true; return this;
    }
    translateX(zadba) {
        var q = this.quaternion, x = q.x, y = q.y, z = q.z, w = q.w, p = this.position;
        p.x += (w * w + x * x - y * y - z * z) * zadba; p.y += 2 * (x * y + w * z) * zadba; p.z += 2 * (x * z - w * y) * zadba; this.matrixWorldNeedsUpdate = true; return this;
    }
    translateY(zadba) {
        var q = this.quaternion, x = q.x, y = q.y, z = q.z, w = q.w, p = this.position;
        p.x += 2 * (x * y - w * z) * zadba; p.y += (w * w - x * x + y * y - z * z) * zadba; p.z += 2 * (y * z + w * x) * zadba; this.matrixWorldNeedsUpdate = true; return this;
    }
    translateZ(zadba) {
        var q = this.quaternion, x = q.x, y = q.y, z = q.z, w = q.w, p = this.position;
        p.x += 2 * (x * z + w * y) * zadba; p.y += 2 * (y * z - w * x) * zadba; p.z += (w * w - x * x - y * y + z * z) * zadba; this.matrixWorldNeedsUpdate = true; return this;
    }
    lookAt(zadba, zadbb, zadbc) {
        var zadbd;
        if (zadba !== undefined && typeof zadba === "number") {
            zadbd = new Vector3(zadba, zadbb !== undefined ? zadbb : 0, zadbc !== undefined ? zadbc : 0);
        } else if (zadba && zadba.x !== undefined) {
            zadbd = zadba;
        } else if (zadba && zadba.elements) {
            zadbd = (new Vector3).setFromMatrixPosition(zadba);
        } else {
            zadbd = new Vector3;
        }
        this.updateMatrixWorld(true);
        var zadbe = (new Vector3).setFromMatrixPosition(this.matrixWorld);
        var zadbf = (new Vector3).subVectors(zadbd, zadbe);
        if (zadbf.lengthSq() > 1e-8) {
            if (this.isCamera) this.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), zadbf.normalize()); else this.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), zadbf.negate().normalize());
            if (this.parent && this.parent.matrixWorld) {
                var zadbg = (new Quaternion).setFromRotationMatrix(this.parent.matrixWorld).invert();
                this.quaternion.premultiply(zadbg);
            }
            this.rotation.setFromQuaternion(this.quaternion, this.rotation ? this.rotation.order : "XYZ");
        }
        return this;
    }
    getWorldPosition(zadba) {
        this.updateMatrixWorld(true);
        return (zadba || new Vector3).setFromMatrixPosition(this.matrixWorld);
    }
    getWorldQuaternion(zadba) {
        this.updateMatrixWorld(true);
        return (zadba || new Quaternion).setFromRotationMatrix(this.matrixWorld);
    }
    getWorldScale(zadba) {
        this.updateMatrixWorld(true);
        return (zadba || new Vector3).setFromMatrixScale ? zadba.setFromMatrixScale(this.matrixWorld) : this.matrixWorld.decompose(new Vector3, new Quaternion, zadba || new Vector3);
    }
    localToWorld(zadba) {
        this.updateMatrixWorld(true);
        return zadba.applyMatrix4(this.matrixWorld);
    }
    worldToLocal(zadba) {
        this.updateMatrixWorld(true);
        return zadba.applyMatrix4(this.matrixWorld.clone().invert());
    }
    updateWorldMatrix(zadba, zadbb) {
        if (zadba && this.parent) this.parent.updateWorldMatrix(true, false);
        if (this.matrixAutoUpdate) this.updateMatrix();
        if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); else this.matrixWorld.copy(this.matrix);
        this.matrixWorldNeedsUpdate = false;
        if (zadbb) for (var zadbc = 0; zadbc < this.children.length; zadbc++) this.children[zadbc].updateWorldMatrix(false, true);
        return this;
    }
    raycast() {
        return null;
    }
    updateMatrix() {
        var zadba = this.rotation.x !== this._rotationSnapshotX || this.rotation.y !== this._rotationSnapshotY || this.rotation.z !== this._rotationSnapshotZ || this.rotation.order !== this._rotationSnapshotOrder;
        if (zadba) {
            this._syncingRotation = true;
            this.quaternion.setFromEuler(this.rotation);
            this._syncingRotation = false;
            this._rotationSnapshotX = this.rotation.x;
            this._rotationSnapshotY = this.rotation.y;
            this._rotationSnapshotZ = this.rotation.z;
            this._rotationSnapshotOrder = this.rotation.order;
        }
        var zadbb = this.position, zadbc = this.quaternion, zadbd = this.scale;
        var zadbe = zadba || zadbb.x !== this._transformSnapshotPX || zadbb.y !== this._transformSnapshotPY || zadbb.z !== this._transformSnapshotPZ || zadbc.x !== this._transformSnapshotQX || zadbc.y !== this._transformSnapshotQY || zadbc.z !== this._transformSnapshotQZ || zadbc.w !== this._transformSnapshotQW || zadbd.x !== this._transformSnapshotSX || zadbd.y !== this._transformSnapshotSY || zadbd.z !== this._transformSnapshotSZ;
        if (zadbe) {
            this.matrix.compose(zadbb, zadbc, zadbd);
            this._transformSnapshotPX = zadbb.x;
            this._transformSnapshotPY = zadbb.y;
            this._transformSnapshotPZ = zadbb.z;
            this._transformSnapshotQX = zadbc.x;
            this._transformSnapshotQY = zadbc.y;
            this._transformSnapshotQZ = zadbc.z;
            this._transformSnapshotQW = zadbc.w;
            this._transformSnapshotSX = zadbd.x;
            this._transformSnapshotSY = zadbd.y;
            this._transformSnapshotSZ = zadbd.z;
            this._transformVersion++;
            this.matrixWorldNeedsUpdate = true;
        }
        return this;
    }
    updateMatrixWorld(zadba) {
        if (this.matrixAutoUpdate) this.updateMatrix();
        if (this.matrixWorldNeedsUpdate || zadba) {
            if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); else this.matrixWorld.copy(this.matrix);
            this.matrixWorldNeedsUpdate = false;
            zadba = true;
        }
        for (var zadbb = 0; zadbb < this.children.length; zadbb++) this.children[zadbb].updateMatrixWorld(zadba);
        return this;
    }
    traverse(zadba) {
        zadba(this);
        for (var zadbb = 0; zadbb < this.children.length; zadbb++) this.children[zadbb].traverse(zadba);
    }
    traverseVisible(zadba) {
        if (!this.visible) return;
        zadba(this);
        for (var zadbb = 0; zadbb < this.children.length; zadbb++) this.children[zadbb].traverseVisible(zadba);
    }
    getObjectById(zadba) {
        if (this.id === zadba) return this;
        for (var zadbb = 0; zadbb < this.children.length; zadbb++) {
            var zadbc = this.children[zadbb].getObjectById(zadba);
            if (zadbc) return zadbc;
        }
        return undefined;
    }
    getObjectByName(zadba) {
        if (this.name === zadba) return this;
        for (var zadbb = 0; zadbb < this.children.length; zadbb++) {
            var zadbc = this.children[zadbb].getObjectByName(zadba);
            if (zadbc) return zadbc;
        }
        return undefined;
    }
    setMaterialVariant(zadba) {
        var zadbb = 0;
        this.traverse(function(zadbc) {
            if (zadbc.isMesh && zadbc.setMaterialVariant && zadbc.setMaterialVariant(zadba)) zadbb++;
        });
        return zadbb;
    }
    getAvailableMaterialVariants() {
        var zadba = {};
        this.traverse(function(zadbb) {
            if (zadbb.isMesh && zadbb.getAvailableMaterialVariants) {
                var zadbc = zadbb.getAvailableMaterialVariants();
                for (var zadbd = 0; zadbd < zadbc.length; zadbd++) zadba[zadbc[zadbd]] = true;
            }
        });
        return Object.keys(zadba);
    }
    clone(zadba) {
        var zadbb = new Object3D;
        zadbb.name = this.name;
        zadbb.position.copy(this.position);
        zadbb.quaternion.copy(this.quaternion);
        zadbb.scale.copy(this.scale);
        zadbb.visible = this.visible;
        zadbb.userData = JSON.parse(JSON.stringify(this.userData || {}));
        if (zadba !== false) for (var zadbc = 0; zadbc < this.children.length; zadbc++) zadbb.add(this.children[zadbc].clone(true));
        return zadbb;
    }
    addEventListener(zadba, zadbb) {
        if (!zadba || typeof zadbb !== "function") return this;
        (this._listeners[zadba] || (this._listeners[zadba] = [])).push(zadbb);
        return this;
    }
    removeEventListener(zadba, zadbb) {
        var zadbc = this._listeners[zadba];
        if (!zadbc) return this;
        var zadbd = zadbc.indexOf(zadbb);
        if (zadbd >= 0) zadbc.splice(zadbd, 1);
        return this;
    }
    dispatchEvent(zadba) {
        if (!zadba || !zadba.type) return this;
        var zadbb = this._listeners[zadba.type];
        if (!zadbb) return this;
        zadba.target = zadba.target || this;
        for (var zadbc = 0; zadbc < zadbb.length; zadbc++) zadbb[zadbc].call(this, zadba);
        return this;
    }
    destroy() {
        while (this.children.length) this.children.pop().destroy();
        if (this.parent) this.parent.remove(this);
        this.userData = {};
        this._listeners = {};
    }
}

Object3D.prototype.getWorldDirection = function(zadba) {
    this.updateMatrixWorld(true);
    return (zadba || new Vector3).set(0, 0, -1).transformDirection(this.matrixWorld);
};

Object3D.prototype.removeFromParent = function() {
    return this.parent ? this.parent.remove(this) : this;
};

Object3D.prototype.clear = function() {
    return this.remove.apply(this, this.children.slice());
};

Object3D.prototype.traverseAncestors = function(zadba) {
    if (this.parent) {
        zadba(this.parent);
        this.parent.traverseAncestors(zadba);
    }
    return this;
};

Object3D.prototype.getObjectByProperty = function(zadba, zadbb) {
    if (this[zadba] === zadbb) return this;
    for (var zadbc = 0; zadbc < this.children.length; zadbc++) {
        var zadbd = this.children[zadbc].getObjectByProperty(zadba, zadbb);
        if (zadbd) return zadbd;
    }
    return undefined;
};

Object3D.prototype.isObject3D = true;

export { Object3D };
