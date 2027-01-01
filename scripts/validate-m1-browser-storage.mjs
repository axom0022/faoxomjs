import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";

const root = new URL("../", import.meta.url).pathname;
const html = `<!doctype html><meta charset="utf-8"><script type="module">
import { AtomicGenerationStore, IndexedDBGenerationBackend, OPFSGenerationBackend } from "/src/extras/ProjectStateKernel.js";

async function certify(name, backend, namespace) {
  const store = new AtomicGenerationStore(backend, { namespace });
  const payload = Array.from({length:2048}, (_, index) => (index * 17) & 255);
  const generations = [];
  for (let index=0; index<64; index++) generations.push(await store.save("endurance", { index, payload, nested: { valid: true, name } }, { metadata: { index, backend:name } }));
  const latest = await store.load("endurance");
  if (latest.value.index !== 63 || latest.value.payload.length !== payload.length) throw new Error(name+" latest generation mismatch");
  const newest = generations.at(-1), path = namespace+"/endurance/"+newest.generation+".bin", damaged = await backend.read(path); damaged[0] ^= 255; await backend.write(path, damaged);
  let corruptionRejected=false; try { await store.load("endurance"); } catch { corruptionRejected=true; }
  if (!corruptionRejected) throw new Error(name+" corruption was accepted");
  const recovered = await store.recover("endurance");
  if (recovered.value.index !== 62) throw new Error(name+" did not recover previous generation");
  await backend.write(namespace+"/endurance/interrupted.bin.tmp", new Uint8Array([1,2,3]));
  const afterInterrupted = await store.load("endurance");
  if (afterInterrupted.value.index !== 62) throw new Error(name+" temporary write changed published state");
  return { generations:generations.length, recoveredIndex:recovered.value.index, corruptionRejected, files:(await backend.list(namespace+"/")).length, report:store.report() };
}

const token = Math.random().toString(36).slice(2);
const started = performance.now();
const indexed = await IndexedDBGenerationBackend.open("faoxom-m1-"+token, "files");
const indexedResult = await certify("indexeddb", indexed, "m1-indexed-"+token);
indexed.database.close();
const opfs = await OPFSGenerationBackend.create();
const opfsResult = await certify("opfs", opfs, "m1-opfs-"+token);
const estimate = await navigator.storage.estimate();
globalThis.__result = { indexedDB:indexedResult, opfs:opfsResult, storage:{usage:estimate.usage||0,quota:estimate.quota||0}, elapsedMs:performance.now()-started, userAgent:navigator.userAgent };
</script>`;
const mime = { ".js": "text/javascript", ".html": "text/html", ".json": "application/json" };
const server = createServer(async (request, response) => {
  response.setHeader("Cross-Origin-Opener-Policy", "same-origin"); response.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  try {
    if (request.url === "/") { response.setHeader("Content-Type", "text/html"); response.end(html); return; }
    const path = normalize(join(root, decodeURIComponent(request.url.split("?")[0])));
    if (!path.startsWith(root)) throw new Error("invalid path"); response.setHeader("Content-Type", mime[extname(path)] || "application/octet-stream"); response.end(await readFile(path));
  } catch (error) { response.statusCode = 404; response.end(String(error)); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({ headless: true }); const page = await browser.newPage(); const errors = [];
  page.on("pageerror", error => errors.push(String(error?.stack || error))); await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => globalThis.__result, undefined, { timeout: 120000 });
  assert.deepEqual(errors, []); const result = await page.evaluate(() => globalThis.__result);
  for (const backend of [result.indexedDB, result.opfs]) { assert.equal(backend.generations, 64); assert.equal(backend.recoveredIndex, 62); assert.equal(backend.corruptionRejected, true); assert.ok(backend.files >= 129); }
  console.log(JSON.stringify({ format: "faoxom-m1-browser-storage-1", browser: await browser.version(), environment: "local-headless-browser", ...result, correctness: true }, null, 2));
} finally { if (browser) await browser.close(); await new Promise(resolve => server.close(resolve)); }
