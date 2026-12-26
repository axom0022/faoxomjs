import { Geometry } from "../geometries/Geometry.js";
import { ShapeUtils, Vector2, Vector3 } from "../math/index.js";

const point3 = point => point.toArray ? point.toArray() : [ +point[0] || 0, +point[1] || 0, +point[2] || 0 ];
const normalize = value => { const d = Math.hypot(...value) || 1; return value.map(x => x / d); };
const cross = (a, b) => [ a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0] ];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const valueAt = (value, t, fallback = 0) => typeof value === "function" ? +value(t) : Array.isArray(value) ? sampleScalar(value, t) : value === undefined ? fallback : +value;
function sampleScalar(values, t) { const p = Math.max(0, Math.min(values.length - 1, t * (values.length - 1))), a = Math.floor(p), b = Math.min(values.length - 1, a + 1); return (+values[a] || 0) * (1 - p + a) + (+values[b] || 0) * (p - a); }
function curvePoint(path, t) { const target = new Vector3(), point = path.getPointAt ? path.getPointAt(t, target) : path.getPoint(t, target); return point3(point); }
function curveTangent(path, t) { if (path.getTangentAt) return point3(path.getTangentAt(t, new Vector3())); if (path.getTangent) return point3(path.getTangent(t, new Vector3())); const e = 1e-4; return normalize(curvePoint(path, Math.min(1, t + e)).map((x, i) => x - curvePoint(path, Math.max(0, t - e))[i])); }

function resampleProfile(profile, count) {
    const source = profile.map(p => [ +p[0] || 0, +p[1] || 0 ]); if (source.length === count) return source;
    const lengths = [ 0 ]; let total = 0;
    for (let i = 0; i < source.length; i++) { const next = source[(i + 1) % source.length]; total += Math.hypot(next[0] - source[i][0], next[1] - source[i][1]); lengths.push(total); }
    const result = [];
    for (let i = 0; i < count; i++) { const target = total * i / count; let segment = 0; while (lengths[segment + 1] < target) segment++; const local = (target - lengths[segment]) / Math.max(1e-9, lengths[segment + 1] - lengths[segment]); result.push(mix(source[segment], source[(segment + 1) % source.length], local)); }
    return result;
}
function circleProfile(segments = 12) { return Array.from({ length: segments }, (_, i) => { const angle = Math.PI * 2 * i / segments; return [ Math.cos(angle), Math.sin(angle) ]; }); }
function profileAt(profiles, t, count) {
    const normalized = profiles.map(entry => Array.isArray(entry) ? { t: profiles.length === 1 ? 0 : profiles.indexOf(entry) / (profiles.length - 1), points: entry } : entry).sort((a, b) => a.t - b.t);
    let upper = normalized.findIndex(entry => entry.t >= t); if (upper < 0) upper = normalized.length - 1; const lower = Math.max(0, upper - 1), a = normalized[lower], b = normalized[upper], local = a === b ? 0 : (t - a.t) / Math.max(1e-9, b.t - a.t);
    const pa = resampleProfile(a.points, count), pb = resampleProfile(b.points, count); return pa.map((point, i) => mix(point, pb[i], local));
}
function frames(path, segments, closed, initialUp = [ 0, 1, 0 ]) {
    const result = [], tangents = Array.from({ length: segments + 1 }, (_, i) => normalize(curveTangent(path, i / segments)));
    let normal = normalize(cross(Math.abs(dot(tangents[0], initialUp)) > .99 ? [ 1, 0, 0 ] : initialUp, tangents[0])); let binormal = normalize(cross(tangents[0], normal));
    for (let i = 0; i <= segments; i++) {
        if (i) { normal = normalize([ normal[0] - tangents[i][0] * dot(normal, tangents[i]), normal[1] - tangents[i][1] * dot(normal, tangents[i]), normal[2] - tangents[i][2] * dot(normal, tangents[i]) ]); binormal = normalize(cross(tangents[i], normal)); }
        result.push({ tangent: tangents[i], normal: normal.slice(), binormal: binormal.slice() });
    }
    if (closed) { const angle = Math.atan2(dot(cross(result[segments].normal, result[0].normal), tangents[0]), dot(result[segments].normal, result[0].normal)); result.forEach((frame, i) => rotateFrame(frame, angle * i / segments)); }
    return result;
}
function rotateFrame(frame, angle) { const c = Math.cos(angle), s = Math.sin(angle), n = frame.normal.slice(), b = frame.binormal.slice(); frame.normal = n.map((x, i) => x * c + b[i] * s); frame.binormal = b.map((x, i) => x * c - n[i] * s); }

