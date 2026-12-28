import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const engineRoot = resolve(new URL("..", import.meta.url).pathname);
const rendererRoot = resolve(process.argv[2] || "../renderer");
const rendererDir = resolve(rendererRoot, "src/renderers");
const engineDir = resolve(engineRoot, "src/renderers");
const names = (await readdir(rendererDir)).filter(name => name.endsWith(".js") && name !== "index.js").sort();
const importPattern = /^\s*import\s+[^;]+;\s*$/gm;
const body = source => source.replace(importPattern, "").replace(/^\s+/, "").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
const hostImports = source => (source.match(importPattern) || []).map(value => value.trim()).join("\n");
let updated = 0;
for (const name of names) {
  const canonical = await readFile(resolve(rendererDir, name), "utf8");
  const current = await readFile(resolve(engineDir, name), "utf8").catch(error => error?.code === "ENOENT" ? "" : Promise.reject(error));
  if (current && body(canonical) === body(current)) continue;
  const imports = hostImports(current || canonical);
  await writeFile(resolve(engineDir, name), (imports ? imports + "\n" : "") + body(canonical));
  updated++;
}
console.log(`Verified ${names.length} canonical renderer implementation bodies and synchronized ${updated}; FaoxomJS host import adapters were preserved.`);
