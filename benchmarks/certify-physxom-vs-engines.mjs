import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const timingPath = '/home/user/reports/FAOXOM_V10_PHYSXOM_VS_ENGINES.json', memoryPath = '/home/user/reports/FAOXOM_V10_PHYSXOM_VS_ENGINES_MEMORY.json';
if (!process.argv.includes('--reuse')) {
  const timingScript = fileURLToPath(new URL('./physxom-vs-engines.mjs', import.meta.url)), memoryScript = fileURLToPath(new URL('./cross-engine-memory.mjs', import.meta.url));
  execFileSync(process.execPath, [timingScript, timingPath, '--require-correctness'], { stdio: 'inherit', env: { ...process.env, BODIES: '5000', WARMUP: '20', STEPS: '100', ROUNDS: '5' } });
  execFileSync(process.execPath, [memoryScript, memoryPath], { stdio: 'inherit', env: { ...process.env, ENGINES: 'physxom-wasm-scalar,physxom-wasm-threads,rapier,cannon-es,jolt,ammo,havok', MODE: 'freefall', BODIES: '5000', STEPS: '120', ROUNDS: '5' } });
}
const timing = JSON.parse(await readFile(timingPath, 'utf8')), memory = JSON.parse(await readFile(memoryPath, 'utf8'));
const report = { format: 'faoxom-v10-strict-physxom-vs-engines-1', scope: timing.scope, thresholds: { minimumMedianAdvantagePercent: 10, minimumP95AdvantagePercent: 0, minimumMemoryAdvantagePercent: 0 }, timing, memory, backends: {} };
for (const backend of ['physxom-wasm-scalar', 'physxom-wasm-threads']) {
  report.backends[backend] = {};
  const ownMemory = memory.engines[backend];
  for (const engine of ['rapier', 'cannon-es', 'jolt', 'ammo', 'havok']) {
    const speed = timing.comparisons[backend][engine], otherMemory = memory.engines[engine];
    const rssMemoryAdvantagePercent = (otherMemory.medianRssDeltaBytes - ownMemory.medianRssDeltaBytes) / otherMemory.medianRssDeltaBytes * 100;
    const trackedMemoryAdvantagePercent = (otherMemory.medianTrackedDeltaBytes - ownMemory.medianTrackedDeltaBytes) / otherMemory.medianTrackedDeltaBytes * 100;
    const result = { correctness: speed.sameQuality, medianAdvantagePercent: speed.medianAdvantagePercent, p95AdvantagePercent: speed.p95AdvantagePercent, rssMemoryAdvantagePercent, trackedMemoryAdvantagePercent };
    result.proven = result.correctness && result.medianAdvantagePercent >= 10 && result.p95AdvantagePercent >= 0 && result.rssMemoryAdvantagePercent >= 0 && result.trackedMemoryAdvantagePercent >= 0;
    report.backends[backend][engine] = result;
  }
}
report.ok = Object.values(report.backends).every(comparisons => Object.values(comparisons).every(comparison => comparison.proven));
const output = process.argv.slice(2).find(argument => !argument.startsWith('--')) || '/home/user/reports/FAOXOM_V10_STRICT_PHYSXOM_VS_ENGINES.json';
await writeFile(output, JSON.stringify(report, null, 2)); console.log(JSON.stringify({ ok: report.ok, backends: report.backends, output }, null, 2));
if (process.argv.includes('--require-lead') && !report.ok) process.exitCode = 1;
