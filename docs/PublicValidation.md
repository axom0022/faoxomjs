# Public validation program

FaoxomJS cannot create independent evidence about itself. It can provide a reproducible harness that outside users run in environments controlled by those users.

Run:

```sh
npm ci
node scripts/publicvalidation.mjs validationoutput
```

The command writes `validationoutput/validationevidence.json`. The bundle contains runtime and platform metadata, five gate results, internal benchmark measurements, local service-operation evidence, production-scenario results, capability-inventory validation, and a SHA-256 digest.

A result is independent only when the operator is not controlled by the FaoxomJS project and publishes the unmodified bundle with installation and environment details. The project must not relabel first-party execution as independent.

## Submission requirements

A submission includes:

1. The evidence bundle.
2. The exact FaoxomJS version and package integrity.
3. Operating system, runtime, architecture, and available memory.
4. The clean-install command.
5. Any failure logs without credentials or personal data.
6. A statement identifying whether the run is first-party or independent.

The issue template at `.github/ISSUE_TEMPLATE/validation.yml` collects these fields.

## Shipped project evidence

A shipped-project claim requires a public release, a named version, a reproducible installation or accessible deployment, and permission from the project owner to cite it. Example projects in this repository remain first-party reference projects and are not counted as independently shipped products.
