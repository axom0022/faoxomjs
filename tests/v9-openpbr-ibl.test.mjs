import assert from "node:assert/strict";
import { Color } from "../src/math/Color.js";
import { Vector3 } from "../src/math/Vector3.js";
import { OpenPBRMaterial, OPENPBR_VERSION } from "../src/materials/OpenPBRMaterial.js";
import { IBLShadowSystem } from "../src/renderers/IBLShadowSystem.js";

const baseTexture = { id: "base" };
const material = new OpenPBRMaterial({
    version: "1.0",
    base_color: [0.2, 0.3, 0.4],
    base_weight: .8,
    base_metalness: .7,
    base_diffuse_roughness: .2,
    specular_roughness: .35,
    specular_ior: 1.45,
    coat_weight: .5,
    fuzz_weight: .25,
    transmission_weight: .3,
    diffuse_transmission_weight: .2,
    diffuse_transmission_color: [0.5, 0.6, 0.7],
    transmission_depth: 2,
    subsurface_weight: .1,
    subsurface_radius: [1, 2, 3],
    thin_film_weight: .4,
    thin_film_thickness: 450,
    emission_luminance: 10,
    textures: { base_color: baseTexture },
    extras: { source: "fixture" }
});
assert.equal(OPENPBR_VERSION, "1.0");
assert.equal(material.metalness, .7);
assert.equal(material.clearcoat, .5);
assert.equal(material.sheen, .25);
assert.equal(material.diffuseTransmission, .2);
assert.deepEqual(material.toOpenPBR().diffuse_transmission_color, [0.5, 0.6, 0.7]);
assert.equal(material.iridescenceThicknessRange[0], 450);
assert.equal(material.diffuseMap, baseTexture);
assert.equal(material.toOpenPBR().extras.source, "fixture");
assert.throws(() => new OpenPBRMaterial({ version: "2.0" }), /Unsupported/);

const css = new Color().setStyle("rgb(128 128 128)");
assert.ok(css.r > .21 && css.r < .22, "CSS colors ingest as sRGB and convert to linear");
const linear = new Color().setStyle("rgb(128 128 128)", "srgb-linear");
assert.ok(linear.r > .5 && linear.r < .503);

const system = new IBLShadowSystem({ directionCount: 12, maxDistance: 10, dynamicUpdateBudget: 1 });
const probe = system.addProbe(new Vector3());
const blocker = { visible: true, children: [], raycast(raycaster, hits) { hits.push({ distance: 2, object: this }); } };
system.setStaticOccluders([blocker]).bakeStatic();
assert.equal(probe.visibility.every(value => value === 0), true);
assert.equal(system.sample(probe, new Vector3(0, 1, 0)), 0);
system.setStaticOccluders([]).bakeStatic();
assert.equal(system.sample(probe, new Vector3(0, 1, 0)), 1);
system.setDynamicOccluders([blocker]);
assert.equal(system.updateDynamic(), 1);
assert.equal(system.sample(probe, new Vector3(1, 0, 0), { minimum: .1 }), .1);
system.applyToMaterial(probe, new Vector3(1, 0, 0), material, { minimum: .2 });
assert.equal(material.iblShadowVisibility, .2);
const secondProbe = system.addProbe(new Vector3(10, 0, 0));
secondProbe.visibility.fill(1);
assert.ok(system.samplePosition(new Vector3(9, 0, 0), new Vector3(0, 1, 0)) > .9);
const gpuSystem = new IBLShadowSystem({ directionCount: 6, maxDistance: 10, temporalBlend: .5 });
const gpuProbe = gpuSystem.addProbe(new Vector3(2, 3, 4));
await gpuSystem.updateDynamicGPU({ async trace(origins, directions, count, limits) { assert.equal(origins.length, count * 3); assert.equal(directions.length, count * 3); assert.equal(limits.far, 10); return new Float32Array(count).fill(2); } });
assert.equal(gpuProbe.dynamicVisibility[0], .5);
gpuSystem.dispose();
system.dispose();
assert.equal(system.probes.length, 0);

console.log("v9 OpenPBR, CSS color, and IBL shadows: ok");