class AdvancedSweepGeometry extends Geometry {
    constructor(path, options = {}) {
        super(); if (!path) throw new TypeError("AdvancedSweepGeometry requires a path");
        this.type = "AdvancedSweepGeometry"; const segments = Math.max(1, Math.floor(options.segments ?? 64)), closed = !!options.closed;
        const profiles = options.profiles || [ options.profile || circleProfile(options.radialSegments || 12) ], profileCount = Math.max(3, options.profileVertices || Math.max(...profiles.map(p => (p.points || p).length))), ringCount = closed ? segments : segments + 1, coordinateFrames = frames(path, segments, closed, options.up || [ 0, 1, 0 ]), positions = [], normals = [], uvs = [], indices = [];
        for (let ring = 0; ring < ringCount; ring++) {
            const t = ring / segments, center = curvePoint(path, t), frame = coordinateFrames[ring], tilt = valueAt(options.tilt, t, 0); rotateFrame(frame, tilt);
            const radius = valueAt(options.radius, t, 1), scaleX = valueAt(options.scaleX, t, radius), scaleY = valueAt(options.scaleY, t, radius), profile = profileAt(profiles, t, profileCount);
            for (let j = 0; j < profileCount; j++) {
                const px = profile[j][0] * scaleX, py = profile[j][1] * scaleY, normal = normalize(frame.normal.map((x, k) => x * px).map((x, k) => x + frame.binormal[k] * py));
                positions.push(center[0] + frame.normal[0] * px + frame.binormal[0] * py, center[1] + frame.normal[1] * px + frame.binormal[1] * py, center[2] + frame.normal[2] * px + frame.binormal[2] * py); normals.push(...normal); uvs.push(j / profileCount, t);
            }
        }
        const longitudinal = closed ? ringCount : ringCount - 1;
        for (let ring = 0; ring < longitudinal; ring++) for (let j = 0; j < profileCount; j++) { const nextRing = (ring + 1) % ringCount, next = (j + 1) % profileCount, a = ring * profileCount + j, b = nextRing * profileCount + j, c = nextRing * profileCount + next, d = ring * profileCount + next; indices.push(a, b, d, b, c, d); }
        if (!closed && options.caps !== false) for (const end of [ 0, ringCount - 1 ]) { const tangent = coordinateFrames[end].tangent, sign = end ? 1 : -1, capProfile = profileAt(profiles, end ? 1 : 0, profileCount), triangles = ShapeUtils.triangulateShape(capProfile.map(point => new Vector2(point[0], point[1])), []), base = positions.length / 3; for (let j = 0; j < profileCount; j++) { const source = (end * profileCount + j) * 3; positions.push(positions[source], positions[source + 1], positions[source + 2]); normals.push(tangent[0] * sign, tangent[1] * sign, tangent[2] * sign); uvs.push(capProfile[j][0] * .5 + .5, capProfile[j][1] * .5 + .5); } for (const triangle of triangles) { const mapped = triangle.map(index => base + index); indices.push(...(end ? mapped : mapped.slice().reverse())); } }
        this.setAttribute("position", new Float32Array(positions), 3).setAttribute("normal", new Float32Array(normals), 3).setAttribute("uv", new Float32Array(uvs), 2).setIndex(indices); this.computeVertexNormals(); this.computeBounds(); this.parameters = { segments, profileCount, closed };
    }
}

class AdvancedExtrudeGeometry extends AdvancedSweepGeometry {
    constructor(profile, options = {}) {
        const depth = options.depth ?? 1;
        const path = options.path || {
            getPoint(t, target = new Vector3()) { return target.set(0, 0, depth * t); },
            getPointAt(t, target = new Vector3()) { return this.getPoint(t, target); },
            getTangent(t, target = new Vector3()) { return target.set(0, 0, 1); },
            getTangentAt(t, target = new Vector3()) { return this.getTangent(t, target); }
        };
        const taper = options.taper;
        super(path, { ...options, profile, profiles: options.profiles || [ profile ], radius: options.radius || (taper === undefined ? 1 : t => 1 + (taper - 1) * t), tilt: options.twist === undefined ? options.tilt : t => (typeof options.twist === "function" ? options.twist(t) : options.twist * t), segments: options.steps ?? options.segments ?? 1 });
        this.type = "AdvancedExtrudeGeometry";
    }
}

