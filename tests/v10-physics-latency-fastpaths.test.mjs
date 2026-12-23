import assert from "node:assert/strict";
import { faoxomshapevertices } from "../src/core/faoxomshapevertices.js";
import { CollisionShape } from "../src/extras/CollisionShape.js";
import { RigidBody } from "../src/extras/RigidBody.js";
import { faoxomcollisioncontact } from "../src/extras/faoxomcollisioncontact.js";
import { Vector3 } from "../src/math/Vector3.js";

const shape = new CollisionShape("box", { width: 2, height: 4, depth: 6 });
const first = faoxomshapevertices(shape);
assert.equal(faoxomshapevertices(shape), first, "unchanged primitive vertices are reused");
shape.size.x = 4;
const resized = faoxomshapevertices(shape);
assert.notEqual(resized, first, "size mutation invalidates primitive vertices");
assert.equal(resized[0].x, -2);

const a = new RigidBody({ mass: 0, shape: new CollisionShape("box"), position: new Vector3(0, 0, 0) });
const b = new RigidBody({ mass: 1, shape: new CollisionShape("box"), position: new Vector3(0, .75, 0) });
const contact = faoxomcollisioncontact(a, b);
assert.ok(contact);
assert.deepEqual(contact.normal.toArray(), [0, 1, 0]);
assert.ok(Math.abs(contact.penetration - .25) < 1e-12);
console.log("v10 physics latency fast paths: ok");
