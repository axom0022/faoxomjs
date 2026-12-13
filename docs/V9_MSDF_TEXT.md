# v9 MSDF text

`MSDFFont` consumes `msdf-atlas-gen` JSON metadata and an atlas texture. `MSDFText` builds one indexed quad per visible glyph, applies advances and kerning, supports multiline left/center/right alignment, and renders the median RGB signed distance with derivative-based antialiasing.

The constructor now requires real atlas metadata and a texture. It no longer rasterizes ordinary Canvas 2D text while presenting that output as MSDF.

```js
const font = new MSDFFont(metadata, atlasTexture);
const label = new MSDFText("FaoxomJS", {
  font,
  fontSize: 1,
  align: "center",
  color: 0xffffff
});
```

The built-in shader targets WebGL 2 because it uses standard derivatives for scale-aware smoothing. Atlas generation, font shaping, bidirectional layout, fallback-font selection, and complex-script shaping are offline/application responsibilities. Unicode code points and atlas-provided kerning are supported; full OpenType shaping is not bundled in the zero-dependency core.
