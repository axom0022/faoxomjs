import { performance } from "node:perf_hooks";
import process from "node:process";
import { Object3D as FaoxomObject3D } from "../src/core/Object3D.js";
import { Object3D as ThreeObject3D } from "three";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { Scene as BabylonScene } from "@babylonjs/core/scene.js";
import { TransformNode as BabylonTransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Logger } from "@babylonjs/core/Misc/logger.js";

const args = new Set(process.argv.slice(2));
const quick = args.has("--quick");
const requireLead = args.has("--require-lead");
const nodeCount = Number(process.env.FAOXOM_BENCH_NODES || (quick ? 5000 : 20000));
const createCount = Number(process.env.FAOXOM_BENCH_CREATE || (quick ? 5000 : 20000));
const samples = Number(process.env.FAOXOM_BENCH_SAMPLES || (quick ? 7 : 15));
const warmups = Number(process.env.FAOXOM_BENCH_WARMUPS || 4);

Logger.LogLevels = 0;
const median = values => values.slice().sort((a, b) => a - b)[Math.floor(values.length / 2)];
const percentile = (values, p) => values.slice().sort((a, b) => a - b)[Math.min(values.length - 1, Math.ceil(values.length * p) - 1)];
const measure = fn => {
    for (let i = 0; i < warmups; i++) fn(i);
    const values = [];
    for (let i = 0; i < samples; i++) {
        const start = performance.now();
        fn(i + warmups);
        values.push(performance.now() - start);
    }
    return { medianMs: median(values), p95Ms: percentile(values, .95), samplesMs: values };
};

function buildFaoxom(count) {
    const root = new FaoxomObject3D();
    const nodes = [];
    for (let i = 0; i < count; i++) { const node = new FaoxomObject3D(); node.position.set(i % 97, i % 31, i % 11); root.add(node); nodes.push(node); }
    root.updateMatrixWorld(false);
    return { root, nodes };
}
function buildThree(count) {
    const root = new ThreeObject3D();
    const nodes = [];
    for (let i = 0; i < count; i++) { const node = new ThreeObject3D(); node.position.set(i % 97, i % 31, i % 11); root.add(node); nodes.push(node); }
    root.updateMatrixWorld(false);
    return { root, nodes };
}
function buildBabylon(count) {
    const engine = new NullEngine({ renderWidth: 1, renderHeight: 1, deterministicLockstep: true });
    const scene = new BabylonScene(engine);
    const root = new BabylonTransformNode("root", scene);
    const nodes = [];
    for (let i = 0; i < count; i++) { const node = new BabylonTransformNode("node", scene); node.position.set(i % 97, i % 31, i % 11); node.parent = root; nodes.push(node); }
    scene.incrementRenderId(); root.computeWorldMatrix(false); for (const node of nodes) node.computeWorldMatrix(false);
    return { engine, scene, root, nodes };
}

const faoxom = buildFaoxom(nodeCount);
const three = buildThree(nodeCount);
const babylon = buildBabylon(nodeCount);
const dirtyCount = Math.max(1, Math.floor(nodeCount / 100));
const workloads = {};
workloads.staticSceneGraph = {
    faoxom: measure(() => faoxom.root.updateMatrixWorld(false)),
    three: measure(() => three.root.updateMatrixWorld(false)),
    babylon: measure(() => { babylon.scene.incrementRenderId(); babylon.root.computeWorldMatrix(false); for (const node of babylon.nodes) node.computeWorldMatrix(false); })
};
workloads.onePercentDirty = {
    faoxom: measure(iteration => { for (let i = 0; i < dirtyCount; i++) faoxom.nodes[(i * 97) % nodeCount].position.x += iteration & 1 ? 1e-5 : -1e-5; faoxom.root.updateMatrixWorld(false); }),
    three: measure(iteration => { for (let i = 0; i < dirtyCount; i++) three.nodes[(i * 97) % nodeCount].position.x += iteration & 1 ? 1e-5 : -1e-5; three.root.updateMatrixWorld(false); }),
    babylon: measure(iteration => { for (let i = 0; i < dirtyCount; i++) babylon.nodes[(i * 97) % nodeCount].position.x += iteration & 1 ? 1e-5 : -1e-5; babylon.scene.incrementRenderId(); babylon.root.computeWorldMatrix(false); for (const node of babylon.nodes) node.computeWorldMatrix(false); })
};
workloads.objectCreation = {
    faoxom: measure(() => { const values = new Array(createCount); for (let i = 0; i < createCount; i++) values[i] = new FaoxomObject3D(); }),
    three: measure(() => { const values = new Array(createCount); for (let i = 0; i < createCount; i++) values[i] = new ThreeObject3D(); }),
    babylon: measure(() => { const values = new Array(createCount); for (let i = 0; i < createCount; i++) values[i] = new BabylonTransformNode("bench", babylon.scene); for (let i = 0; i < values.length; i++) values[i].dispose(); })
};

babylon.engine.dispose();
const ratios = {};
for (const [name, result] of Object.entries(workloads)) ratios[name] = {
    versusThree: result.three.medianMs / result.faoxom.medianMs,
    versusBabylon: result.babylon.medianMs / result.faoxom.medianMs
};
const geometricMean = key => Math.exp(Object.values(ratios).reduce((sum, item) => sum + Math.log(item[key]), 0) / Object.keys(ratios).length);
const summary = {
    schema: 1,
    date: process.env.FAOXOM_BENCH_DATE || null,
    environment: { runtime: process.version, platform: process.platform, architecture: process.arch, cpuHardwareCertified: false, gpuBenchmarks: false },
    configuration: { nodeCount, createCount, dirtyFraction: .01, samples, warmups },
    versions: { faoxomjs: "9.0.0", three: "0.186.1", babylonjs: "9.26.1" },
    workloads,
    ratios,
    aggregateLead: { versusThree: geometricMean("versusThree"), versusBabylon: geometricMean("versusBabylon") },
    caveat: "CPU microbenchmarks in the current sandbox are not universal engine or GPU performance claims. Compare medians from the same process and configuration."
};
console.log(JSON.stringify(summary, null, 2));
if (requireLead && (summary.aggregateLead.versusThree < 1.25 || summary.aggregateLead.versusBabylon < 1.25)) {
    console.error("FaoxomJS did not maintain the required 1.25x aggregate CPU lead in this run.");
    process.exitCode = 1;
}
