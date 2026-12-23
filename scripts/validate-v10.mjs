import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const testDirectory = resolve(root, "tests");
const tests = (await readdir(testDirectory)).filter(name => /^v10-.*\.test\.mjs$/.test(name)).sort();
if (tests.length === 0) throw new Error("V10 validation requires at least one tests/v10-*.test.mjs asset");
const started = Date.now();
const results = [];

function run(command, args) {
    return spawnSync(command, args, { cwd: root, encoding: "utf8", stdio: [ "ignore", "pipe", "pipe" ] });
}

for (const test of tests) {
    const testStarted = Date.now();
    const result = run(process.execPath, [ resolve(testDirectory, test) ]);
    results.push({ test, ok: result.status === 0, durationMs: Date.now() - testStarted, output: (result.stdout || "").trim(), error: (result.stderr || "").trim() });
    if (result.status !== 0) {
        console.error(result.stdout, result.stderr);
        break;
    }
}

const testsPassed = results.length === tests.length && results.every(result => result.ok);
const typecheck = testsPassed ? run("npm", [ "run", "typecheck" ]) : { status: 1, stdout: "", stderr: "skipped" };
const pack = testsPassed && typecheck.status === 0 ? run("npm", [ "pack", "--dry-run", "--json" ]) : { status: 1, stdout: "", stderr: "skipped" };
const packData = pack.status === 0 ? JSON.parse(pack.stdout)[0] : null;
const integrity = testsPassed && typecheck.status === 0 ? run("git", [ "diff", "--check" ]) : { status: 1, stdout: "", stderr: "skipped" };
const assets = [ "tests/fixtures/fbx/deformation-reference.json", "tests/goldens/fbx-skinned-outline.svg" ];
const hashes = {};
for (const asset of assets) hashes[asset] = createHash("sha256").update(await readFile(resolve(root, asset))).digest("hex");

const summary = {
    format: "faoxom-v10-validation-1",
    version: "10.0.0",
    tests: { total: tests.length, passed: results.filter(result => result.ok).length, failed: results.filter(result => !result.ok).map(result => result.test) },
    typecheck: typecheck.status === 0,
    packageDryRun: pack.status === 0,
    package: packData ? { name: packData.name, version: packData.version, size: packData.size, unpackedSize: packData.unpackedSize, totalFiles: packData.entryCount } : null,
    diffIntegrity: integrity.status === 0,
    assetHashes: hashes,
    durationMs: Date.now() - started,
    ok: testsPassed && typecheck.status === 0 && pack.status === 0 && integrity.status === 0
};
const reportIndex = process.argv.indexOf("--report");
if (reportIndex >= 0) {
    const path = process.argv[reportIndex + 1];
    if (!path) throw new Error("--report requires a path");
    await writeFile(resolve(root, path), JSON.stringify({ summary, results }, null, 2) + "\n");
}
console.log(JSON.stringify(summary, null, 2));
if (!summary.ok) process.exitCode = 1;
