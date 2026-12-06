import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const evidenceDir = process.env.FAOXOM_V9_EVIDENCE_DIR
  ? path.resolve(process.env.FAOXOM_V9_EVIDENCE_DIR)
  : path.join(root, "validation", "v9", "evidence");
const gates = {
  "physical-xr": ["named-devices", "depth", "anchors", "room-mesh", "hand-tracking", "passthrough", "fallbacks"],
  "multi-screen": ["named-hardware", "calibration", "frame-pacing", "recovery"],
  "named-gpu": ["adapter-matrix", "performance", "memory-pressure", "device-loss", "fallback"],
  "privacy-review": ["data-inventory", "consent", "retention-deletion", "telemetry", "provider-payloads"],
  "server-security": ["threat-model", "identity", "authorization", "crdt-authority", "rate-limits", "secret-handling", "audit"],
  "intelligence-providers": ["named-providers", "credential-handling", "moderation", "consent", "billing", "failure-fallback"],
  "downstream-apps": ["application-matrix", "migration", "regression", "performance", "rollback"]
};
const errors = [];
const reports = [];
const isDate = value => typeof value === "string" && Number.isFinite(Date.parse(value));
const text = value => typeof value === "string" && value.trim().length > 0;

for (const [gate, criteria] of Object.entries(gates)) {
  const file = path.join(evidenceDir, `${gate}.json`);
  if (!fs.existsSync(file)) {
    errors.push(`${gate}: missing validation/v9/evidence/${gate}.json`);
    reports.push({ gate, status: "missing", criteria: criteria.length });
    continue;
  }
  let evidence;
  try { evidence = JSON.parse(fs.readFileSync(file, "utf8")); }
  catch (error) { errors.push(`${gate}: invalid JSON (${error.message})`); reports.push({ gate, status: "invalid" }); continue; }
  const gateErrors = [];
  if (evidence.schemaVersion !== 1) gateErrors.push("schemaVersion must be 1");
  if (evidence.gate !== gate) gateErrors.push(`gate must equal ${gate}`);
  if (evidence.targetVersion !== "9.0.0") gateErrors.push("targetVersion must equal 9.0.0");
  if (evidence.status !== "pass") gateErrors.push("status must equal pass");
  if (!/^[a-f0-9]{40}$/i.test(evidence.sourceCommit || "")) gateErrors.push("sourceCommit must be a full Git SHA");
  if (!isDate(evidence.executedAt)) gateErrors.push("executedAt must be an ISO date");
  if (!evidence.environment || typeof evidence.environment !== "object" || Array.isArray(evidence.environment) || !Object.keys(evidence.environment).length) gateErrors.push("environment must identify the real validation environment");
  if (!evidence.executor || !text(evidence.executor.name) || !text(evidence.executor.organization)) gateErrors.push("executor name and organization are required");
  const results = Array.isArray(evidence.results) ? evidence.results : [];
  const resultById = new Map(results.map(result => [result?.id, result]));
  for (const criterion of criteria) {
    const result = resultById.get(criterion);
    if (!result) gateErrors.push(`missing criterion ${criterion}`);
    else {
      if (result.pass !== true) gateErrors.push(`${criterion} did not pass`);
      if (!text(result.summary)) gateErrors.push(`${criterion} needs a summary`);
      if (!Array.isArray(result.evidence) || !result.evidence.length || result.evidence.some(item => !text(item))) gateErrors.push(`${criterion} needs evidence references`);
    }
  }
  if (!Array.isArray(evidence.approvals) || !evidence.approvals.length || evidence.approvals.some(item => !item || !text(item.role) || !text(item.name) || !isDate(item.approvedAt))) gateErrors.push("at least one named, dated approval is required");
  if (gateErrors.length) errors.push(...gateErrors.map(message => `${gate}: ${message}`));
  reports.push({ gate, status: gateErrors.length ? "invalid" : "pass", criteria: criteria.length, sourceCommit: evidence.sourceCommit || null });
}

const report = { tool: "v9-external-gate-audit", targetVersion: "9.0.0", passed: errors.length === 0, gates: reports, errors };
console.log(JSON.stringify(report, null, 2));
if (errors.length) process.exitCode = 1;
