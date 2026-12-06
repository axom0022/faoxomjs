import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const tool = path.join(root, "tools", "v9_external_gate_audit.mjs");
const criteria = {
  "physical-xr": ["named-devices", "depth", "anchors", "room-mesh", "hand-tracking", "passthrough", "fallbacks"],
  "multi-screen": ["named-hardware", "calibration", "frame-pacing", "recovery"],
  "named-gpu": ["adapter-matrix", "performance", "memory-pressure", "device-loss", "fallback"],
  "privacy-review": ["data-inventory", "consent", "retention-deletion", "telemetry", "provider-payloads"],
  "server-security": ["threat-model", "identity", "authorization", "crdt-authority", "rate-limits", "secret-handling", "audit"],
  "intelligence-providers": ["named-providers", "credential-handling", "moderation", "consent", "billing", "failure-fallback"],
  "downstream-apps": ["application-matrix", "migration", "regression", "performance", "rollback"]
};
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "faoxom-v9-evidence-test-"));
const run = () => spawnSync(process.execPath, [tool], { cwd: root, encoding: "utf8", env: { ...process.env, FAOXOM_V9_EVIDENCE_DIR: temp } });
try {
  const missing = run();
  assert.equal(missing.status, 1);
  const missingReport = JSON.parse(missing.stdout);
  assert.equal(missingReport.passed, false);
  assert.equal(missingReport.gates.length, 7);
  assert.ok(missingReport.gates.every(gate => gate.status === "missing"));

  for (const [gate, ids] of Object.entries(criteria)) {
    fs.writeFileSync(path.join(temp, `${gate}.json`), JSON.stringify({
      schemaVersion: 1,
      gate,
      targetVersion: "9.0.0",
      status: "pass",
      sourceCommit: "a".repeat(40),
      executedAt: "2026-10-07T00:00:00Z",
      environment: { fixture: "automated structural test" },
      executor: { name: "Fixture", organization: "FaoxomJS" },
      results: ids.map(id => ({ id, pass: true, summary: "Fixture result", evidence: ["fixture-reference"] })),
      approvals: [{ role: "release-owner", name: "Fixture", approvedAt: "2026-10-07T00:00:00Z" }]
    }));
  }
  const complete = run();
  assert.equal(complete.status, 0, complete.stderr);
  const completeReport = JSON.parse(complete.stdout);
  assert.equal(completeReport.passed, true);
  assert.ok(completeReport.gates.every(gate => gate.status === "pass"));
  console.log("v9 external gate audit passed");
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
