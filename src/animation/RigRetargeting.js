import { Quaternion, Vector3 } from "../math/index.js";

const HUMANOID_BONE_ALIASES = {
    root: [ "root", "armature" ], hips: [ "hips", "pelvis", "hip" ], spine: [ "spine", "spine01", "spine1" ], chest: [ "chest", "spine02", "spine2", "upperchest" ], neck: [ "neck", "neck01" ], head: [ "head" ],
    leftShoulder: [ "leftshoulder", "shoulderl", "lshoulder", "claviclel" ], leftUpperArm: [ "leftupperarm", "leftarm", "upperarml", "lupperarm" ], leftLowerArm: [ "leftlowerarm", "leftforearm", "lowerarml", "forearml" ], leftHand: [ "lefthand", "handl", "lhand" ],
    rightShoulder: [ "rightshoulder", "shoulderr", "rshoulder", "clavicler" ], rightUpperArm: [ "rightupperarm", "rightarm", "upperarmr", "rupperarm" ], rightLowerArm: [ "rightlowerarm", "rightforearm", "lowerarmr", "forearmr" ], rightHand: [ "righthand", "handr", "rhand" ],
    leftUpperLeg: [ "leftupperleg", "leftupleg", "thighl", "lthigh" ], leftLowerLeg: [ "leftlowerleg", "leftleg", "calfl", "shinl" ], leftFoot: [ "leftfoot", "footl", "lfoot" ], leftToes: [ "lefttoes", "toel", "balll" ],
    rightUpperLeg: [ "rightupperleg", "rightupleg", "thighr", "rthigh" ], rightLowerLeg: [ "rightlowerleg", "rightleg", "calfr", "shinr" ], rightFoot: [ "rightfoot", "footr", "rfoot" ], rightToes: [ "righttoes", "toer", "ballr" ]
};

function normalizeName(name) { return String(name || "").toLowerCase().replace(/[\s_.:\-]/g, "").replace(/^mixamorig/, ""); }
function copyTransform(pose, offset, position, quaternion, scale) { pose[offset] = position.x; pose[offset + 1] = position.y; pose[offset + 2] = position.z; pose[offset + 3] = quaternion.x; pose[offset + 4] = quaternion.y; pose[offset + 5] = quaternion.z; pose[offset + 6] = quaternion.w; pose[offset + 7] = scale.x; pose[offset + 8] = scale.y; pose[offset + 9] = scale.z; }

class RigDefinition {
    constructor(root, options = {}) {
        if (!root || typeof root.traverse !== "function") throw new Error("RigDefinition requires an Object3D hierarchy root");
        this.root = root;
        this.bones = [];
        root.traverse(object => { if (object && object.position && object.quaternion && object.scale && (object.isBone || object.type === "Bone" || options.includeObjects === true || object === root)) this.bones.push(object); });
        if (!this.bones.length) throw new Error("RigDefinition hierarchy contains no transform bones");
        this.indexByObject = new Map; this.indexByName = new Map; this.parent = new Int32Array(this.bones.length); this.parent.fill(-1);
        this.restPose = new Float32Array(this.bones.length * 10);
        for (let index = 0; index < this.bones.length; index++) { const bone = this.bones[index]; this.indexByObject.set(bone, index); if (bone.name) this.indexByName.set(normalizeName(bone.name), index); copyTransform(this.restPose, index * 10, bone.position, bone.quaternion, bone.scale); }
        for (let index = 0; index < this.bones.length; index++) if (this.indexByObject.has(this.bones[index].parent)) this.parent[index] = this.indexByObject.get(this.bones[index].parent);
        this.roles = new Map;
        const mapping = options.mapping || {};
        for (const role of Object.keys(HUMANOID_BONE_ALIASES)) {
            const explicit = mapping[role], names = explicit ? [ explicit ] : HUMANOID_BONE_ALIASES[role];
            for (const name of names) { const index = this.indexByName.get(normalizeName(name)); if (index !== undefined) { this.roles.set(role, index); break; } }
        }
        this.height = this.measureHeight();
    }
    measureHeight() {
        if (typeof this.root.updateMatrixWorld === "function") this.root.updateMatrixWorld(true);
        let minimum = Infinity, maximum = -Infinity;
        for (const bone of this.bones) {
            const position = bone.matrixWorld ? new Vector3().setFromMatrixPosition(bone.matrixWorld) : bone.position;
            minimum = Math.min(minimum, position.y); maximum = Math.max(maximum, position.y);
        }
        let height = maximum - minimum;
        if (!(height > 1e-6)) { height = 0; for (let index = 0; index < this.bones.length; index++) if (this.parent[index] >= 0) height += this.bones[index].position.length(); }
        return height > 1e-6 ? height : 1;
    }
    index(roleOrName) { if (this.roles.has(roleOrName)) return this.roles.get(roleOrName); const value = this.indexByName.get(normalizeName(roleOrName)); return value === undefined ? -1 : value; }
    bone(roleOrName) { const index = this.index(roleOrName); return index >= 0 ? this.bones[index] : null; }
    capturePose(target) { const pose = target || new Float32Array(this.bones.length * 10); if (pose.length < this.bones.length * 10) throw new Error("RigDefinition pose target is too small"); for (let index = 0; index < this.bones.length; index++) copyTransform(pose, index * 10, this.bones[index].position, this.bones[index].quaternion, this.bones[index].scale); return pose; }
    applyPose(pose, weight = 1) {
        if (!pose || pose.length < this.bones.length * 10) throw new Error("RigDefinition pose is too small");
        weight = Math.max(0, Math.min(1, Number(weight)));
        const quaternion = new Quaternion;
        for (let index = 0; index < this.bones.length; index++) { const bone = this.bones[index], offset = index * 10; bone.position.x += (pose[offset] - bone.position.x) * weight; bone.position.y += (pose[offset + 1] - bone.position.y) * weight; bone.position.z += (pose[offset + 2] - bone.position.z) * weight; quaternion.fromArray(pose, offset + 3); bone.quaternion.slerp(quaternion, weight); bone.scale.x += (pose[offset + 7] - bone.scale.x) * weight; bone.scale.y += (pose[offset + 8] - bone.scale.y) * weight; bone.scale.z += (pose[offset + 9] - bone.scale.z) * weight; }
        if (typeof this.root.updateMatrixWorld === "function") this.root.updateMatrixWorld(true);
        return this;
    }
    reset(weight = 1) { return this.applyPose(this.restPose, weight); }
    report() { const required = [ "hips", "spine", "head", "leftUpperArm", "rightUpperArm", "leftUpperLeg", "rightUpperLeg" ]; return { bones: this.bones.length, height: this.height, roles: Object.fromEntries(Array.from(this.roles, ([ role, index ]) => [ role, this.bones[index].name ])), missing: required.filter(role => !this.roles.has(role)) }; }
}

