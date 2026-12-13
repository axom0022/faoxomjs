import { Texture } from "../textures/index.js";

class MSDFFont {
    constructor(metadata, texture = null) {
        if (!metadata || !metadata.atlas || !Array.isArray(metadata.glyphs)) throw new TypeError("MSDFFont requires msdf-atlas-gen JSON metadata");
        this.metadata = metadata;
        this.atlas = metadata.atlas;
        this.metrics = metadata.metrics || {};
        this.texture = texture instanceof Texture || texture?.isTexture ? texture : texture ? new Texture(texture) : null;
        if (this.texture) this.texture.needsUpdate = true;
        this.glyphs = new Map();
        this.glyphIds = new Map();
        this.kernings = new Map();
        for (let index = 0; index < metadata.glyphs.length; index++) {
            const glyph = metadata.glyphs[index];
            this.glyphs.set(Number(glyph.unicode), glyph);
            this.glyphIds.set(Number(glyph.glyphIndex ?? glyph.index ?? glyph.id ?? index), glyph);
        }
        for (const kerning of metadata.kerning || []) this.kernings.set(Number(kerning.unicode1) + ":" + Number(kerning.unicode2), Number(kerning.advance) || 0);
        this.isMSDFFont = true;
    }
    glyph(codePoint) { return this.glyphs.get(codePoint) || this.glyphs.get(0xfffd) || this.glyphs.get(63) || null; }
    glyphById(glyphId) { return this.glyphIds.get(Number(glyphId)) || null; }
    kerning(left, right) { return this.kernings.get(left + ":" + right) || 0; }
}

export { MSDFFont };
