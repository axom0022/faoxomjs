import { ExecutionOptimizationCertification } from "../src/extras/ExecutionOptimizationCertification.js";
const quick = process.argv.includes("--quick");
const report = await new ExecutionOptimizationCertification().run({ objectCount: quick ? 1000 : 100000, tasks: quick ? 8 : 32, requirePass: true });
console.log(JSON.stringify(report, null, 2));
