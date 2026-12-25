import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url)), temporary = await mkdtemp(join(tmpdir(), "faoxom-v11-")), rounds = Math.max(3, Number(process.env.FAOXOM_COMPARISON_ROUNDS || 5));
function median(values) { const sorted = values.slice().sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)]; }
function certification(directory) { const output = execFileSync(process.execPath, [ "scripts/certify-execution-optimization.mjs" ], { cwd: directory, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 }); return JSON.parse(output); }
function capabilities(directory) { const script = `const root=await import("faoxomjs"),compute=await import("faoxomjs/compute"),runtime=await import("faoxomjs/runtime");console.log(JSON.stringify({root:Object.keys(root).length,compute:Object.keys(compute).length,runtime:Object.keys(runtime).length}))`; return JSON.parse(execFileSync(process.execPath, [ "--input-type=module", "-e", script ], { cwd: directory, encoding: "utf8" })); }
function animationSetup(directory) { const script = `import{performance}from"node:perf_hooks";import{GPUAnimationPipeline}from"./src/renderers/GPUAnimationPipeline.js";const device={createBuffer:o=>({size:o.size,destroy(){}}),queue:{writeBuffer(){}}},pipeline=new GPUAnimationPipeline(device,{maxInstances:1000}),start=performance.now();if(pipeline.addInstances)pipeline.addInstances(1000);else for(let i=0;i<1000;i++)pipeline.addInstance();console.log(JSON.stringify({milliseconds:performance.now()-start,uploads:pipeline.stats.uploads}))`; return JSON.parse(execFileSync(process.execPath, [ "--input-type=module", "-e", script ], { cwd: directory, encoding: "utf8" })); }
try {
    execFileSync("bash", [ "-lc", `git archive v11.0.0 | tar -x -C ${JSON.stringify(temporary)}` ], { cwd: root });
    const versions = { v11: [], v12: [] }, animation = { v11: [], v12: [] };
    for (let round = 0; round < rounds; round++) { versions.v11.push(certification(temporary)); versions.v12.push(certification(root)); animation.v11.push(animationSetup(temporary)); animation.v12.push(animationSetup(root)); }
    const names = versions.v12[0].results.map(result => result.name), comparisons = {};
    for (const name of names) {
        const v11 = versions.v11.map(report => report.results.find(result => result.name === name)?.milliseconds).filter(Number.isFinite), v12 = versions.v12.map(report => report.results.find(result => result.name === name)?.milliseconds).filter(Number.isFinite);
        if (v11.length !== rounds || v12.length !== rounds) continue;
        const v11Median = median(v11), v12Median = median(v12);
        comparisons[name] = { v11MedianMs: v11Median, v12MedianMs: v12Median, speedup: v11Median / v12Median, percentFaster: (v11Median / v12Median - 1) * 100 };
    }
    const v11Animation = median(animation.v11.map(value => value.milliseconds)), v12Animation = median(animation.v12.map(value => value.milliseconds)); comparisons.animationInstanceSetup = { v11MedianMs: v11Animation, v12MedianMs: v12Animation, speedup: v11Animation / v12Animation, percentFaster: (v11Animation / v12Animation - 1) * 100, v11Uploads: animation.v11[0].uploads, v12Uploads: animation.v12[0].uploads };
    const v11Capabilities = capabilities(temporary), v12Capabilities = capabilities(root), capabilityGrowth = {};
    for (const key of Object.keys(v12Capabilities)) capabilityGrowth[key] = { v11: v11Capabilities[key], v12: v12Capabilities[key], added: v12Capabilities[key] - v11Capabilities[key], percent: (v12Capabilities[key] / v11Capabilities[key] - 1) * 100 };
    console.log(JSON.stringify({ format: "faoxom-v11-v12-comparison-1", rounds, sameHost: true, objectCount: versions.v12[0].objectCount, comparisons, capabilities: capabilityGrowth }, null, 2));
} finally { await rm(temporary, { recursive: true, force: true }); }
