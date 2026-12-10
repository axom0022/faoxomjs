import { Geometry } from "../geometries/index.js";
import { ShaderMaterial } from "../materials/index.js";
import { Color, Vector2 } from "../math/index.js";
import { Mesh } from "../objects/index.js";
import { MSDFFont } from "./MSDFFont.js";

const vertexShader = `
attribute vec3 position;
attribute vec2 uv;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
varying vec2 vUv;
void main(){
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;

const fragmentShader = `
precision highp float;
uniform sampler2D map;
uniform vec3 color;
uniform float opacity;
uniform float pxRange;
uniform vec2 atlasSize;
uniform float threshold;
varying vec2 vUv;
float median3(float r,float g,float b){return max(min(r,g),min(max(r,g),b));}
void main(){
    vec3 sampleValue=texture2D(map,vUv).rgb;
    float signedDistance=median3(sampleValue.r,sampleValue.g,sampleValue.b)-threshold;
    vec2 unitRange=vec2(pxRange)/atlasSize;
    float screenRange=max(0.5*dot(unitRange,1.0/fwidth(vUv)),1.0);
    float alpha=clamp(screenRange*signedDistance+0.5,0.0,1.0)*opacity;
    if(alpha<=0.001) discard;
    gl_FragColor=vec4(color,alpha);
}`;

class MSDFText extends Mesh {
    constructor(text = "", options = {}) {
        const font = options.font instanceof MSDFFont ? options.font : options.font ? new MSDFFont(options.font, options.texture) : null;
        if (!font || !font.texture) throw new TypeError("MSDFText requires an MSDFFont with an atlas texture");
        const geometry = new Geometry();
        const material = options.material || new ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: {
                map: { value: font.texture },
                color: { value: options.color instanceof Color ? options.color : new Color(options.color === undefined ? 0xffffff : options.color) },
                opacity: { value: options.opacity === undefined ? 1 : options.opacity },
                pxRange: { value: Number(font.atlas.distanceRange) || 4 },
                atlasSize: { value: new Vector2(Number(font.atlas.width) || 1, Number(font.atlas.height) || 1) },
                threshold: { value: options.threshold === undefined ? .5 : options.threshold }
            },
            transparent: true,
            glslVersion: "300 es",
            depthTest: options.depthTest !== false,
            depthWrite: options.depthWrite === true,
            side: options.side || "double"
        });
        super(geometry, material);
        this.type = "MSDFText";
        this.isMSDFText = true;
        this.font = font;
        this.text = String(text);
        this.fontSize = options.fontSize === undefined ? 1 : options.fontSize;
        this.lineHeight = options.lineHeight || (font.metrics.lineHeight || 1) * this.fontSize;
        this.letterSpacing = options.letterSpacing || 0;
        this.align = options.align || "left";
        this.flipY = options.flipY !== false;
        this.shaper = options.shaper || null;
        this.direction = options.direction || "auto";
        this.language = options.language || "und";
        this.script = options.script || "auto";
        this.features = options.features || {};
        this.layout = null;
        this.updateGeometry();
    }
    measureLines() {
        const lines = this.text.split("\n");
        return lines.map((line, lineIndex) => {
            let items;
            if (this.shaper) {
                if (typeof this.shaper.shape !== "function") throw new TypeError("MSDFText shaper requires shape(text, options)");
                items = this.shaper.shape(line, { font: this.font, direction: this.direction, language: this.language, script: this.script, features: this.features, lineIndex });
                if (items && typeof items.then === "function") throw new TypeError("MSDFText shaper must be synchronous; shape asynchronously before constructing text");
                if (!Array.isArray(items)) throw new TypeError("MSDFText shaper must return an array of positioned glyphs");
                items = items.map((item, index) => {
                    const code = Number(item.codePoint ?? item.unicode);
                    const glyph = item.glyph || (item.glyphId !== undefined ? this.font.glyphById(item.glyphId) : this.font.glyph(code));
                    return { code, glyph, glyphId: item.glyphId, cluster: item.cluster ?? index, advance: Number(item.advance ?? item.xAdvance ?? glyph?.advance ?? 0), xOffset: Number(item.xOffset || 0), yOffset: Number(item.yOffset || 0) };
                });
            } else {
                const codes = Array.from(line, character => character.codePointAt(0));
                items = codes.map((code, index) => { const glyph = this.font.glyph(code); return { code, glyph, cluster: index, advance: Number(glyph?.advance) || 0, xOffset: 0, yOffset: 0 }; });
                for (let index = 0; index + 1 < items.length; index++) items[index].advance += this.font.kerning(items[index].code, items[index + 1].code);
            }
            let width = 0;
            for (let index = 0; index < items.length; index++) width += items[index].advance * this.fontSize + (index + 1 < items.length ? this.letterSpacing : 0);
            return { items, codes: items.map(item => item.code), width };
        });
    }
    updateGeometry() {
        const positions = [], uvs = [], indices = [];
        const lines = this.measureLines();
        const atlasWidth = Number(this.font.atlas.width) || 1;
        const atlasHeight = Number(this.font.atlas.height) || 1;
        let glyphCount = 0;
        for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
            const line = lines[lineIndex];
            let x = this.align === "center" ? -line.width * .5 : this.align === "right" ? -line.width : 0;
            const baseline = -lineIndex * this.lineHeight;
            for (let index = 0; index < line.items.length; index++) {
                const item = line.items[index];
                const glyph = item.glyph;
                if (!glyph) { x += item.advance * this.fontSize + (index + 1 < line.items.length ? this.letterSpacing : 0); continue; }
                const plane = glyph.planeBounds;
                const atlas = glyph.atlasBounds;
                if (plane && atlas) {
                    const left = x + (plane.left + item.xOffset) * this.fontSize;
                    const right = x + (plane.right + item.xOffset) * this.fontSize;
                    const bottom = baseline + (plane.bottom + item.yOffset) * this.fontSize;
                    const top = baseline + (plane.top + item.yOffset) * this.fontSize;
                    const u0 = atlas.left / atlasWidth, u1 = atlas.right / atlasWidth;
                    const rawV0 = atlas.bottom / atlasHeight, rawV1 = atlas.top / atlasHeight;
                    const v0 = this.flipY ? 1 - rawV0 : rawV0;
                    const v1 = this.flipY ? 1 - rawV1 : rawV1;
                    positions.push(left, bottom, 0, right, bottom, 0, right, top, 0, left, top, 0);
                    uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
                    const base = glyphCount * 4;
                    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
                    glyphCount++;
                }
                x += item.advance * this.fontSize;
                if (index + 1 < line.items.length) x += this.letterSpacing;
            }
        }
        this.geometry.setAttribute("position", new Float32Array(positions), 3);
        this.geometry.setAttribute("uv", new Float32Array(uvs), 2);
        this.geometry.setIndex(glyphCount * 4 > 65535 ? new Uint32Array(indices) : new Uint16Array(indices));
        this.geometry.computeBounds();
        this.layout = { lines: lines.length, glyphs: glyphCount, width: Math.max(0, ...lines.map(line => line.width)), height: lines.length * this.lineHeight };
        return this;
    }
    setText(text) { this.text = String(text); return this.updateGeometry(); }
    setShaper(shaper, options = {}) { this.shaper = shaper || null; if (options.direction) this.direction = options.direction; if (options.language) this.language = options.language; if (options.script) this.script = options.script; if (options.features) this.features = options.features; return this.updateGeometry(); }
    setColor(color) { this.material.uniforms.color.value.set(color); return this; }
    setOpacity(opacity) { this.material.uniforms.opacity.value = opacity; return this; }
}

export { MSDFText };
