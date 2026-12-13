import assert from "node:assert/strict";
import { MSDFFont } from "../src/loaders/MSDFFont.js";
import { MSDFText } from "../src/loaders/MSDFText.js";
import { Texture } from "../src/textures/Texture.js";

const metadata = {
    atlas: { width: 64, height: 32, distanceRange: 4 },
    metrics: { lineHeight: 1.2 },
    glyphs: [
        { unicode: 65, glyphIndex: 10, advance: .7, planeBounds: { left: 0, bottom: 0, right: .6, top: 1 }, atlasBounds: { left: 0, bottom: 0, right: 16, top: 24 } },
        { unicode: 66, advance: .65, planeBounds: { left: 0, bottom: 0, right: .55, top: 1 }, atlasBounds: { left: 16, bottom: 0, right: 32, top: 24 } },
        { unicode: 63, advance: .5, planeBounds: { left: 0, bottom: 0, right: .4, top: 1 }, atlasBounds: { left: 32, bottom: 0, right: 48, top: 24 } }
    ],
    kerning: [{ unicode1: 65, unicode2: 66, advance: -.05 }]
};
const texture = new Texture({ width: 64, height: 32 });
const font = new MSDFFont(metadata, texture);
assert.equal(font.glyph(65).advance, .7);
assert.equal(font.kerning(65, 66), -.05);
assert.equal(font.glyphById(10).unicode, 65);
const text = new MSDFText("AB\nA", { font, fontSize: 2, align: "center" });
assert.equal(text.layout.glyphs, 3);
assert.equal(text.layout.lines, 2);
assert.equal(text.geometry.attributes.position.count, 12);
assert.equal(text.geometry.index.length, 18);
assert.equal(text.material.type, "ShaderMaterial");
assert.match(text.material.fragmentShader, /median3/);
assert.equal(text.material.glslVersion, "300 es");
text.setText("A?");
assert.equal(text.layout.glyphs, 2);
const shaped = new MSDFText("ffi", { font, shaper: { shape(value, options) { assert.equal(value, "ffi"); assert.equal(options.language, "und"); return [{ glyphId: 10, cluster: 0, advance: 1.25, xOffset: .1 }]; } } });
assert.equal(shaped.layout.glyphs, 1);
assert.equal(shaped.layout.width, 1.25);
assert.throws(() => shaped.setShaper({ shape: async () => [] }), /synchronous/);
assert.throws(() => new MSDFText("bad"), /MSDFFont/);
assert.throws(() => new MSDFFont({}, texture), /metadata/);

console.log("v9 MSDF text: ok");
