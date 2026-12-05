import assert from "node:assert/strict";
import { BoxGeometry, CSG, CSG_EPSILON } from "../src/geometries/index.js";

function volume(geometry) {
    const position = geometry.attributes.position.array;
    let value = 0;
    for (let i = 0; i < position.length; i += 9) {
        const ax = position[i], ay = position[i + 1], az = position[i + 2];
        const bx = position[i + 3], by = position[i + 4], bz = position[i + 5];
        const cx = position[i + 6], cy = position[i + 7], cz = position[i + 8];
        value += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    }
    return Math.abs(value / 6);
}

const a = new BoxGeometry(2, 2, 2);
const b = new BoxGeometry(2, 2, 2).translate(1, 0, 0);
const union = CSG.union(a, b), subtraction = CSG.subtract(a, b), intersection = CSG.intersect(a, b);
assert.ok(Math.abs(volume(union) - 12) < 1e-4);
assert.ok(Math.abs(volume(subtraction) - 4) < 1e-4);
assert.ok(Math.abs(volume(intersection) - 4) < 1e-4);
assert.deepEqual([ union.boundingBox.min.x, union.boundingBox.max.x ], [ -1, 2 ]);
assert.deepEqual([ intersection.boundingBox.min.x, intersection.boundingBox.max.x ], [ 0, 1 ]);
for (const geometry of [ union, subtraction, intersection ]) {
    assert.ok(geometry.attributes.position.array.length > 0);
    assert.equal(geometry.attributes.position.array.length, geometry.attributes.normal.array.length);
    assert.equal(geometry.attributes.uv.array.length * 3, geometry.attributes.position.array.length * 2);
    assert.ok(Array.from(geometry.attributes.position.array).every(Number.isFinite));
    assert.ok(geometry.userData.csg.triangles > 0);
}
const fluent = CSG.fromGeometry(a).subtract(b).toGeometry({ uv: false });
assert.equal(fluent.attributes.uv, undefined);
assert.ok(Math.abs(volume(fluent) - 4) < 1e-4);
assert.equal(CSG_EPSILON, 1e-5);
assert.throws(() => CSG.fromGeometry({}), /position attribute/);
console.log("CSG geometry passed");
