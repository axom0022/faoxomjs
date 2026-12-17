import { Constraint, constraintLocalPoint, constraintWorldPoint, solvePointConstraint } from "./Constraint.js";

class BallAndSocketJoint extends Constraint {
    constructor(zagka, zagkb, zagkc, zagkd) {
        super(zagka, zagkb);
        var worldA = zagkc || zagka.position, worldB = zagkd || worldA;
        this.anchorA = constraintLocalPoint(zagka, worldA);
        this.anchorB = constraintLocalPoint(zagkb, worldB);
    }
    solve(zagka) {
        var zagkb = constraintWorldPoint(this.bodyA, this.anchorA), zagkc = constraintWorldPoint(this.bodyB, this.anchorB);
        var zagkd = solvePointConstraint(this.bodyA, this.bodyB, zagkb, zagkc, this.stiffness);
        this.lastForce = zagkd / Math.max(zagka, 1e-6);
        if (this.lastForce > this.breakForce) this.enabled = false;
    }
}

export { BallAndSocketJoint };
