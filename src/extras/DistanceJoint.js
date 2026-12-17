import { constraintInverseMass, Constraint } from "./Constraint.js";

class DistanceJoint extends Constraint {
    constructor(zahca, zahcb, zahcc) {
        super(zahca, zahcb);
        this.distance = zahcc !== undefined ? zahcc : zahca.position.distanceTo(zahcb.position);
        this.stiffness = 1;
        this.damping = .1;
    }
    solve(zahca) {
        var zahcb = this.bodyB.position.clone().sub(this.bodyA.position), zahcc = zahcb.length();
        if (zahcc < 1e-9) return;
        var zahcd = constraintInverseMass(this.bodyA), zahce = constraintInverseMass(this.bodyB), zahcf = zahcd + zahce;
        if (!zahcf) return;
        var zahcg = zahcc - this.distance, zahch = zahcb.multiplyScalar(1 / zahcc);
        var zahci = zahcg * this.stiffness / zahcf;
        if (zahcd) this.bodyA.position.addScaledVector(zahch, zahci * zahcd);
        if (zahce) this.bodyB.position.addScaledVector(zahch, -zahci * zahce);
        var zahcj = this.bodyB.velocity.clone().sub(this.bodyA.velocity).dot(zahch), zahck = zahcj * this.damping / zahcf;
        if (zahcd) this.bodyA.velocity.addScaledVector(zahch, zahck * zahcd);
        if (zahce) this.bodyB.velocity.addScaledVector(zahch, -zahck * zahce);
        this.lastForce = Math.abs(zahci) / Math.max(zahca, 1e-6);
        if (this.lastForce > this.breakForce) this.enabled = false;
    }
}

export { DistanceJoint };
