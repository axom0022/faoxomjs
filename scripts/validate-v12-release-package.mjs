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
    const installedRenderer = JSON.parse(await readFile(join(consumer, "node_modules/faoxomjs-renderer/package.json"), "utf8"));
    assert.equal(installed.version, manifest.version);
    assert.match(installed.version, /^13\./);
    assert.equal(installedRenderer.version, manifest.dependencies["faoxomjs-renderer"], "clean install must resolve the exact certified Renderer release");
    const entrypoints = [ "faoxomjs", "faoxomjs/namespace", "faoxomjs/kernel", "faoxomjs/rendering", "faoxomjs/math", "faoxomjs/core", "faoxomjs/decoders", "faoxomjs/performance", "faoxomjs/runtime", "faoxomjs/world", "faoxomjs/geometry", "faoxomjs/materials", "faoxomjs/modeling", "faoxomjs/textures", "faoxomjs/lighting", "faoxomjs/postprocessing", "faoxomjs/physics", "faoxomjs/physxom", "faoxomjs/compute", "faoxomjs/loaders", "faoxomjs/audio", "faoxomjs/animation", "faoxomjs/xr", "faoxomjs/react", "faoxomjs/react-fiber", "faoxomjs/controls" ];
    const probe = join(consumer, "probe.mjs"), probeSource = `import assert from 'node:assert/strict';const entries=${JSON.stringify(entrypoints)};const counts={};for(const entry of entries){const value=await import(entry);counts[entry]=Object.keys(value).length;if(!counts[entry])throw new Error("empty entrypoint "+entry)}const [engine,renderer,rendering,direct,directTarget,runtime,modeling]=await Promise.all([import('faoxomjs'),import('faoxomjs-renderer'),import('faoxomjs/rendering'),import('faoxomjs-renderer/WebGLRenderer'),import('faoxomjs-renderer/WebGLRenderTarget'),import('faoxomjs/runtime'),import('faoxomjs/modeling')]);for(const name of ['VersionedSchemaRegistry','PersistentProjectStore','DeterministicTickRuntime','AtomicGenerationStore','CopyOnWritePageArena','GenerationalHandlePool','CausalMutationGraph'])assert.equal(typeof runtime[name],'function',name);const arena=new runtime.CopyOnWritePageArena({pageSize:256,maximumBytes:4096});arena.reserve(512);arena.write('main',0,new Uint8Array([1,2,3]));arena.fork('branch').write('branch',0,new Uint8Array([9]));assert.deepEqual(Array.from(arena.read('main',0,3)),[1,2,3]);for(const name of ['AttributeDefinition','AttributeDomainMesh','AttributeTransfer','PagedAttributeStore'])assert.equal(typeof modeling[name],'function',name);const attributes=new modeling.PagedAttributeStore(1024,{pageSize:256,maximumBytes:65536}).define('weight',{type:'float32'});attributes.transaction('packed-edit',store=>store.editRange('weight',0,1024,(value,index)=>[index/1024]));const packedFingerprint=attributes.fingerprint();assert.equal(attributes.undo(),true);assert.equal(attributes.redo(),true);assert.equal(attributes.fingerprint(),packedFingerprint);const names=Object.keys(renderer).sort();assert.equal(names.length,52);for(const name of names){assert.ok(name in engine);assert.strictEqual(engine[name],renderer[name])}assert.strictEqual(engine.WebGLRenderer,direct.WebGLRenderer);assert.strictEqual(engine.WebGLRenderTarget,directTarget.WebGLRenderTarget);assert.strictEqual(rendering.WebGLRenderer,renderer.WebGLRenderer);console.log(JSON.stringify(counts));`;
    await writeFile(probe, probeSource);
    const counts = JSON.parse(execFileSync(process.execPath, [ pathToFileURL(probe).pathname ], { cwd: consumer, encoding: "utf8" }));
    assert.equal(Object.keys(counts).length, entrypoints.length);
    assert.ok(pack.size < 6 * 1024 * 1024);
    console.log(JSON.stringify({ format: "faoxom-v13-release-package-validation-1", passed: true, version: installed.version, packedBytes: pack.size, unpackedBytes: pack.unpackedSize, files: pack.entryCount, entrypoints: counts }, null, 2));
} finally { await rm(temporary, { recursive: true, force: true }); }
