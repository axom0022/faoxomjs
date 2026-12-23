import { Quaternion, Ray, Vector3 } from "../math/index.js";
import { faoxomclosestpointtriangle, faoxomsupport } from "../core/index.js";

class CCDSolver {
    static sweepSphere(zagma, zagmb, zagmc, zagmd) {
        var zagme = zagma.center.clone();
        var zagmf = zagmb.clone().multiplyScalar(zagmd);
        var zagmg = zagmf.length();
        if (zagmg < 1e-5) return {
            hit: false,
            toi: 1
        };
        zagmf.normalize();
        var zagmh = new Ray(zagme, zagmf);
        var zagmi = zagmc.bvh ? zagmc.bvh.raycast(zagmh) : [];
        if (zagmi.length > 0) {
            var zagmj = zagmi[0];
            var zagmk = (zagmj.distance - zagma.radius) / zagmg;
            if (zagmk >= 0 && zagmk <= 1) return {
                hit: true,
                toi: zagmk,
                point: zagmj.point
            };
        }
        return {
            hit: false,
            toi: 1
        };
    }
    static sweepCapsule(zagma, zagmb, zagmc, zagmd) {
        var halfSegment = Math.max(0, (zagma.height || 0) * .5), top = { center: zagma.center.clone(), radius: zagma.radius }, bottom = { center: zagma.center.clone(), radius: zagma.radius };
        top.center.y += halfSegment; bottom.center.y -= halfSegment;
        var topHit = this.sweepSphere(top, zagmb, zagmc, zagmd), bottomHit = this.sweepSphere(bottom, zagmb, zagmc, zagmd);
        if (!topHit.hit) return bottomHit; if (!bottomHit.hit) return topHit; return topHit.toi <= bottomHit.toi ? topHit : bottomHit;
    }
    static closestSimplex(zagma) {
        var candidates = [], add = function(indices, weights, point) { candidates.push({ indices: indices, weights: weights, point: point }); };
        for (var i = 0; i < zagma.length; i++) add([ i ], [ 1 ], zagma[i].m.clone());
        for (var a = 0; a < zagma.length; a++) for (var b = a + 1; b < zagma.length; b++) { var ab = zagma[b].m.clone().sub(zagma[a].m), denominator = ab.lengthSq(); if (denominator > 1e-16) { var t = -zagma[a].m.dot(ab) / denominator; if (t > 0 && t < 1) add([ a, b ], [ 1 - t, t ], zagma[a].m.clone().addScaledVector(ab, t)); } }
        for (var j = 0; j < zagma.length; j++) for (var k = j + 1; k < zagma.length; k++) for (var l = k + 1; l < zagma.length; l++) { var p = zagma[j].m, u = zagma[k].m.clone().sub(p), v = zagma[l].m.clone().sub(p), uu = u.dot(u), uv = u.dot(v), vv = v.dot(v), pu = -p.dot(u), pv = -p.dot(v), divisor = uu * vv - uv * uv; if (Math.abs(divisor) > 1e-16) { var wb = (pu * vv - pv * uv) / divisor, wc = (pv * uu - pu * uv) / divisor, wa = 1 - wb - wc; if (wa > 0 && wb > 0 && wc > 0) add([ j, k, l ], [ wa, wb, wc ], p.clone().addScaledVector(u, wb).addScaledVector(v, wc)); } }
        if (zagma.length === 4) { var inside = true; for (var face = 0; face < 4; face++) { var ids = []; for (var q = 0; q < 4; q++) if (q !== face) ids.push(q); var x = zagma[ids[0]].m, y = zagma[ids[1]].m, z = zagma[ids[2]].m, opposite = zagma[face].m, normal = y.clone().sub(x).cross(z.clone().sub(x)); if (normal.dot(x.clone().negate()) * normal.dot(opposite.clone().sub(x)) < -1e-12) { inside = false; break; } } if (inside) return { simplex: zagma, weights: [ .25, .25, .25, .25 ], point: new Vector3, witnessA: zagma[0].a.clone(), witnessB: zagma[0].b.clone() }; }
        candidates.sort(function(left, right) { return left.point.lengthSq() - right.point.lengthSq(); }); var best = candidates[0], simplex = [], witnessA = new Vector3, witnessB = new Vector3; for (var n = 0; n < best.indices.length; n++) { var vertex = zagma[best.indices[n]], weight = best.weights[n]; simplex.push(vertex); witnessA.addScaledVector(vertex.a, weight); witnessB.addScaledVector(vertex.b, weight); } return { simplex: simplex, weights: best.weights, point: best.point, witnessA: witnessA, witnessB: witnessB };
    }
    static convexDistance(zagma, zagmb) {
        var direction = zagmb.position.clone().sub(zagma.position); if (direction.lengthSq() < 1e-12) direction.set(1, 0, 0); var support = function(axis) { var pointA = faoxomsupport(zagma.shape, zagma.position, zagma.rotation, axis), pointB = faoxomsupport(zagmb.shape, zagmb.position, zagmb.rotation, axis.clone().negate()); return { a: pointA, b: pointB, m: pointA.clone().sub(pointB) }; }, simplex = [ support(direction) ], closest = this.closestSimplex(simplex);
        for (var iteration = 0; iteration < 32; iteration++) { if (closest.point.lengthSq() <= 1e-12) return { distance: 0, point: closest.witnessB, normal: direction.clone().normalize(), iterations: iteration + 1 }; direction.copy(closest.point).negate(); var vertex = support(direction), progress = vertex.m.dot(direction) - closest.point.dot(direction); if (progress <= 1e-7) break; var duplicate = false; for (var i = 0; i < closest.simplex.length; i++) if (closest.simplex[i].m.distanceToSquared(vertex.m) <= 1e-16) duplicate = true; if (duplicate) break; simplex = closest.simplex.concat([ vertex ]); closest = this.closestSimplex(simplex); }
        var distance = closest.point.length(), normal = distance > 1e-12 ? closest.point.clone().multiplyScalar(1 / distance) : direction.clone().normalize(); return { distance: distance, point: closest.witnessB, normal: normal, iterations: 32 };
    }
    static sweepCapsuleConvex(zagma, zagmb, zagmc, zagmd, zagme) {
        var motion = zagmb.clone().multiplyScalar(zagmd), targetMotion = zagme ? zagme.clone().multiplyScalar(zagmd) : new Vector3, relativeMotion = motion.clone().sub(targetMotion), capsuleShape = { type: "capsule", radius: zagma.radius || 0, height: zagma.height || 0 }, capsuleRotation = zagma.rotation || new Quaternion, capsuleEndRotation = zagma.endRotation || capsuleRotation, convexRotation = zagmc.rotation || new Quaternion, convexEndRotation = zagmc.endRotation || convexRotation, start = zagma.center.clone(), targetStart = zagmc.position.clone(), targetRadius = 0, targetVertices = zagmc.shape.vertices || [];
        for (var vertexIndex = 0; vertexIndex < targetVertices.length; vertexIndex++) targetRadius = Math.max(targetRadius, targetVertices[vertexIndex].length());
        var speed = relativeMotion.length() + capsuleRotation.angleTo(capsuleEndRotation) * ((zagma.height || 0) * .5 + (zagma.radius || 0)) + convexRotation.angleTo(convexEndRotation) * targetRadius;
        if (speed < 1e-8) return { hit: false, toi: 1, iterations: 0 };
        return this.conservativeAdvance(function(time) { var rotationA = capsuleRotation.clone().slerp(capsuleEndRotation, time), rotationB = convexRotation.clone().slerp(convexEndRotation, time); return CCDSolver.convexDistance({ shape: capsuleShape, position: start.clone().addScaledVector(motion, time), rotation: rotationA }, { shape: zagmc.shape, position: targetStart.clone().addScaledVector(targetMotion, time), rotation: rotationB }); }, speed, zagmc.options || {});
    }
    static closestSegmentSegment(zagma, zagmb, zagmc, zagmd) {
        var d1 = zagmb.clone().sub(zagma), d2 = zagmd.clone().sub(zagmc), r = zagma.clone().sub(zagmc), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r), s = 0, t = 0; if (a <= 1e-16 && e <= 1e-16) return { pointA: zagma.clone(), pointB: zagmc.clone() }; if (a <= 1e-16) t = Math.max(0, Math.min(1, f / e)); else { var c = d1.dot(r); if (e <= 1e-16) s = Math.max(0, Math.min(1, -c / a)); else { var b = d1.dot(d2), denominator = a * e - b * b; if (denominator !== 0) s = Math.max(0, Math.min(1, (b * f - c * e) / denominator)); t = (b * s + f) / e; if (t < 0) { t = 0; s = Math.max(0, Math.min(1, -c / a)); } else if (t > 1) { t = 1; s = Math.max(0, Math.min(1, (b - c) / a)); } } } return { pointA: zagma.clone().addScaledVector(d1, s), pointB: zagmc.clone().addScaledVector(d2, t) };
    }
    static closestSegmentTriangle(zagma, zagmb, zagmc, zagmd, zagme) {
        var direction = zagmb.clone().sub(zagma), edgeA = zagmd.clone().sub(zagmc), edgeB = zagme.clone().sub(zagmc), normal = edgeA.clone().cross(edgeB), denominator = normal.dot(direction); if (Math.abs(denominator) > 1e-12) { var time = normal.dot(zagmc.clone().sub(zagma)) / denominator; if (time >= 0 && time <= 1) { var intersection = zagma.clone().addScaledVector(direction, time), trianglePoint = faoxomclosestpointtriangle(intersection, zagmc, zagmd, zagme); if (intersection.distanceToSquared(trianglePoint) <= 1e-12) return { pointA: intersection, pointB: trianglePoint, distance: 0 }; } }
        var candidates = [ { pointA: zagma.clone(), pointB: faoxomclosestpointtriangle(zagma, zagmc, zagmd, zagme) }, { pointA: zagmb.clone(), pointB: faoxomclosestpointtriangle(zagmb, zagmc, zagmd, zagme) }, this.closestSegmentSegment(zagma, zagmb, zagmc, zagmd), this.closestSegmentSegment(zagma, zagmb, zagmd, zagme), this.closestSegmentSegment(zagma, zagmb, zagme, zagmc) ]; candidates.sort(function(left, right) { return left.pointA.distanceToSquared(left.pointB) - right.pointA.distanceToSquared(right.pointB); }); candidates[0].distance = candidates[0].pointA.distanceTo(candidates[0].pointB); return candidates[0];
    }
    static sweepCapsuleMesh(zagma, zagmb, zagmc, zagmd, zagme) {
        var motion = zagmb.clone().multiplyScalar(zagmd), targetMotion = zagme ? zagme.clone().multiplyScalar(zagmd) : new Vector3, vertices = zagmc.vertices || [], indices = zagmc.indices || null, half = Math.max(0, (zagma.height || 0) * .5), radius = zagma.radius || 0, capsuleRotation = zagma.rotation || new Quaternion, capsuleEndRotation = zagma.endRotation || capsuleRotation, targetRotation = zagmc.rotation || new Quaternion, targetEndRotation = zagmc.endRotation || targetRotation, targetPivot = zagmc.position || new Vector3, meshRadius = 0;
        for (var meshRadiusIndex = 0; meshRadiusIndex < vertices.length; meshRadiusIndex++) meshRadius = Math.max(meshRadius, vertices[meshRadiusIndex].distanceTo(targetPivot));
        var speed = motion.clone().sub(targetMotion).length() + capsuleRotation.angleTo(capsuleEndRotation) * (half + radius) + targetRotation.angleTo(targetEndRotation) * meshRadius;
        if (speed < 1e-8 || vertices.length < 3) return { hit: false, toi: 1, iterations: 0 };
        var triangleRecords = null; if (targetRotation.angleTo(targetEndRotation) < 1e-8 && zagmc.bvh && zagmc.bvh.queryBox) { var relativeEnd = zagma.center.clone().add(motion).sub(targetMotion), extent = half + radius, minimum = new Vector3(Math.min(zagma.center.x, relativeEnd.x) - extent, Math.min(zagma.center.y, relativeEnd.y) - extent, Math.min(zagma.center.z, relativeEnd.z) - extent), maximum = new Vector3(Math.max(zagma.center.x, relativeEnd.x) + extent, Math.max(zagma.center.y, relativeEnd.y) + extent, Math.max(zagma.center.z, relativeEnd.z) + extent); triangleRecords = zagmc.bvh.queryBox(minimum, maximum); }
        return this.conservativeAdvance(function(time) { var center = zagma.center.clone().addScaledVector(motion, time), currentCapsuleRotation = capsuleRotation.clone().slerp(capsuleEndRotation, time), currentTargetRotation = targetRotation.clone().slerp(targetEndRotation, time), rotationDelta = currentTargetRotation.clone().multiply(targetRotation.clone().invert()), transformVertex = function(vertex) { return vertex.clone().sub(targetPivot).applyQuaternion(rotationDelta).add(targetPivot).addScaledVector(targetMotion, time); }, axis = new Vector3(0, half, 0).applyQuaternion(currentCapsuleRotation), segmentA = center.clone().sub(axis), segmentB = center.clone().add(axis), best = Infinity, bestPoint = null, bestNormal = null, triangleCount = triangleRecords ? triangleRecords.length : indices ? Math.floor(indices.length / 3) : Math.floor(vertices.length / 3); for (var triangle = 0; triangle < triangleCount; triangle++) { var record = triangleRecords && triangleRecords[triangle], a = transformVertex(record ? record.v0 : vertices[indices ? indices[triangle * 3] : triangle * 3]), b = transformVertex(record ? record.v1 : vertices[indices ? indices[triangle * 3 + 1] : triangle * 3 + 1]), c = transformVertex(record ? record.v2 : vertices[indices ? indices[triangle * 3 + 2] : triangle * 3 + 2]), closest = CCDSolver.closestSegmentTriangle(segmentA, segmentB, a, b, c), delta = closest.pointA.clone().sub(closest.pointB), distance = closest.distance - radius; if (distance < best) { best = distance; bestPoint = closest.pointB; bestNormal = delta.lengthSq() > 1e-12 ? delta.normalize() : b.clone().sub(a).cross(c.clone().sub(a)).normalize(); } } return { distance: best, point: bestPoint, normal: bestNormal }; }, speed, zagmc.options || {});
    }
    static conservativeAdvance(zagma, zagmb, zagmc) {
        zagmc = zagmc || {}; var maximumIterations = Math.max(1, Math.floor(zagmc.maximumIterations || 12)), tolerance = Math.max(1e-7, Number(zagmc.tolerance || 1e-4)), speed = Math.max(tolerance, Number(zagmb) || 0), time = 0;
        for (var iteration = 0; iteration < maximumIterations; iteration++) { var sample = zagma(time); if (!sample || !Number.isFinite(sample.distance)) return { hit: false, toi: 1, iterations: iteration }; if (sample.distance <= tolerance) return { hit: true, toi: Math.max(0, Math.min(1, time)), point: sample.point, normal: sample.normal, iterations: iteration + 1 }; time += sample.distance / speed; if (time > 1) return { hit: false, toi: 1, iterations: iteration + 1 }; }
        return { hit: false, toi: Math.max(0, Math.min(1, time)), iterations: maximumIterations };
    }
}

export { CCDSolver };
