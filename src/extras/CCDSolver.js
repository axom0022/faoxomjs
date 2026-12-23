import { Ray, Vector3 } from "../math/index.js";
import { faoxomclosestpointtriangle } from "../core/index.js";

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
    static sweepCapsuleMesh(zagma, zagmb, zagmc, zagmd) {
        var motion = zagmb.clone().multiplyScalar(zagmd), speed = motion.length(), vertices = zagmc.vertices || [], indices = zagmc.indices || null, half = Math.max(0, (zagma.height || 0) * .5), radius = zagma.radius || 0;
        if (speed < 1e-8 || vertices.length < 3) return { hit: false, toi: 1, iterations: 0 };
        return this.conservativeAdvance(function(time) { var center = zagma.center.clone().addScaledVector(motion, time), samples = [ center.clone().add(new Vector3(0, half, 0)), center, center.clone().add(new Vector3(0, -half, 0)) ], best = Infinity, bestPoint = null, bestNormal = null, triangleCount = indices ? Math.floor(indices.length / 3) : Math.floor(vertices.length / 3); for (var triangle = 0; triangle < triangleCount; triangle++) { var a = vertices[indices ? indices[triangle * 3] : triangle * 3], b = vertices[indices ? indices[triangle * 3 + 1] : triangle * 3 + 1], c = vertices[indices ? indices[triangle * 3 + 2] : triangle * 3 + 2]; for (var sample = 0; sample < samples.length; sample++) { var point = faoxomclosestpointtriangle(samples[sample], a, b, c), delta = samples[sample].clone().sub(point), distance = delta.length() - radius; if (distance < best) { best = distance; bestPoint = point; bestNormal = delta.lengthSq() > 1e-12 ? delta.normalize() : b.clone().sub(a).cross(c.clone().sub(a)).normalize(); } } } return { distance: best, point: bestPoint, normal: bestNormal }; }, speed, zagmc.options || {});
    }
    static conservativeAdvance(zagma, zagmb, zagmc) {
        zagmc = zagmc || {}; var maximumIterations = Math.max(1, Math.floor(zagmc.maximumIterations || 12)), tolerance = Math.max(1e-7, Number(zagmc.tolerance || 1e-4)), speed = Math.max(tolerance, Number(zagmb) || 0), time = 0;
        for (var iteration = 0; iteration < maximumIterations; iteration++) { var sample = zagma(time); if (!sample || !Number.isFinite(sample.distance)) return { hit: false, toi: 1, iterations: iteration }; if (sample.distance <= tolerance) return { hit: true, toi: Math.max(0, Math.min(1, time)), point: sample.point, normal: sample.normal, iterations: iteration + 1 }; time += sample.distance / speed; if (time > 1) return { hit: false, toi: 1, iterations: iteration + 1 }; }
        return { hit: false, toi: Math.max(0, Math.min(1, time)), iterations: maximumIterations };
    }
}

export { CCDSolver };
