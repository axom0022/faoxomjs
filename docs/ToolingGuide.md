# Tooling guide

## Clean installation

Use `npm ci` for repository validation. Consumers install the exact release and import focused entrypoints where appropriate.

## Validation commands

- `npm test` runs the permanent behavior, composition, type, package-contract, and synchronization suite.
- `npm run validate:capabilityinventory` validates the 180-item inventory.
- `npm run benchmark:full` runs internal performance workloads.
- `npm run validate:service` runs the authoritative local service workload.
- `npm run validate:public` runs the public evidence harness.
- `npm run validate:v14:package` creates and installs a clean package tarball.

## Diagnostics

Every production subsystem exposes explicit validation results or reports. Failures should include a stable subsystem identifier, input boundary, rejected condition, and remediation. Secrets, tokens, personal data, and private source paths must not be attached to public reports.

## Evidence interpretation

A passing focused gate proves only the named behavior and environment. It does not imply physical hardware results, independent usage, shipped-project adoption, public service operation, or scientific validity. Those claims require their own direct evidence.
