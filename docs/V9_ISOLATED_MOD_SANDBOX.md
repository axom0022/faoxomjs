# FaoxomJS v9 isolated mod sandbox

The original capability sandbox is appropriate for trusted, pre-imported modules. Hostile JavaScript requires a separate execution realm. FaoxomJS now provides dedicated Worker and sandboxed-iframe hosts.

## Worker isolation

`WorkerModSandbox` launches each mod in a dedicated module Worker. It never evaluates source strings or imports the mod into the main realm. The host communicates through structured-clone messages carrying a cryptographically random channel identifier.

`IsolatedModInstance` enforces:

- explicit manifest capability grants;
- host capability allowlists;
- packet-size limits;
- combined inbound/outbound message quotas;
- request timeouts;
- bounded sanitized error strings;
- request/response correlation;
- event subscriptions;
- activation, calls, deactivation, forced termination, and pending-request rejection;
- ignored packets with the wrong channel identifier.

Capability functions execute only in the host. Mods receive results but no direct reference to host objects.

## Iframe isolation

`SandboxedIframeModSandbox` creates an iframe with `sandbox="allow-scripts"` and deliberately omits `allow-same-origin`. It applies `referrerpolicy="no-referrer"`, validates `event.source`, uses the same capability protocol, and removes the iframe and window listener on disposal.

## Security boundary

Isolation does not replace content security policy, signed distribution, origin policy, browser patching, resource-level authorization, or server-side multiplayer validation. Host capabilities must treat every argument as untrusted. Worker termination bounds continued execution but browser APIs do not provide precise portable memory accounting; deployments can add process-level isolation where required.
