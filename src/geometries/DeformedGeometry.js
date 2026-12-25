import { Geometry } from "./Geometry.js";
import { Matrix4, Vector3 } from "../math/index.js";

const deformationScratch = typeof WeakMap !== "undefined" ? new WeakMap() : null;
function scratchFor(object) {
    let scratch = deformationScratch && deformationScratch.get(object);
    if (!scratch) {
        scratch = { base: new Vector3(), result: new Vector3(), temporary: new Vector3(), point: new Vector3(), matrix: new Matrix4() };
        if (deformationScratch) deformationScratch.set(object, scratch);
    }
    return scratch;
}
function evaluateDeformedPosition(object, index, target, updateSkeleton) {
    const geometry = object.geometry, position = geometry.attributes.position;
    if (!position) throw new Error("Deformed geometry requires positions");
    target.set(position.getX(index), position.getY(index), position.getZ(index));
    const morphs = geometry.morphAttributes && geometry.morphAttributes.position || [], influences = object.morphTargetInfluences || [];
    const baseX = target.x, baseY = target.y, baseZ = target.z;
    for (let i = 0; i < morphs.length; i++) {
        const weight = +influences[i] || 0; if (!weight) continue;
        const morph = morphs[i], x = morph.getX ? morph.getX(index) : morph.array[index * morph.itemSize], y = morph.getY ? morph.getY(index) : morph.array[index * morph.itemSize + 1], z = morph.getZ ? morph.getZ(index) : morph.array[index * morph.itemSize + 2];
        if (geometry.morphTargetsRelative) { target.x += x * weight; target.y += y * weight; target.z += z * weight; }
        else { target.x += (x - baseX) * weight; target.y += (y - baseY) * weight; target.z += (z - baseZ) * weight; }
    }
    if (!object.skeleton) return target;
    const indices = geometry.attributes.skinIndex, weights = geometry.attributes.skinWeight;
    if (!indices || !weights) return target;
    if (updateSkeleton) object.skeleton.update();
    const scratch = scratchFor(object), base = scratch.base.copy(target).applyMatrix4(object.bindMatrix), result = scratch.result.set(0, 0, 0), temporary = scratch.temporary, matrix = scratch.matrix;
    let total = 0;
    for (let component = 0; component < 4; component++) {
        const bone = indices.array[index * indices.itemSize + component] || 0, weight = weights.array[index * weights.itemSize + component] || 0;
        if (!weight) continue;
        matrix.fromArray(object.skeleton.boneMatrices, bone * 16); temporary.copy(base).applyMatrix4(matrix); result.addScaledVector(temporary, weight); total += weight;
    }
    if (total > 0) target.copy(result).multiplyScalar(1 / total).applyMatrix4(object.bindMatrixInverse);
    return target;
}
function deformedPosition(object, index, target = new Vector3()) { return evaluateDeformedPosition(object, index, target, true); }
function deformPositions(object, target) {
    if (!object || !object.geometry) throw new TypeError("Deformed geometry requires a mesh");
    const position = object.geometry.attributes.position, data = target && target.length >= position.count * 3 ? target : new Float32Array(position.count * 3), point = scratchFor(object).point;
    if (object.skeleton) object.skeleton.update();
    for (let i = 0; i < position.count; i++) { evaluateDeformedPosition(object, i, point, false); data[i * 3] = point.x; data[i * 3 + 1] = point.y; data[i * 3 + 2] = point.z; }
    return data;
}
function createDeformedGeometry(object, target = new Geometry()) {
    const source = object && object.geometry; if (!source) throw new TypeError("Deformed geometry requires a mesh");
    const data = deformPositions(object);
    target.setAttribute("position", data, 3); if (source.index) target.setIndex(source.index.array || source.index);
    target.groups = (source.groups || []).map(group => ({ ...group })); target.userData = { sourceGeometry: source.id, deformedFrom: object.name || "" }; return target.computeBounds();
}
export { deformedPosition, deformPositions, createDeformedGeometry };
