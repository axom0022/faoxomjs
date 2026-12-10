import assert from "node:assert/strict";
import { PhysicalMaterial } from "../src/materials/PhysicalMaterial.js";
import { Vector3 } from "../src/math/Vector3.js";
import { WebGLRenderer } from "../src/renderers/WebGLRenderer.js";

const map = { id: "diffuse-transmission" };
const material = new PhysicalMaterial({ diffuseTransmission: .75, diffuseTransmissionColor: 0xff8040, diffuseTransmissionMap: map, thickness: 2, attenuationDistance: 4 });
assert.equal(material.diffuseTransmission, .75);
assert.equal(material.diffuseTransmissionMap, map);
const front = material.evalDiffuseTransmission(new Vector3(0, 1, 0), new Vector3(0, -1, 0));
const back = material.evalDiffuseTransmission(new Vector3(0, 1, 0), new Vector3(0, 1, 0));
assert.ok(front > 0 && front < .75 / Math.PI);
assert.equal(back, 0);
const clone = material.clone();
assert.equal(clone.diffuseTransmission, .75);
assert.notEqual(clone.diffuseTransmissionColor, material.diffuseTransmissionColor);

const source = WebGLRenderer.prototype.getProgram.toString();
assert.ok(typeof source === "string");
const rendererSource = await import("node:fs").then(fs => fs.readFileSync(new URL("../src/renderers/WebGLRenderer.js", import.meta.url), "utf8"));
assert.match(rendererSource, /uniform float diffuseTransmission/);
assert.match(rendererSource, /backNdotL/);
assert.match(rendererSource, /1\.0-diffuseTrans/);
console.log("v9 diffuse transmission: ok");
