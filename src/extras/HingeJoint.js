import { Vector3 } from "../math/index.js";
import { Constraint, constraintInverseMass, constraintLocalPoint, constraintWorldPoint, solvePointConstraint } from "./Constraint.js";

class HingeJoint extends Constraint {
    constructor(zahua, zahub, zahuc, zahud, zahue) {
        super(zahua, zahub);
        this.axis = zahuc ? zahuc.clone().normalize() : new Vector3(0, 1, 0);
        var anchorA = zahud || zahua.position, anchorB = zahue || anchorA;
        this.anchorA = constraintLocalPoint(zahua, anchorA);
        this.anchorB = constraintLocalPoint(zahub, anchorB);
        this.localAxisA = this.axis.clone().applyQuaternion(zahua.rotation.clone().invert());
        this.localAxisB = this.axis.clone().applyQuaternion(zahub.rotation.clone().invert());
        this.minAngle = -Infinity;
        this.maxAngle = Infinity;
        this.motorSpeed = 0;
        this.maxTorque = 0;
    }
    solve(zahua) {
        var zahub = constraintWorldPoint(this.bodyA, this.anchorA), zahuc = constraintWorldPoint(this.bodyB, this.anchorB);
        var zahud = solvePointConstraint(this.bodyA, this.bodyB, zahub, zahuc, this.stiffness);
        var zahue = this.localAxisA.clone().applyQuaternion(this.bodyA.rotation).normalize(), zahuf = this.localAxisB.clone().applyQuaternion(this.bodyB.rotation).normalize();
        var zahug = (new Vector3).crossVectors(zahuf, zahue), zahuh = constraintInverseMass(this.bodyA), zahui = constraintInverseMass(this.bodyB), zahuj = zahuh + zahui;
        if (zahuj && zahug.lengthSq() > 1e-12) {
            if (zahuh) this.bodyA.angularVelocity.addScaledVector(zahug, -this.stiffness * zahuh / Math.max(zahua, 1e-6) / zahuj);
            if (zahui) this.bodyB.angularVelocity.addScaledVector(zahug, this.stiffness * zahui / Math.max(zahua, 1e-6) / zahuj);
        }
        if (zahuj && this.maxTorque > 0) {
            var zahuk = this.bodyB.angularVelocity.clone().sub(this.bodyA.angularVelocity).dot(zahue), zahul = Math.max(-this.maxTorque * zahua, Math.min(this.maxTorque * zahua, (this.motorSpeed - zahuk) / zahuj));
            if (zahuh) this.bodyA.angularVelocity.addScaledVector(zahue, -zahul * zahuh);
            if (zahui) this.bodyB.angularVelocity.addScaledVector(zahue, zahul * zahui);
        }
        this.lastForce = zahud / Math.max(zahua, 1e-6);
        if (this.lastForce > this.breakForce) this.enabled = false;
    }
}

export { HingeJoint };