class LoftGeometry extends Geometry {
    constructor(sections, options = {}) {
        super(); if (!sections || sections.length < 2) throw new RangeError("LoftGeometry requires at least two sections");
        this.type = "LoftGeometry"; const count = Math.max(3, options.profileVertices || Math.max(...sections.map(section => section.points.length))), positions = [], uvs = [], indices = [];
        sections.forEach((section, ring) => { const profile = resampleProfile(section.points, count), center = point3(section.position || [ 0, 0, ring ]), rotation = +(section.rotation || 0), scale = section.scale === undefined ? [ 1, 1 ] : Array.isArray(section.scale) ? section.scale : [ section.scale, section.scale ], c = Math.cos(rotation), s = Math.sin(rotation); profile.forEach((point, i) => { const x = point[0] * scale[0], y = point[1] * scale[1]; positions.push(center[0] + x * c - y * s, center[1] + x * s + y * c, center[2]); uvs.push(i / count, ring / (sections.length - 1)); }); });
        for (let ring = 0; ring + 1 < sections.length; ring++) for (let i = 0; i < count; i++) { const next = (i + 1) % count, a = ring * count + i, b = (ring + 1) * count + i, c = (ring + 1) * count + next, d = ring * count + next; indices.push(a, b, d, b, c, d); }
        if (options.caps !== false) for (const ring of [ 0, sections.length - 1 ]) { const center = positions.length / 3, section = sections[ring], p = point3(section.position || [ 0, 0, ring ]); positions.push(...p); uvs.push(.5, .5); for (let i = 0; i < count; i++) { const a = ring * count + i, b = ring * count + (i + 1) % count; if (ring) indices.push(center, a, b); else indices.push(center, b, a); } }
        this.setAttribute("position", new Float32Array(positions), 3).setAttribute("uv", new Float32Array(uvs), 2).setIndex(indices); this.computeVertexNormals(); this.computeBounds(); this.parameters = { sections: sections.length, profileCount: count };
    }
}

class AdvancedLatheGeometry extends Geometry {
    constructor(profile, options = {}) {
        super(); const radialSegments = Math.max(3, Math.floor(options.radialSegments ?? 32)), start = +(options.startAngle || 0), angle = +(options.angle ?? Math.PI * 2), closed = Math.abs(angle - Math.PI * 2) < 1e-6, ringCount = closed ? radialSegments : radialSegments + 1, positions = [], uvs = [], indices = [];
        for (let ring = 0; ring < ringCount; ring++) { const u = ring / radialSegments, theta = start + angle * u, c = Math.cos(theta), s = Math.sin(theta); profile.forEach((entry, j) => { const radius = Array.isArray(entry) ? entry[0] : entry.radius, y = Array.isArray(entry) ? entry[1] : entry.y, offset = Array.isArray(entry) ? 0 : entry.offset || 0; positions.push((radius + offset) * s, y, (radius + offset) * c); uvs.push(u, j / (profile.length - 1)); }); }
        const longitudinal = closed ? ringCount : ringCount - 1;
        for (let ring = 0; ring < longitudinal; ring++) for (let j = 0; j + 1 < profile.length; j++) { const nextRing = (ring + 1) % ringCount, a = ring * profile.length + j, b = nextRing * profile.length + j, c = nextRing * profile.length + j + 1, d = ring * profile.length + j + 1; indices.push(a, b, d, b, c, d); }
        this.setAttribute("position", new Float32Array(positions), 3).setAttribute("uv", new Float32Array(uvs), 2).setIndex(indices); this.computeVertexNormals(); this.computeBounds();
    }
}

export { AdvancedSweepGeometry, AdvancedExtrudeGeometry, LoftGeometry, AdvancedLatheGeometry, circleProfile, resampleProfile, profileAt };
