import { Quaternion, Vector3, faoxomclamp } from "../math/index.js";
import { Constraint, constraintInverseMass } from "./Constraint.js";

const D6_FREE = "free", D6_LIMITED = "limited", D6_LOCKED = "locked";

class D6Joint extends Constraint {
    constructor(bodyA, bodyB, options) {
        super(bodyA, bodyB); options = options || {};
        this.localFrameA = options.localFrameA ? options.localFrameA.clone() : new Quaternion;
        this.referencePosition = bodyB.position.clone().sub(bodyA.position).applyQuaternion(bodyA.rotation.clone().multiply(this.localFrameA).invert());
        this.referenceRotation = bodyA.rotation.clone().invert().multiply(bodyB.rotation);
        this.linear = [0, 1, 2].map(() => ({ mode: D6_LOCKED, min: 0, max: 0, motorVelocity: 0, maxForce: 0 }));
        this.angular = [0, 1, 2].map(() => ({ mode: D6_LOCKED, min: 0, max: 0, motorVelocity: 0, maxForce: 0 }));
        if (options.linear) for (var i = 0; i < 3; i++) if (options.linear[i]) Object.assign(this.linear[i], options.linear[i]);
        if (options.angular) for (var j = 0; j < 3; j++) if (options.angular[j]) Object.assign(this.angular[j], options.angular[j]);
    }
    setLinearAxis(axis, mode, min, max) { Object.assign(this.linear[axis], { mode: mode, min: min === undefined ? 0 : min, max: max === undefined ? 0 : max }); return this; }
    setAngularAxis(axis, mode, min, max) { Object.assign(this.angular[axis], { mode: mode, min: min === undefined ? 0 : min, max: max === undefined ? 0 : max }); return this; }
    setLinearMotor(axis, velocity, maxForce) { this.linear[axis].motorVelocity = velocity || 0; this.linear[axis].maxForce = Math.max(0, maxForce || 0); return this; }
    setAngularMotor(axis, velocity, maxTorque) { this.angular[axis].motorVelocity = velocity || 0; this.angular[axis].maxForce = Math.max(0, maxTorque || 0); return this; }
    solve(dt) {
        var invA = constraintInverseMass(this.bodyA), invB = constraintInverseMass(this.bodyB), total = invA + invB;
        if (!total) return;
        var axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
        var frame = this.bodyA.rotation.clone().multiply(this.localFrameA), delta = this.bodyB.position.clone().sub(this.bodyA.position);
        var maxError = 0;
        for (var axisIndex = 0; axisIndex < 3; axisIndex++) {
            var axis = axes[axisIndex].clone().applyQuaternion(frame), setting = this.linear[axisIndex], reference = this.referencePosition[axisIndex === 0 ? "x" : axisIndex === 1 ? "y" : "z"];
            var value = delta.dot(axis) - reference, target = value;
            if (setting.mode === D6_LOCKED) target = 0; else if (setting.mode === D6_LIMITED) target = faoxomclamp(value, setting.min, setting.max);
            var error = value - target; maxError = Math.max(maxError, Math.abs(error));
            if (setting.mode !== D6_FREE && Math.abs(error) > 1e-9) {
                var correction = error * this.stiffness / total;
                if (invA) this.bodyA.position.addScaledVector(axis, correction * invA);
                if (invB) this.bodyB.position.addScaledVector(axis, -correction * invB);
            }
            if (setting.maxForce > 0) {
                var relativeVelocity = this.bodyB.velocity.clone().sub(this.bodyA.velocity).dot(axis), impulse = faoxomclamp((setting.motorVelocity - relativeVelocity) / total, -setting.maxForce * dt, setting.maxForce * dt);
                if (invA) this.bodyA.velocity.addScaledVector(axis, -impulse * invA);
                if (invB) this.bodyB.velocity.addScaledVector(axis, impulse * invB);
            }
        }
        var relativeRotation = this.bodyA.rotation.clone().invert().multiply(this.bodyB.rotation).multiply(this.referenceRotation.clone().invert());
        var sign = relativeRotation.w < 0 ? -1 : 1, angularError = new Vector3(relativeRotation.x * 2 * sign, relativeRotation.y * 2 * sign, relativeRotation.z * 2 * sign).applyQuaternion(this.localFrameA.clone().invert());
        for (var angularIndex = 0; angularIndex < 3; angularIndex++) {
            var angularAxis = axes[angularIndex].clone().applyQuaternion(frame), angularSetting = this.angular[angularIndex], key = angularIndex === 0 ? "x" : angularIndex === 1 ? "y" : "z", angle = angularError[key], angularTarget = angle;
            if (angularSetting.mode === D6_LOCKED) angularTarget = 0; else if (angularSetting.mode === D6_LIMITED) angularTarget = faoxomclamp(angle, angularSetting.min, angularSetting.max);
            var angleError = angle - angularTarget; maxError = Math.max(maxError, Math.abs(angleError));
            if (angularSetting.mode !== D6_FREE && Math.abs(angleError) > 1e-9) {
                var angularCorrection = angleError * this.stiffness / Math.max(dt, 1e-6) / total;
                if (invA) this.bodyA.angularVelocity.addScaledVector(angularAxis, angularCorrection * invA);
                if (invB) this.bodyB.angularVelocity.addScaledVector(angularAxis, -angularCorrection * invB);
            }
            if (angularSetting.maxForce > 0) {
                var relativeAngular = this.bodyB.angularVelocity.clone().sub(this.bodyA.angularVelocity).dot(angularAxis), angularImpulse = faoxomclamp((angularSetting.motorVelocity - relativeAngular) / total, -angularSetting.maxForce * dt, angularSetting.maxForce * dt);
                if (invA) this.bodyA.angularVelocity.addScaledVector(angularAxis, -angularImpulse * invA);
                if (invB) this.bodyB.angularVelocity.addScaledVector(angularAxis, angularImpulse * invB);
            }
        }
        this.lastForce = maxError / Math.max(dt, 1e-6);
        if (this.lastForce > this.breakForce) this.enabled = false;
    }
}

export { D6Joint, D6_FREE, D6_LIMITED, D6_LOCKED };
