import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";
import { BoxGeometry } from "../src/geometries/BoxGeometry.js";

const publicEntries = {
    fast: ["Vector3", "Matrix4", "Object3D", "BoxGeometry"],
    renderer: ["FaoxomRenderer", "RendererPluginRegistry", "defineRendererPlugin"],
    gui3d: ["GUI3DManager", "GUI3DButton", "GUI3DSlider", "GUI3DTextInput", "GUI3DVirtualKeyboard"],
    tooling: ["EngineToolbox", "ToolCommandRegistry", "UndoHistory", "SceneDocumentSerializer"],
    "xr-runtime": ["FaoxomXRRuntime", "XRFeatureRegistry"]
};

for (const [entry, names] of Object.entries(publicEntries)) {
    const module = await import(`faoxomjs/${entry}`);
    for (const name of names) assert.ok(name in module, `${entry} must export ${name}`);
}

const root = await import("faoxomjs");
for (const name of ["FaoxomRenderer", "GUI3DManager", "EngineToolbox", "FaoxomXRRuntime"]) {
    assert.ok(name in root, `root must expose ${name}`);
}

const cases = [
    [1, 1, 1, 1, 1, 1],
    [1, 2, 3, 2, 3, 4],
    [0, 0, 0, 1, 1, 1],
    [-1, 2, -3, 2, 2, 2],
    [2, 4, 6, 8, 7, 6]
];
for (const values of cases) {
    const geometry = new BoxGeometry(...values);
    const [, , , sx, sy, sz] = values;
    const vertices = 2 * ((sz + 1) * (sy + 1) + (sx + 1) * (sz + 1) + (sx + 1) * (sy + 1));
    const indices = 12 * (sz * sy + sx * sz + sx * sy);
    assert.equal(geometry.type, "BoxGeometry");
    assert.equal(geometry.attributes.position.count, vertices);
    assert.equal(geometry.attributes.normal.count, vertices);
    assert.equal(geometry.attributes.uv.count, vertices);
    assert.equal(geometry.index.length, indices);
    assert.deepEqual(geometry.groups.map(group => group.materialIndex), [0, 1, 2, 3, 4, 5]);
    assert.equal(geometry.groups.reduce((sum, group) => sum + group.count, 0), indices);
    assert.equal(geometry.boundingBox.min.x, -Math.abs(values[0]) / 2);
    assert.equal(geometry.boundingBox.max.z, Math.abs(values[2]) / 2);
    assert.ok(geometry.toNonIndexed().attributes.position.count === indices);
}

const outputDirectory = await mkdtemp(join(tmpdir(), "faoxom-entry-gate-"));
const budgets = { fast: 1500, renderer: 3000, gui3d: 7000, tooling: 6500, "xr-runtime": 4500 };
const bundles = {};
try {
    const result = await build({
        entryPoints: Object.keys(publicEntries).map(name => `esm/${name}.js`),
        outdir: outputDirectory,
        bundle: true,
        splitting: true,
        format: "esm",
        platform: "browser",
        target: "es2020",
        minify: true,
        metafile: true,
        external: ["node:*"],
        logLevel: "silent"
    });
    for (const name of Object.keys(publicEntries)) {
        const path = join(outputDirectory, `${name}.js`);
        const bytes = (await stat(path)).size;
        const gzipBytes = gzipSync(await readFile(path), { level: 9 }).byteLength;
        assert.ok(gzipBytes <= budgets[name], `${name} initial chunk ${gzipBytes} exceeds ${budgets[name]} gzip bytes`);
        bundles[name] = { bytes, gzipBytes, budgetGzipBytes: budgets[name] };
    }
    const rendererOutput = Object.entries(result.metafile.outputs).find(([path]) => path.endsWith("/renderer.js"))?.[1];
    assert.ok(rendererOutput, "renderer output metadata must exist");
    assert.ok(rendererOutput.imports.some(item => item.kind === "dynamic-import"), "renderer backends must stay dynamically split");
} finally {
    await rm(outputDirectory, { recursive: true, force: true });
}

console.log(JSON.stringify({
    format: "faoxom-v12-public-entries-1",
    entries: Object.keys(publicEntries),
    geometryCases: cases.length,
    bundles,
    correctness: true
}, null, 2));