class PoseRetargeter {
    constructor(sourceRig, targetRig, options = {}) {
        if (!(sourceRig instanceof RigDefinition) || !(targetRig instanceof RigDefinition)) throw new Error("PoseRetargeter requires source and target RigDefinition instances");
        this.source = sourceRig; this.target = targetRig;
        this.positionScale = options.positionScale === undefined ? targetRig.height / sourceRig.height : Number(options.positionScale);
        this.rootRole = options.rootRole || (sourceRig.roles.has("hips") && targetRig.roles.has("hips") ? "hips" : "root");
        this.translateBones = new Set(options.translateBones || [ this.rootRole ]);
        this.preserveScale = options.preserveScale !== false;
        this.mapping = [];
        const usedTargets = new Set;
        for (const [ role, sourceIndex ] of sourceRig.roles) if (targetRig.roles.has(role)) { const targetIndex = targetRig.roles.get(role); this.mapping.push({ role, sourceIndex, targetIndex }); usedTargets.add(targetIndex); }
        for (let sourceIndex = 0; sourceIndex < sourceRig.bones.length; sourceIndex++) { if (this.mapping.some(pair => pair.sourceIndex === sourceIndex)) continue; const targetIndex = targetRig.index(sourceRig.bones[sourceIndex].name); if (targetIndex >= 0 && !usedTargets.has(targetIndex)) { this.mapping.push({ role: sourceRig.bones[sourceIndex].name, sourceIndex, targetIndex }); usedTargets.add(targetIndex); } }
        this.stats = { poses: 0, bonesRetargeted: 0, applications: 0 };
    }
    retargetPose(sourcePose, targetPose) {
        if (!sourcePose || sourcePose.length < this.source.bones.length * 10) throw new Error("PoseRetargeter source pose is too small");
        const output = targetPose || new Float32Array(this.target.restPose);
        if (output.length < this.target.bones.length * 10) throw new Error("PoseRetargeter target pose is too small");
        output.set(this.target.restPose);
        const sourceRest = this.source.restPose, targetRest = this.target.restPose;
        for (const pair of this.mapping) {
            const sourceOffset = pair.sourceIndex * 10, targetOffset = pair.targetIndex * 10;
            const sourceRestRotation = new Quaternion().fromArray(sourceRest, sourceOffset + 3), sourceRotation = new Quaternion().fromArray(sourcePose, sourceOffset + 3);
            const delta = sourceRestRotation.clone().invert().multiply(sourceRotation).normalize();
            const targetRotation = new Quaternion().fromArray(targetRest, targetOffset + 3).multiply(delta).normalize();
            output[targetOffset + 3] = targetRotation.x; output[targetOffset + 4] = targetRotation.y; output[targetOffset + 5] = targetRotation.z; output[targetOffset + 6] = targetRotation.w;
            if (this.translateBones.has(pair.role) || this.translateBones.has(this.source.bones[pair.sourceIndex].name)) for (let axis = 0; axis < 3; axis++) output[targetOffset + axis] = targetRest[targetOffset + axis] + (sourcePose[sourceOffset + axis] - sourceRest[sourceOffset + axis]) * this.positionScale;
            if (!this.preserveScale) for (let axis = 0; axis < 3; axis++) output[targetOffset + 7 + axis] = sourcePose[sourceOffset + 7 + axis];
        }
        this.stats.poses++; this.stats.bonesRetargeted += this.mapping.length;
        return output;
    }
    retargetCurrent(options = {}) { const pose = this.retargetPose(this.source.capturePose(), options.target); if (options.apply !== false) { this.target.applyPose(pose, options.weight === undefined ? 1 : options.weight); this.stats.applications++; } return pose; }
    report() { return { mappedBones: this.mapping.length, positionScale: this.positionScale, rootRole: this.rootRole, mapping: this.mapping.map(pair => ({ role: pair.role, source: this.source.bones[pair.sourceIndex].name, target: this.target.bones[pair.targetIndex].name })), source: this.source.report(), target: this.target.report(), stats: Object.assign({}, this.stats), limitations: "Local rest-pose delta retargeting baseline. Joint limits, twist distribution, contacts, IK cleanup, and dissimilar-axis calibration require authored integration." }; }
}

export { HUMANOID_BONE_ALIASES, RigDefinition, PoseRetargeter };
