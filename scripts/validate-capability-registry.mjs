import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(new URL("..", import.meta.url).pathname);
const registryPath = resolve(root, "certification/capability-registry.json");
const registry = JSON.parse(await readFile(registryPath, "utf8"));

assert.equal(registry.format, "faoxom-capability-registry-1");
assert.ok(Array.isArray(registry.capabilities) && registry.capabilities.length > 0);
const levels = new Set(registry.policy.maturityLevels);
const claimable = new Set(registry.policy.claimableLevels);
const required = registry.policy.requiredProductionEvidence;
const ids = new Set();
const report = { format: "faoxom-capability-registry-validation-1", total: 0, maturity: {}, owners: {}, missingEvidenceFiles: [] };

for (const capability of registry.capabilities) {
  assert.match(capability.id, /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/, `invalid capability id ${capability.id}`);
  assert.ok(!ids.has(capability.id), `duplicate capability id ${capability.id}`);
  ids.add(capability.id);
  assert.ok([ "engine", "renderer" ].includes(capability.owner), `${capability.id} has invalid owner`);
  assert.ok(levels.has(capability.maturity), `${capability.id} has invalid maturity ${capability.maturity}`);
  assert.equal(typeof capability.milestone, "string", `${capability.id} is missing milestone`);
  assert.equal(typeof capability.evidence, "object", `${capability.id} is missing evidence map`);
  if (claimable.has(capability.maturity)) {
    for (const kind of required) {
      assert.ok(Array.isArray(capability.evidence[kind]) && capability.evidence[kind].length > 0, `${capability.id} is claimable but lacks ${kind} evidence`);
    }
  }
  for (const [ kind, paths ] of Object.entries(capability.evidence)) {
    assert.ok(Array.isArray(paths), `${capability.id}.${kind} evidence must be an array`);
    for (const path of paths) {
      const absolute = resolve(root, path);
      try { await access(absolute); }
      catch { report.missingEvidenceFiles.push({ capability: capability.id, kind, path }); }
    }
  }
  report.total++;
  report.maturity[capability.maturity] = (report.maturity[capability.maturity] || 0) + 1;
  report.owners[capability.owner] = (report.owners[capability.owner] || 0) + 1;
}

assert.deepEqual(report.missingEvidenceFiles, [], "capability registry references missing evidence files");
console.log(JSON.stringify(report, null, 2));
