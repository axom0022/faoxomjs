import assert from "node:assert/strict";
import { Object3D } from "../src/core/index.js";
import { Bone } from "../src/objects/index.js";
import { Quaternion, Vector3 } from "../src/math/index.js";
import { RigDefinition, PoseRetargeter } from "../src/animation/RigRetargeting.js";

function bone(name, x, y, z) { const value = new Bone; value.name = name; value.position.set(x, y, z); return value; }
function makeRig(scale, target = false) {
    const root = new Object3D; root.name = target ? "TargetRoot" : "SourceRoot";
    const hips = bone(target ? "pelvis" : "mixamorig:Hips", 0, scale, 0), spine = bone(target ? "spine01" : "mixamorig:Spine", 0, scale, 0), head = bone("Head", 0, scale, 0);
    const leftArm = bone(target ? "upperarm_l" : "LeftArm", scale, .5 * scale, 0), rightArm = bone(target ? "upperarm_r" : "RightArm", -scale, .5 * scale, 0);
    const leftLeg = bone(target ? "thigh_l" : "LeftUpLeg", .3 * scale, -scale, 0), rightLeg = bone(target ? "thigh_r" : "RightUpLeg", -.3 * scale, -scale, 0);
    root.add(hips); hips.add(spine, leftLeg, rightLeg); spine.add(head, leftArm, rightArm); root.updateMatrixWorld(true);
    return { root, hips, spine, head };
}
const sourceObjects = makeRig(1), targetObjects = makeRig(2, true);
const source = new RigDefinition(sourceObjects.root), target = new RigDefinition(targetObjects.root);
assert.equal(source.index("hips") >= 0, true);
assert.equal(target.bone("leftUpperArm").name, "upperarm_l");
assert.equal(+target.height.toFixed(5), +(source.height * 2).toFixed(5));
const retargeter = new PoseRetargeter(source, target);
sourceObjects.hips.position.x = .5;
sourceObjects.spine.quaternion.copy(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2));
const result = retargeter.retargetCurrent();
assert.equal(result.length, target.bones.length * 10);
assert.equal(+targetObjects.hips.position.x.toFixed(5), 1);
assert.ok(targetObjects.spine.quaternion.angleTo(sourceObjects.spine.quaternion) < 1e-3);
const snapshot = target.capturePose();
target.reset();
assert.equal(+targetObjects.hips.position.x.toFixed(5), 0);
target.applyPose(snapshot, .5);
assert.equal(+targetObjects.hips.position.x.toFixed(5), .5);
assert.ok(retargeter.report().mappedBones >= 7);
assert.equal(retargeter.report().positionScale, 2);
assert.throws(() => new RigDefinition({}), /Object3D/);
assert.throws(() => retargeter.retargetPose(new Float32Array(1)), /too small/);
console.log("Rig retargeting passed");
