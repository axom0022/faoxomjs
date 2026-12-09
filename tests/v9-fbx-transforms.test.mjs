import assert from "node:assert/strict";
import { applyFBXTransform, fbxGeometricTransform, fbxLocalTransform, fbxRotationOrder } from "../src/loaders/FBXTransform.js";
import { Group } from "../src/objects/Group.js";
import { Vector3 } from "../src/math/Vector3.js";

function node(properties) {
    return {
        children: [{
            name: "Properties70",
            properties: [],
            children: Object.entries(properties).map(([name, value]) => ({ name: "P", properties: [name, "", "", "", ...(Array.isArray(value) ? value : [value])], children: [] }))
        }]
    };
}

const model = node({
    "Lcl Translation": [1, 2, 3],
    "Lcl Rotation": [0, 0, 90],
    "Lcl Scaling": [1, 1, 1],
    "RotationPivot": [1, 0, 0],
    "RotationOrder": [5],
    "PreRotation": [0, 0, 0],
    "PostRotation": [0, 0, 0]
});
assert.equal(fbxRotationOrder(model), "ZYX");
const transformedOrigin = new Vector3().applyMatrix4(fbxLocalTransform(model));
assert.ok(Math.abs(transformedOrigin.x - 2) < 1e-9);
assert.ok(Math.abs(transformedOrigin.y - 1) < 1e-9);
assert.ok(Math.abs(transformedOrigin.z - 3) < 1e-9);
const object = applyFBXTransform(model, new Group());
object.updateMatrix();
const decomposedOrigin = new Vector3().applyMatrix4(object.matrix);
assert.ok(decomposedOrigin.distanceTo(transformedOrigin) < 1e-9);

const geometricNode = node({ GeometricTranslation: [4, 5, 6], GeometricRotation: [0, 0, 0], GeometricScaling: [2, 3, 4] });
const geometricPoint = new Vector3(1, 1, 1).applyMatrix4(fbxGeometricTransform(geometricNode));
assert.deepEqual(geometricPoint.toArray(), [6, 8, 10]);

console.log("v9 FBX transforms: ok");
