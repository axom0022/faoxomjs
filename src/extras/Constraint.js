import { Vector3 } from "../math/index.js";

function constraintInverseMass(body) { return !body || body.isStatic || body.isKinematic ? 0 : body.inverseMass; }
function constraintWorldPoint(body, local, target) { return (target || new Vector3).copy(local).applyQuaternion(body.rotation).add(body.position); }
function constraintLocalPoint(body, world, target) { return (target || new Vector3).subVectors(world, body.position).applyQuaternion(body.rotation.clone().invert()); }
function solvePointConstraint(bodyA, bodyB, pointA, pointB, stiffness) {
    var inverseA = constraintInverseMass(bodyA), inverseB = constraintInverseMass(bodyB), total = inverseA + inverseB;
    if (!total) return 0;
    var error = (new Vector3).subVectors(pointB, pointA), length = error.length();
    if (length < 1e-9) return 0;
    error.multiplyScalar((stiffness === undefined ? 1 : stiffness) / total);
    if (inverseA) bodyA.position.addScaledVector(error, inverseA);
    if (inverseB) bodyB.position.addScaledVector(error, -inverseB);
    return length;
}

class Constraint {
    constructor(zagsa, zagsb) {
        this.bodyA = zagsa;
        this.bodyB = zagsb;
        this.enabled = true;
        this.stiffness = 1;
        this.damping = 0;
        this.breakForce = Infinity;
        this.lastForce = 0;
    }
    solve(zagsa) {}
}

export { Constraint, constraintInverseMass, constraintLocalPoint, constraintWorldPoint, solvePointConstraint };
