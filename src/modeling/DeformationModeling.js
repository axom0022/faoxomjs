import { BufferAttribute } from "../core/index.js";
import { SignedDistanceField, SDFMesher } from "./AdvancedCSG.js";

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sub = (a, b) => a.map((x, i) => x - b[i]);
const add = (a, b) => a.map((x, i) => x + b[i]);
const mul = (a, s) => a.map(x => x * s);
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const length = a => Math.hypot(...a);
function bonePosition(bone) { if (bone.updateMatrixWorld) bone.updateMatrixWorld(true); const elements = bone.matrixWorld?.elements; return elements ? [ elements[12], elements[13], elements[14] ] : [ bone.position?.x || 0, bone.position?.y || 0, bone.position?.z || 0 ]; }
function closestSegment(point, a, b) { const ab = sub(b, a), t = clamp(dot(sub(point, a), ab) / Math.max(1e-12, dot(ab, ab)), 0, 1), closest = add(a, mul(ab, t)); return { point: closest, distance: length(sub(point, closest)), t }; }
function quaternionComponents(bone) { const q = bone.quaternion || {}; return [ q.x || 0, q.y || 0, q.z || 0, q.w === undefined ? 1 : q.w ]; }

class PoseSpaceDeformer {
    constructor(options = {}) { this.poses = []; this.muscles = []; this.kernel = options.kernel || "gaussian"; this.regularization = options.regularization ?? 1e-5; this.sourcePositions = null; }
    capture(mesh) { this.sourcePositions = new Float32Array(mesh.geometry.attributes.position.array); return this; }
    addPose(name, drivers, deltas, options = {}) { this.poses.push({ name, drivers: normalizeDrivers(drivers), deltas: deltas instanceof Float32Array ? deltas : Float32Array.from(deltas), radius: options.radius ?? 1, weight: options.weight ?? 1 }); return this; }
    addMuscle(muscle) { this.muscles.push({ radius: .1, bulge: .1, falloff: 2, ...muscle }); return this; }
    poseVector(skeleton, drivers) { return drivers.flatMap(driver => { const bone = typeof driver.bone === "number" ? skeleton.bones[driver.bone] : skeleton.bones.find(item => item.name === driver.bone); if (!bone) return driver.components.map(() => 0); const q = quaternionComponents(bone); return driver.components.map(component => component === "x" ? q[0] : component === "y" ? q[1] : component === "z" ? q[2] : q[3]); }); }
    weight(distance, radius) { const x = distance / Math.max(1e-9, radius); if (this.kernel === "wendland") return x >= 1 ? 0 : Math.pow(1 - x, 4) * (4 * x + 1); if (this.kernel === "linear") return Math.max(0, 1 - x); return Math.exp(-x * x * 2); }
    evaluate(skeleton) {
        const weights = [];
        for (const pose of this.poses) { const current = this.poseVector(skeleton, pose.drivers), target = pose.drivers.flatMap(driver => driver.value), distance = Math.hypot(...current.map((x, i) => x - target[i])); weights.push(this.weight(distance, pose.radius) * pose.weight); }
        const total = weights.reduce((a, b) => a + b, 0); if (total > 1) for (let i = 0; i < weights.length; i++) weights[i] /= total; return weights;
    }
    apply(mesh, skeleton = mesh.skeleton, target) {
        if (!mesh?.geometry?.attributes?.position || !skeleton) throw new TypeError("PoseSpaceDeformer requires a skinned mesh");
        if (!this.sourcePositions) this.capture(mesh); const position = mesh.geometry.attributes.position, output = target && target.length >= this.sourcePositions.length ? target : new Float32Array(this.sourcePositions), weights = this.evaluate(skeleton);
        output.set(this.sourcePositions); for (let pose = 0; pose < this.poses.length; pose++) { const delta = this.poses[pose].deltas, weight = weights[pose]; if (!weight) continue; for (let i = 0; i < output.length && i < delta.length; i++) output[i] += delta[i] * weight; }
        this.applyMuscles(output, skeleton); position.array.set(output); position.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBounds(); return { positions: output, weights };
    }
    applyMuscles(positions, skeleton) {
        for (const muscle of this.muscles) {
            const aBone = resolveBone(skeleton, muscle.startBone), bBone = resolveBone(skeleton, muscle.endBone); if (!aBone || !bBone) continue; const a = bonePosition(aBone), b = bonePosition(bBone), activation = typeof muscle.activation === "function" ? clamp(muscle.activation(skeleton), 0, 1) : clamp(muscle.activation ?? 1, 0, 1);
            for (let i = 0; i < positions.length; i += 3) { const point = [ positions[i], positions[i + 1], positions[i + 2] ], closest = closestSegment(point, a, b), radial = sub(point, closest.point), radialLength = length(radial); if (radialLength >= muscle.radius || radialLength < 1e-9) continue; const envelope = Math.pow(1 - radialLength / muscle.radius, muscle.falloff) * Math.sin(Math.PI * closest.t), offset = muscle.bulge * activation * envelope / radialLength; positions[i] += radial[0] * offset; positions[i + 1] += radial[1] * offset; positions[i + 2] += radial[2] * offset; if (muscle.preserveVolume !== false) { const axis = sub(b, a), axisLength = length(axis) || 1, contraction = muscle.bulge * activation * envelope * (closest.t - .5) / axisLength; positions[i] -= axis[0] * contraction; positions[i + 1] -= axis[1] * contraction; positions[i + 2] -= axis[2] * contraction; } }
        }
    }
    toJSON() { return { type: "PoseSpaceDeformer", version: 1, kernel: this.kernel, regularization: this.regularization, poses: this.poses.map(pose => ({ ...pose, deltas: Array.from(pose.deltas) })), muscles: this.muscles.map(muscle => { const copy = { ...muscle }; if (typeof copy.activation === "function") delete copy.activation; return copy; }) }; }
    static fromJSON(data) { const deformer = new PoseSpaceDeformer(data); for (const pose of data.poses || []) deformer.addPose(pose.name, pose.drivers, Float32Array.from(pose.deltas), pose); for (const muscle of data.muscles || []) deformer.addMuscle(muscle); return deformer; }
}
function normalizeDrivers(drivers) { return (drivers || []).map(driver => ({ bone: driver.bone, components: driver.components || [ "x", "y", "z", "w" ], value: driver.value || [ 0, 0, 0, 1 ] })); }
function resolveBone(skeleton, reference) { return typeof reference === "number" ? skeleton.bones[reference] : skeleton.bones.find(bone => bone.name === reference); }

