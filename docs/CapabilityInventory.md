# Capability inventory

The machine-readable inventory is `certification/capability-inventory.json`. It contains 180 product-neutral capability requirements across 18 domains. Every item has a stable identifier, status, domain, and evidence path.

Statuses are:

- `production`: checked-in evidence supports the declared local profile.
- `partial`: a bounded implementation exists, but the listed boundary remains.
- `external`: completion requires an outside service, certification, or physical environment.
- `unavailable`: no supported implementation exists.

The current inventory contains 170 production items and 10 partial items. It does not make absolute replacement or universal parity claims. A broad application category is not evidence that every possible workflow, plugin, file variant, solver, regulation, or user interaction is covered.

Run `npm run validate:capabilityinventory` to validate identifiers, evidence paths, status rules, totals, and boundaries.

## Covered domains

Project state, memory and runtime, geometry and topology, procedural modeling, sculpt and retopology, UV and color, precision modeling, materials and rendering, offline imaging, animation and cinematics, physics and VFX, audio, worlds and gameplay, network services, assets and interchange, XR and platform policy, SDK tooling, and bounded research profiles.

## Known partial boundaries

The partial list includes universal analytic solid modeling, universal feature-history solving, regulated manufacturing certification, injected denoising quality, injected voice and foley content quality, physical room sensing, physical eye tracking, and two bounded research adapters. These items stay partial until direct evidence exists.
