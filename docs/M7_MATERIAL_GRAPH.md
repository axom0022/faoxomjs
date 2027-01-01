# M7 — Production material graph and layered PBR

M7 establishes one renderer-owned material representation from authored graph through backend source, reflection, interchange, physical exposure, and output transforms. FaoxomJS consumes the exact renderer implementation body.

## Graph and compiler

`MaterialGraph` is a versioned, deterministic, serializable typed graph. Links reject incompatible sockets, validation detects cycles, missing surface outputs, unreachable nodes, and node limits. `MaterialFunction` serializes reusable groups. `MaterialGraphCompiler` emits deterministic WGSL or GLSL-oriented source, reflection/binding metadata, source maps, variant counts, pipeline keys, and actionable node/feature diagnostics. Texture, UDIM, virtual-texture, derivative, function, arithmetic, and surface nodes are represented. Unknown nodes are never silently dropped.

`MaterialGraphOptimizer` applies bounded domain rewrites with node, iteration, and wall-time limits. Every rewrite is included in a proof report and permanent semantic fixtures cover constant arithmetic.

## Layered PBR

`LayeredPBRMaterial` provides energy-aware ordered layering and parameters or feature markers for metallic/roughness, specular, clearcoat, sheen, anisotropy, transmission, volume, subsurface, thin film, parallax/displacement, decals, foliage, hair, skin, eyes, cloth, water, glass, car paint, and retroreflection. It produces deterministic CPU/offline-reference closures used by conformance tests; GPU integration uses the graph compiler and the existing `LayeredPhysicalMaterialTable`.

## Interchange and output

`MaterialInterchange` maps glTF metallic/roughness and MaterialX standard/open-PBR surfaces. Every non-representable construct appears in an explicit loss report. `PhysicalExposureController` implements EV100 exposure, histogram-percentile adaptation, ACES-compatible and AgX-compatible adapter curves, and custom output-transform boundaries. Compatibility labels do not claim exact conformance to a particular external color implementation.

## Certification boundary

Permanent conformance spheres cover all 21 material families over 128 angular samples on deterministic WebGL2, WebGPU, and offline-reference evaluator paths. Available CI is local CPU/headless; this is not a physical-device certification. The backend emitters are exercised and source/reflection are checked, but no claim is made that this environment executed shaders on unavailable physical GPUs.
