import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { CrossRuntimeMatrix, HeadlessDataAPI, certificationHash } from "../src/index.js";

function workload() {
  const api = new HeadlessDataAPI().registerType("object", { properties: { value: { type: "number", default: 0 }, enabled: { type: "boolean", default: true } } });
  api.create("object", "B", { value: 2 });
  api.create("object", "A", { value: 1 });
  api.set("object", "A", "value", 3);
  const snapshot = api.snapshot();
  return { format: "faoxom-cross-context-workload-1", snapshot, hash: certificationHash(snapshot) };
}

if (!isMainThread && workerData?.mode === "certification") {
  parentPort.postMessage(workload());
} else if (process.argv[2] === "--child") {
  process.stdout.write(JSON.stringify(workload()));
} else {
  const mainOutput = workload();
  const workerOutput = await new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { mode: "certification" } });
    worker.once("message", resolve);
    worker.once("error", reject);
    worker.once("exit", code => { if (code !== 0) reject(new Error(`Certification worker exited with ${code}`)); });
  });
  const execute = promisify(execFile);
  const child = await execute(process.execPath, [fileURLToPath(import.meta.url), "--child"], { maxBuffer: 1024 * 1024, timeout: 30000 });
  const childOutput = JSON.parse(child.stdout);
  assert.deepEqual(workerOutput, mainOutput);
  assert.deepEqual(childOutput, mainOutput);
  const matrix = new CrossRuntimeMatrix()
    .runtime("node-main", { metadata: { isolation: "main-thread", node: process.versions.node } })
    .runtime("node-worker", { metadata: { isolation: "worker-thread", node: process.versions.node } })
    .runtime("node-child-process", { metadata: { isolation: "child-process", node: process.versions.node } })
    .workload("headless-data-replay")
    .record("headless-data-replay", "node-main", mainOutput)
    .record("headless-data-replay", "node-worker", workerOutput)
    .record("headless-data-replay", "node-child-process", childOutput);
  const certification = matrix.certify("headless-data-replay");
  assert.equal(certification.deterministic, true);
  assert.equal(certification.runtimes, 3);
  console.log(JSON.stringify({ format: "faoxom-v12-cross-context-1", certification, matrix: matrix.report(), isolation: ["main-thread", "worker-thread", "child-process"], browserRuntimeCertified: false, correctness: true }, null, 2));
}
