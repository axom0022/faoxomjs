import { constraintInverseMass, Constraint } from "./Constraint.js";

class SpringJoint extends Constraint {
    constructor(zajca, zajcb, zajcc, zajcd, zajce) {
        super(zajca, zajcb);
        this.restLength = zajcc !== undefined ? zajcc : zajca.position.distanceTo(zajcb.position);
        this.stiffness = zajcd === undefined ? 50 : zajcd;
        this.damping = zajce === undefined ? 2 : zajce;
    }
    solve(zajca) {
        var zajcb = this.bodyB.position.clone().sub(this.bodyA.position), zajcc = zajcb.length();
        if (zajcc < 1e-9) return;
        var zajcd = zajcb.multiplyScalar(1 / zajcc), zajce = this.bodyB.velocity.clone().sub(this.bodyA.velocity).dot(zajcd);
        var zajcf = (zajcc - this.restLength) * this.stiffness + zajce * this.damping;
        var zajcg = constraintInverseMass(this.bodyA), zajch = constraintInverseMass(this.bodyB);
        if (zajcg) this.bodyA.velocity.addScaledVector(zajcd, zajcf * zajca * zajcg);
        if (zajch) this.bodyB.velocity.addScaledVector(zajcd, -zajcf * zajca * zajch);
        this.lastForce = Math.abs(zajcf);
        if (this.lastForce > this.breakForce) this.enabled = false;
    }
}

export { SpringJoint };
