import { faoxomfbxnumber, faoxomfbxproperty } from "../core/index.js";
import { Euler, Matrix4, Quaternion, Vector3 } from "../math/index.js";

const FBX_ROTATION_ORDERS = ["XYZ", "XZY", "YZX", "YXZ", "ZXY", "ZYX"];
const radians = value => faoxomfbxnumber(value) * Math.PI / 180;
const vector = (node, name, fallback) => {
    const value = faoxomfbxproperty(node, name, fallback);
    return new Vector3(faoxomfbxnumber(value[0]), faoxomfbxnumber(value[1]), faoxomfbxnumber(value[2]));
};
const translation = value => new Matrix4().makeTranslation(value.x, value.y, value.z);
const rotation = (value, order, inverse = false) => {
    const quaternion = new Quaternion().setFromEuler(new Euler(radians(value.x), radians(value.y), radians(value.z), order));
    if (inverse) quaternion.invert();
    return new Matrix4().makeRotationFromQuaternion(quaternion);
};

function fbxRotationOrder(node) {
    const value = faoxomfbxproperty(node, "RotationOrder", [0]);
    return FBX_ROTATION_ORDERS[Math.max(0, Math.min(5, faoxomfbxnumber(value[0]) | 0))] || "XYZ";
}

function fbxLocalTransform(node, target = new Matrix4()) {
    const order = fbxRotationOrder(node);
    const t = vector(node, "Lcl Translation", [0, 0, 0]);
    const r = vector(node, "Lcl Rotation", [0, 0, 0]);
    const s = vector(node, "Lcl Scaling", [1, 1, 1]);
    if (s.x === 0) s.x = 1; if (s.y === 0) s.y = 1; if (s.z === 0) s.z = 1;
    const ro = vector(node, "RotationOffset", [0, 0, 0]);
    const rp = vector(node, "RotationPivot", [0, 0, 0]);
    const pre = vector(node, "PreRotation", [0, 0, 0]);
    const post = vector(node, "PostRotation", [0, 0, 0]);
    const so = vector(node, "ScalingOffset", [0, 0, 0]);
    const sp = vector(node, "ScalingPivot", [0, 0, 0]);
    target.identity();
    target.multiply(translation(t));
    target.multiply(translation(ro));
    target.multiply(translation(rp));
    target.multiply(rotation(pre, order));
    target.multiply(rotation(r, order));
    target.multiply(rotation(post, order, true));
    target.multiply(translation(rp.clone().multiplyScalar(-1)));
    target.multiply(translation(so));
    target.multiply(translation(sp));
    target.multiply(new Matrix4().makeScale(s.x, s.y, s.z));
    target.multiply(translation(sp.clone().multiplyScalar(-1)));
    return target;
}

function applyFBXTransform(node, object) {
    const matrix = fbxLocalTransform(node);
    matrix.decompose(object.position, object.quaternion, object.scale);
    object.rotation.setFromQuaternion(object.quaternion, fbxRotationOrder(node));
    object.userData.fbxTransform = { matrix: matrix.elements.slice(), rotationOrder: fbxRotationOrder(node) };
    return object;
}

function fbxGeometricTransform(node, target = new Matrix4()) {
    const order = fbxRotationOrder(node);
    const t = vector(node, "GeometricTranslation", [0, 0, 0]);
    const r = vector(node, "GeometricRotation", [0, 0, 0]);
    const s = vector(node, "GeometricScaling", [1, 1, 1]);
    return target.compose(t, new Quaternion().setFromEuler(new Euler(radians(r.x), radians(r.y), radians(r.z), order)), s);
}

export { FBX_ROTATION_ORDERS, fbxRotationOrder, fbxLocalTransform, fbxGeometricTransform, applyFBXTransform };
