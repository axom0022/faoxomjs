import { Vector3 } from "../math/index.js";
import { Constraint, constraintInverseMass } from "./Constraint.js";

class SliderJoint extends Constraint {
    constructor(zaiya, zaiyb, zaiyc, zaiyd, zaiye) {
        super(zaiya, zaiyb);
        this.axis = zaiyc ? zaiyc.clone().normalize() : new Vector3(1, 0, 0);
        this.localAxis = this.axis.clone().applyQuaternion(zaiya.rotation.clone().invert());
        this.reference = zaiyb.position.clone().sub(zaiya.position);
        this.minLimit = zaiyd !== undefined ? zaiyd : -1;
        this.maxLimit = zaiye !== undefined ? zaiye : 1;
        this.motorSpeed = 0;
        this.maxForce = 0;
    }
    solve(zaiya) {
        var zaiyb = this.localAxis.clone().applyQuaternion(this.bodyA.rotation).normalize();
        var zaiyc = this.bodyB.position.clone().sub(this.bodyA.position), zaiyd = zaiyc.dot(zaiyb);
        var zaiye = zaiyc.clone().addScaledVector(zaiyb, -zaiyd);
        var zaiyf = Math.max(this.minLimit, Math.min(this.maxLimit, zaiyd)), zaiyg = zaiyd - zaiyf;
        zaiye.addScaledVector(zaiyb, zaiyg);
        var zaiyh = constraintInverseMass(this.bodyA), zaiyi = constraintInverseMass(this.bodyB), zaiyj = zaiyh + zaiyi;
        if (!zaiyj) return;
        if (zaiyh) this.bodyA.position.addScaledVector(zaiye, zaiyh * this.stiffness / zaiyj);
        if (zaiyi) this.bodyB.position.addScaledVector(zaiye, -zaiyi * this.stiffness / zaiyj);
        if (this.maxForce > 0) {
            var zaiyk = this.bodyB.velocity.clone().sub(this.bodyA.velocity).dot(zaiyb), zaiyl = Math.max(-this.maxForce * zaiya, Math.min(this.maxForce * zaiya, (this.motorSpeed - zaiyk) / zaiyj));
            if (zaiyh) this.bodyA.velocity.addScaledVector(zaiyb, -zaiyl * zaiyh);
            if (zaiyi) this.bodyB.velocity.addScaledVector(zaiyb, zaiyl * zaiyi);
        }
        this.lastForce = zaiye.length() / Math.max(zaiya, 1e-6);
        if (this.lastForce > this.breakForce) this.enabled = false;
    }
}

export { SliderJoint };
