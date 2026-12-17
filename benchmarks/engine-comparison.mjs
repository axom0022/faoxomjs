import { readFile } from "node:fs/promises";
const quick = process.argv.includes("--quick"), requireLead = process.argv.includes("--require-lead"), output = "/tmp/faoxom-engine-comparison.json";
if (quick) { process.env.WARMUP = "30"; process.env.STEPS = "120"; process.env.ROUNDS = "3"; }
process.argv[2] = output;
await import("./cross-engine-rigid-stack.mjs");
const report = JSON.parse(await readFile(output, "utf8"));
if (requireLead) {
  const failures = Object.entries(report.comparisons).filter(([, comparison]) => !comparison.sameQuality || comparison.medianAdvantagePercent < 10 || comparison.p95AdvantagePercent < 0 || comparison.memoryAdvantagePercentEstimate < 0);
  if (failures.length) { console.error(JSON.stringify({ ok: false, reason: "strict same-quality lead not demonstrated", failures }, null, 2)); process.exitCode = 1; }
}
