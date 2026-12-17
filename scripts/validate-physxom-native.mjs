import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(resolve(root, "out"), { recursive: true });
execFileSync("make", ["-C", resolve(root, "native"), "all"], { stdio: "inherit" });
function run(binary, threads) {
  const result = JSON.parse(execFileSync(resolve(root, "out", binary), ["1000000", "200", String(threads)], { encoding: "utf8" }));
  assert.equal(result.bodies, 1000000); assert.equal(result.steps, 200); assert.ok(result.maxError <= 1e-3); assert.ok(result.elapsedMs > 0);
  return result;
}
function summary(rounds) {
  const times = rounds.map(result => result.elapsedMs).sort((a, b) => a - b);
  return { rounds, medianMs: times[Math.floor(times.length / 2)], p95Ms: times[Math.ceil(times.length * 0.95) - 1], memoryBytes: rounds[0].memoryBytes, maxError: Math.max(...rounds.map(result => result.maxError)) };
}
const scalarRounds = [], threadedRounds = [];
for (let round = 0; round < 5; round++) { scalarRounds.push(run("physxom-native", 1)); threadedRounds.push(run("physxom-native-omp", 4)); }
for (let round = 0; round < 5; round++) { assert.equal(threadedRounds[round].openmp, true); assert.ok(Math.abs(threadedRounds[round].checksum - scalarRounds[round].checksum) < 1e-6); }
const scalar = summary(scalarRounds), threaded = summary(threadedRounds);
const medianAdvantagePercent = (scalar.medianMs / threaded.medianMs - 1) * 100;
const p95AdvantagePercent = (scalar.p95Ms / threaded.p95Ms - 1) * 100;
const memoryAdvantagePercent = (scalar.memoryBytes / threaded.memoryBytes - 1) * 100;
assert.ok(medianAdvantagePercent >= 10, `threaded median advantage ${medianAdvantagePercent}% is below 10%`);
assert.ok(p95AdvantagePercent >= 0, `threaded p95 regressed by ${-p95AdvantagePercent}%`);
assert.ok(memoryAdvantagePercent >= 0, `threaded memory regressed by ${-memoryAdvantagePercent}%`);
console.log(JSON.stringify({ format: "faoxom-v10-native-validation-1", correctness: true, bodies: 1000000, steps: 200, rounds: 5, scalar, threaded, medianAdvantagePercent, p95AdvantagePercent, memoryAdvantagePercent }, null, 2));
