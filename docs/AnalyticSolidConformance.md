# Analytic solid conformance

FaoxomJS provides an internal analytic solid profile with explicit topology, supported analytic surface and curve descriptors, tolerance inspection, stable names, parametric feature history, and discipline extensions.

## Solid topology

`AnalyticSolidModel` represents vertices, edges, oriented loops, trimmed faces, shells, and bodies. It validates loop continuity, closed-shell edge incidence, minimum feature size, and custom tolerance rules. Stable names resolve authored references without relying on collection position.

Supported curve descriptors are line, circle, ellipse, and rational spline. Supported surface descriptors are plane, cylinder, cone, sphere, torus, rational spline, ruled, revolved, and swept.

The descriptors establish topology and interchange contracts. They do not claim that every possible surface intersection, healing problem, or geometric degeneracy can be solved.

## Feature history

`ParametricFeatureHistory` provides typed feature definitions, dependencies, parameter updates, suppression, dependency-safe reordering, deterministic evaluation, snapshots, diagnostics, and bounded feature counts. Failed reordering is transactional and leaves the history unchanged.

Feature definitions are extensions. A feature type is certified only when its evaluator and fixtures are present.

## Tolerance conformance

`ManufacturingToleranceProfile` checks finite dimensions, linear and angular thresholds, minimum feature size, and registered project rules. Its reports are internal conformance evidence. They are not regulatory approval, accredited calibration, or jurisdictional certification.

## Engineering extensions

`EngineeringExtensionPlatform` registers bounded discipline schemas, validators, and execution adapters. It certifies the extension contract rather than claiming every engineering discipline is built into the core.

## External boundaries

Proprietary format fidelity remains unavailable without licensed specifications, SDKs, and reference fixtures. Independent validation remains external until an outside operator publishes an unmodified public evidence bundle.

Run `npm run validate:analyticsolid` for the permanent conformance fixture.
