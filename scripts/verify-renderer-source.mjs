import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
const engineRoot = resolve(new URL("..", import.meta.url).pathname);
const rendererRoot = resolve(process.argv[2] || "../renderer");
const stripHostImports = source => source.replace(/^\s*import\s+[^;]+;\s*$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
const names = (await readdir(resolve(rendererRoot, "src/renderers"))).filter(name => name.endsWith(".js") && name !== "index.js").sort();
const mismatches = [];
for (const name of names) {
  const canonical = stripHostImports(await readFile(resolve(rendererRoot, "src/renderers", name), "utf8"));
  const consumed = stripHostImports(await readFile(resolve(engineRoot, "src/renderers", name), "utf8"));
  if (canonical !== consumed) mismatches.push(name);
}
if (mismatches.length) {
  console.error(`FaoxomJS renderer consumer drifted from canonical faoxomjs-renderer: ${mismatches.join(", ")}`);
  process.exitCode = 1;
} else console.log(`FaoxomJS consumes all ${names.length} canonical faoxomjs-renderer implementation bodies exactly.`);