class SkeletonSkinModifier {
    constructor(options = {}) { this.options = { radius: .15, jointScale: 1.1, smoothness: .08, resolution: 32, maxInfluences: 4, ...options }; }
    generate(skeleton, options = {}) {
        if (!skeleton?.bones?.length) throw new TypeError("SkeletonSkinModifier requires a skeleton with bones"); const settings = { ...this.options, ...options }, bones = skeleton.bones, positions = bones.map(bonePosition), segments = [];
        bones.forEach((bone, index) => { const parent = bones.indexOf(bone.parent); if (parent >= 0) segments.push({ a: positions[parent], b: positions[index], aBone: parent, bBone: index, radiusA: this.radiusFor(bones[parent], parent, settings), radiusB: this.radiusFor(bone, index, settings) }); });
        let field = null;
        for (const segment of segments) { const radius = (segment.radiusA + segment.radiusB) * .5, capsule = SignedDistanceField.capsule(segment.a, segment.b, radius); field = field ? field.smoothUnion(capsule, settings.smoothness) : capsule; }
        bones.forEach((bone, index) => { const sphere = SignedDistanceField.sphere(positions[index], this.radiusFor(bone, index, settings) * settings.jointScale); field = field ? field.smoothUnion(sphere, settings.smoothness) : sphere; });
        const geometry = new SDFMesher(settings).mesh(field, settings); this.assignWeights(geometry, bones, positions, segments, settings); geometry.userData.skinModifier = { bones: bones.length, segments: segments.length, resolution: settings.resolution, watertight: true }; return geometry;
    }
    radiusFor(bone, index, settings) { if (typeof settings.radius === "function") return +settings.radius(bone, index); if (Array.isArray(settings.radius)) return +(settings.radius[index] ?? settings.radius.at(-1)); if (settings.radii && settings.radii[bone.name] !== undefined) return +settings.radii[bone.name]; return +settings.radius; }
    heatWeights(geometry, bones, bonePositions, segments, settings) {
        const position = geometry.attributes.position, count = position.count, boneCount = bones.length, values = new Float64Array(count * boneCount), source = new Float64Array(count * boneCount), neighbors = Array.from({ length: count }, () => []), index = geometry.index || Array.from({ length: count }, (_, i) => i), radius = Math.max(1e-5, settings.heatRadius || settings.radius * 3 || .5);
        for (let offset = 0; offset + 2 < index.length; offset += 3) { const triangle = [ index[offset], index[offset + 1], index[offset + 2] ]; for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { if (!neighbors[triangle[i]].includes(triangle[j])) neighbors[triangle[i]].push(triangle[j]); if (!neighbors[triangle[j]].includes(triangle[i])) neighbors[triangle[j]].push(triangle[i]); } }
        for (let vertex = 0; vertex < count; vertex++) { const point = [ position.getX(vertex), position.getY(vertex), position.getZ(vertex) ]; for (let bone = 0; bone < boneCount; bone++) { let distance = length(sub(point, bonePositions[bone])); for (const segment of segments) if (segment.aBone === bone || segment.bBone === bone) distance = Math.min(distance, closestSegment(point, segment.a, segment.b).distance); const heat = Math.exp(-(distance * distance) / (radius * radius)); values[vertex * boneCount + bone] = source[vertex * boneCount + bone] = heat; } }
        const iterations = Math.max(0, settings.heatIterations ?? 12), diffusion = clamp(settings.heatDiffusion ?? .65, 0, 1), next = new Float64Array(values.length);
        for (let iteration = 0; iteration < iterations; iteration++) { for (let vertex = 0; vertex < count; vertex++) for (let bone = 0; bone < boneCount; bone++) { let average = 0; for (const neighbor of neighbors[vertex]) average += values[neighbor * boneCount + bone]; average /= Math.max(1, neighbors[vertex].length); next[vertex * boneCount + bone] = source[vertex * boneCount + bone] * (1 - diffusion) + average * diffusion; } values.set(next); }
        return values;
    }
    assignWeights(geometry, bones, bonePositions, segments, settings) {
        const position = geometry.attributes.position, indices = new Uint16Array(position.count * 4), weights = new Float32Array(position.count * 4), power = settings.weightFalloff || 2, heat = settings.weighting === "heat" ? this.heatWeights(geometry, bones, bonePositions, segments, settings) : null;
        for (let vertex = 0; vertex < position.count; vertex++) {
            const point = [ position.getX(vertex), position.getY(vertex), position.getZ(vertex) ], candidates = bones.map((bone, index) => { if (heat) return { index, weight: heat[vertex * bones.length + index] }; let distance = length(sub(point, bonePositions[index])); for (const segment of segments) if (segment.aBone === index || segment.bBone === index) distance = Math.min(distance, closestSegment(point, segment.a, segment.b).distance); return { index, weight: 1 / Math.pow(Math.max(distance, 1e-5), power) }; }).sort((a, b) => b.weight - a.weight).slice(0, Math.min(4, settings.maxInfluences));
            const total = candidates.reduce((sum, candidate) => sum + candidate.weight, 0); candidates.forEach((candidate, component) => { indices[vertex * 4 + component] = candidate.index; weights[vertex * 4 + component] = candidate.weight / total; });
        }
        geometry.setAttribute("skinIndex", new BufferAttribute(indices, 4)); geometry.setAttribute("skinWeight", new BufferAttribute(weights, 4)); return geometry;
    }
}

export { PoseSpaceDeformer, SkeletonSkinModifier, closestSegment };
