# FaoxomJS v9 local security and privacy review

Date: 2026-10-07

Scope: repository-level, best-effort review in the sandbox. This is not an independent penetration test, legal opinion, hosted-service assessment, or approval of an application's identity, storage, transport, provider, consent, or server architecture.

## Automated findings

- `npm audit`: zero known info, low, moderate, high, or critical vulnerabilities in the installed dependency graph at review time.
- Runtime dependency inventory: zero runtime, optional, or peer dependencies; five development dependencies declared.
- Tracked-source scan: no direct `eval(...)`, browser storage, or dynamic `innerHTML` assignment matched the review patterns.
- `child_process` references are limited to repository test/build/validation tools.
- Network-capable code exists in asset/loaders and offscreen/runtime integration, as expected; application-controlled URLs remain a trust boundary.
- v9 CRDT, policy, commands, telemetry, archives, workflows, intelligence orchestration, and XR foundations do not directly establish hosted identity or durable server infrastructure.

## Decoder hardening

`AssetLoader` historically evaluated decoder JavaScript and could fetch a decoder when an embedded decoder was unavailable. v9 stable preparation now:

- Keeps embedded decoders as the default.
- Disables remote decoder JavaScript and WASM unless `allowRemoteDecoders: true` is explicitly configured.
- Requires cross-origin decoder URLs to match `trustedDecoderOrigins`.
- Rejects credential-bearing URLs.
- Rejects non-HTTPS cross-origin decoder URLs.
- Disables redirects and omits credentials on decoder fetches.
- Adds unit coverage for the URL and origin policy.

Embedded decoder JavaScript remains bundled executable code and uses dynamic function construction. Applications with a strict Content Security Policy must evaluate decoder deployment compatibility; this review does not claim compatibility with a policy that forbids all dynamic code evaluation.

## Privacy boundaries

Potentially sensitive application data includes room meshes, depth, anchors, presence, telemetry, state archives, scene commands, prompts, provider responses, and downstream application state. The library does not choose consent language, legal basis, retention, deletion, regional routing, provider terms, or access policy.

The local review found no v9 production evidence that could substitute for an application-specific data inventory and authorized privacy approval. The `privacy-review` gate therefore remains blocked.

## Server-security boundaries

Client-side policy and scene-command validation are defense-in-depth, not trusted server enforcement. CRDT convergence does not authenticate peers or establish authority. Intelligence-provider orchestration does not secure credentials. Application servers must supply authentication, authorization, schema and payload limits, rate limiting, persistence controls, moderation, audit retention, secret management, and incident response.

The `server-security` gate remains blocked until an authorized review covers the actual deployed architecture.

## Residual actions

- Run independent security review against the real hosted application and deployment configuration.
- Complete privacy review with the responsible owner and actual data flows/providers.
- Retain dependency, secret-scanning, static-analysis, and penetration-test evidence for the exact release/deployment commits.
- Re-run audits after dependency, decoder, loader, provider, or deployment changes.
