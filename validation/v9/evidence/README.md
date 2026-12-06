# v9 production evidence

Place one reviewed JSON record here for each required gate:

- `physical-xr.json`
- `multi-screen.json`
- `named-gpu.json`
- `privacy-review.json`
- `server-security.json`
- `intelligence-providers.json`
- `downstream-apps.json`

Start from `../evidence-template.json`. Every record must describe a real environment, use the exact tested source commit, include all criteria listed by `tools/v9_external_gate_audit.mjs`, reference retained evidence, and contain a named approval.

Do not commit credentials, tokens, personal data, customer data, provider prompts, or confidential application material. Use sanitized report, ticket, or artifact references.

Run `npm run audit:external:v9`. It intentionally fails until all seven records exist and pass structural checks. `npm run validate:release:v9` combines local validation with this external evidence gate.
