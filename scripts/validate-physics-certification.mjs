import assert from "node:assert/strict";
import { PhysicsCertificationSuite } from "../src/extras/PhysicsCertification.js";
function adapter(stepMs, bytes) { return { async create() { return { value: 0 }; }, async step(engine) { const started = performance.now(); while (performance.now() - started < stepMs) {} engine.value++; }, async memory() { return { bytes }; } }; }
function workload() { return { options: { warmupSteps: 1, measuredSteps: 3, rounds: 1 }, async setup() { return {}; }, async validate(engine) { return { ok: engine.value === 4 }; } }; }
const passing = new PhysicsCertificationSuite({ minimumAdvantagePercent: 10 }); passing.addEngine("faoxomjs", adapter(0.1, 100)); passing.addEngine("rapier", adapter(0.5, 100)); passing.addWorkload("rigid-stack", workload());
const passReport = await passing.run(); const pass = passReport.workloads["rigid-stack"].comparisons.rapier; assert.equal(pass.correctness, true); assert.equal(pass.proven, true); assert.ok(pass.memoryAdvantagePercent >= 0);
const memoryFailure = new PhysicsCertificationSuite({ minimumAdvantagePercent: 10 }); memoryFailure.addEngine("faoxomjs", adapter(0.1, 101)); memoryFailure.addEngine("rapier", adapter(0.5, 100)); memoryFailure.addWorkload("rigid-stack", workload());
const memoryReport = await memoryFailure.run(); assert.equal(memoryReport.workloads["rigid-stack"].comparisons.rapier.proven, false);
const absentMemory = new PhysicsCertificationSuite({ minimumAdvantagePercent: 10 }); const noMemory = adapter(0.1, 100); delete noMemory.memory; absentMemory.addEngine("faoxomjs", noMemory); absentMemory.addEngine("rapier", adapter(0.5, 100)); absentMemory.addWorkload("rigid-stack", workload());
const absentReport = await absentMemory.run(); assert.equal(absentReport.workloads["rigid-stack"].comparisons.rapier.proven, false);
console.log(JSON.stringify({ strictMemoryPass: pass.proven, memoryRegressionRejected: true, absentMemoryRejected: true, missingEngines: passReport.missingEngines.length, missingWorkloads: passReport.missingWorkloads.length }, null, 2));
