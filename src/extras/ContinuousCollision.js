import { faoxomshapeextents } from "../core/index.js";
import { Box3, Quaternion, Vector3 } from "../math/index.js";

function sweptAABB(bodyA, bodyB, margin) {
    margin = margin || 0;
    var previousA = bodyA.previousPosition || bodyA.position;
    var previousB = bodyB.previousPosition || bodyB.position;
    var movementA = (new Vector3).subVectors(bodyA.position, previousA);
    var movementB = bodyB.isStatic ? new Vector3 : (new Vector3).subVectors(bodyB.position, previousB);
    var relative = movementA.sub(movementB);
    if (relative.lengthSq() < 1e-16) return null;
    var a = bodyA.shape.getAABB(previousA, null, bodyA.previousRotation || bodyA.rotation);
    var b = bodyB.shape.getAABB(previousB, null, bodyB.previousRotation || bodyB.rotation);
    var entry = -Infinity, exit = Infinity, axis = -1, sign = 0;
    for (var index = 0; index < 3; index++) {
        var key = index === 0 ? "x" : index === 1 ? "y" : "z";
        var velocity = relative[key];
        var expandedMin = b.min[key] - (a.max[key] - previousA[key]) - margin;
        var expandedMax = b.max[key] + (previousA[key] - a.min[key]) + margin;
        if (Math.abs(velocity) < 1e-12) {
            if (previousA[key] < expandedMin || previousA[key] > expandedMax) return null;
            continue;
        }
        var first = (expandedMin - previousA[key]) / velocity;
        var second = (expandedMax - previousA[key]) / velocity;
        var axisSign = -1;
        if (first > second) { var swap = first; first = second; second = swap; axisSign = 1; }
        if (first > entry) { entry = first; axis = index; sign = axisSign; }
        if (second < exit) exit = second;
        if (entry > exit) return null;
    }
    if (entry < 0 || entry > 1 || exit < 0) return null;
    var normal = new Vector3;
    if (axis === 0) normal.x = sign; else if (axis === 1) normal.y = sign; else normal.z = sign;
    return { toi: entry, normal: normal, relativeMotion: relative };
}

function sweptRotationalAABB(bodyA, bodyB, margin) {
    var previousRotationA = bodyA.previousRotation || bodyA.rotation, previousRotationB = bodyB.previousRotation || bodyB.rotation;
    var angleA = previousRotationA.angleTo(bodyA.rotation), angleB = previousRotationB.angleTo(bodyB.rotation);
    if (angleA + angleB < 1e-8) return null;
    var extentsA = faoxomshapeextents(bodyA.shape), extentsB = faoxomshapeextents(bodyB.shape);
    var arc = angleA * extentsA.length() + angleB * extentsB.length();
    var samples = Math.max(2, Math.min(64, Math.ceil(arc / Math.max(.02, bodyA.ccdMotionThreshold || .5))));
    var previousPositionA = bodyA.previousPosition || bodyA.position, previousPositionB = bodyB.previousPosition || bodyB.position;
    var positionA = new Vector3, positionB = new Vector3, rotationA = new Quaternion, rotationB = new Quaternion, boxA = new Box3, boxB = new Box3;
    function overlapAt(t) {
        positionA.copy(previousPositionA).lerp(bodyA.position, t); positionB.copy(previousPositionB).lerp(bodyB.position, t);
        rotationA.copy(previousRotationA).slerp(bodyA.rotation, t); rotationB.copy(previousRotationB).slerp(bodyB.rotation, t);
        bodyA.shape.getAABB(positionA, boxA, rotationA); bodyB.shape.getAABB(positionB, boxB, rotationB);
        return boxA.intersectsBox(boxB);
    }
    if (overlapAt(0)) return null;
    var lower = 0, upper = 1, found = false;
    for (var index = 1; index <= samples; index++) { upper = index / samples; if (overlapAt(upper)) { lower = (index - 1) / samples; found = true; break; } }
    if (!found) return null;
    for (var iteration = 0; iteration < 10; iteration++) { var middle = (lower + upper) * .5; if (overlapAt(middle)) upper = middle; else lower = middle; }
    overlapAt(upper);
    var centerDelta = positionA.clone().sub(positionB), normal = new Vector3;
    var overlapX = Math.min(boxA.max.x, boxB.max.x) - Math.max(boxA.min.x, boxB.min.x), overlapY = Math.min(boxA.max.y, boxB.max.y) - Math.max(boxA.min.y, boxB.min.y), overlapZ = Math.min(boxA.max.z, boxB.max.z) - Math.max(boxA.min.z, boxB.min.z);
    if (overlapX <= overlapY && overlapX <= overlapZ) normal.x = centerDelta.x < 0 ? -1 : 1; else if (overlapY <= overlapZ) normal.y = centerDelta.y < 0 ? -1 : 1; else normal.z = centerDelta.z < 0 ? -1 : 1;
    return { toi: Math.max(0, upper - (margin || 0)), normal: normal, relativeMotion: bodyA.position.clone().sub(previousPositionA), rotational: true };
}

function sweptPlane(body, plane, margin) {
    var normal = (plane.shape.normal ? plane.shape.normal.clone() : new Vector3(0, 1, 0)).normalize().applyQuaternion(plane.rotation);
    var origin = plane.position.clone().addScaledVector(normal, plane.shape.constant || 0);
    var extents = faoxomshapeextents(body.shape);
    var radius = Math.abs(normal.x) * extents.x + Math.abs(normal.y) * extents.y + Math.abs(normal.z) * extents.z + (margin || 0);
    var previous = body.previousPosition || body.position;
    var previousDistance = previous.clone().sub(origin).dot(normal) - radius;
    var currentDistance = body.position.clone().sub(origin).dot(normal) - radius;
    if (previousDistance <= 0 || currentDistance > 0 || previousDistance === currentDistance) return null;
    var toi = previousDistance / (previousDistance - currentDistance);
    return toi >= 0 && toi <= 1 ? { toi: toi, normal: normal, relativeMotion: body.position.clone().sub(previous) } : null;
}

export { sweptAABB, sweptPlane, sweptRotationalAABB };
