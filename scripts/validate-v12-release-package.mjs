import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const root = new URL("../", import.meta.url), manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")), temporary = await mkdtemp(join(tmpdir(), "faoxom-v13-consumer-"));
try {
    const packText = execFileSync("npm", [ "pack", "--json", "--pack-destination", temporary ], { cwd: root, encoding: "utf8", stdio: [ "ignore", "pipe", "pipe" ] }), pack = JSON.parse(packText)[0], tarball = join(temporary, pack.filename), consumer = join(temporary, "consumer");
    execFileSync("mkdir", [ "-p", consumer ]);
    await writeFile(join(consumer, "package.json"), JSON.stringify({ name: "faoxom-v13-clean-consumer", private: true, type: "module" }));
    execFileSync("npm", [ "install", "--ignore-scripts", "--no-audit", "--no-fund", tarball, "react@19.2.0" ], { cwd: consumer, stdio: "ignore" });
    const installed = JSON.parse(await readFile(join(consumer, "node_modules/faoxomjs/package.json"), "utf8"));
    assert.equal(installed.version, manifest.version);
    assert.match(installed.version, /^13\./);
    const entrypoints = [ "faoxomjs", "faoxomjs/namespace", "faoxomjs/kernel", "faoxomjs/rendering", "faoxomjs/math", "faoxomjs/core", "faoxomjs/decoders", "faoxomjs/performance", "faoxomjs/runtime", "faoxomjs/world", "faoxomjs/geometry", "faoxomjs/materials", "faoxomjs/modeling", "faoxomjs/textures", "faoxomjs/lighting", "faoxomjs/postprocessing", "faoxomjs/physics", "faoxomjs/physxom", "faoxomjs/compute", "faoxomjs/loaders", "faoxomjs/audio", "faoxomjs/animation", "faoxomjs/xr", "faoxomjs/react", "faoxomjs/react-fiber", "faoxomjs/controls" ];
    const probe = join(consumer, "probe.mjs"), probeSource = `import assert from 'node:assert/strict';const entries=${JSON.stringify(entrypoints)};const counts={};for(const entry of entries){const value=await import(entry);counts[entry]=Object.keys(value).length;if(!counts[entry])throw new Error("empty entrypoint "+entry)}const [engine,renderer,rendering]=await Promise.all([import('faoxomjs'),import('faoxomjs-renderer'),import('faoxomjs/rendering')]);for(const name of ['WebGLRenderer','Scene','PerspectiveCamera','Mesh','Material','Texture','Vector3'])assert.strictEqual(engine[name],renderer[name]);assert.strictEqual(rendering.WebGLRenderer,renderer.WebGLRenderer);console.log(JSON.stringify(counts));`;
    await writeFile(probe, probeSource);
    const counts = JSON.parse(execFileSync(process.execPath, [ pathToFileURL(probe).pathname ], { cwd: consumer, encoding: "utf8" }));
    assert.equal(Object.keys(counts).length, entrypoints.length);
    assert.ok(pack.size < 6 * 1024 * 1024);
    console.log(JSON.stringify({ format: "faoxom-v13-release-package-validation-1", passed: true, version: installed.version, packedBytes: pack.size, unpackedBytes: pack.unpackedSize, files: pack.entryCount, entrypoints: counts }, null, 2));
} finally { await rm(temporary, { recursive: true, force: true }); }
