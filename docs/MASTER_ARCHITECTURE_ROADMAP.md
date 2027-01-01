# FaoxomJS Master Architecture and Delivery Roadmap

Status: active engineering program

## 1. Mission

Evolve FaoxomJS into an API-first, headless creation engine and runtime spanning production geometry, shading, rendering, simulation, animation, world systems, media, deployment, automation, and verifiable tooling. `faoxomjs-renderer` remains the canonical rendering implementation; `faoxomjs` remains the complete engine and consumes that implementation exactly.

This program covers every requested area, but does not use unverified labels such as “Blender-level”, “Unreal-level”, “GTA-level”, “Netflix-level”, “Dolby Atmos-level”, or guaranteed speed multipliers as acceptance evidence. Each system must instead pass explicit behavioral, quality, performance, interoperability, determinism, and physical-device gates.

## 2. Truth and feasibility constraints

The following are engineering constraints, not scope removals:

1. No universal “zero-compromise”, “100% fix”, or fixed speedup claim is accepted without reproducible measurements on named hardware and workloads.
2. Bitwise-identical floating-point WebGPU execution across all vendors and browsers cannot be assumed. Deterministic profiles use fixed-point/canonical math where required and report unsupported paths.
3. Browser APIs do not expose universal native hardware ray tracing, GPU pipeline-bytecode serialization, direct OPFS-to-VRAM DMA, console SDKs, or unrestricted device access. Capability-gated implementations and documented fallbacks are required.
4. FBX is not an open lossless interchange standard. FBX support is delivered through a legally usable converter boundary; glTF and OpenUSD are canonical interchange targets.
5. Neural systems require trained or supplied weights. Analytical fallbacks can be complete, but “neural behavior without training” is not represented as equivalent to a trained model.
6. Dolby, Netflix, Unreal, GTA, Red Dead Redemption, Blender, OpenSubdiv, OpenUSD, and similar names are comparison references or third-party technologies, not certifications or compatibility claims unless separately obtained.
7. Feature existence is not completion. A subsystem is complete only when its composition, failure behavior, migration, profiling, documentation, and representative production workloads pass.
8. No milestone is published merely because APIs exist. Releases require clean packed-consumer tests, browser budgets, source/constructor identity, drift gates, and applicable device tests.

## 3. Architectural invariants

- Renderer ownership: `faoxomjs-renderer` owns renderer source; FaoxomJS mirrors exact implementation bodies only where required by engine builds.
- Engine ownership: physics, modeling, simulation, audio, gameplay, world, networking, deployment, and tools belong to FaoxomJS.
- Headless-first: every authoring and runtime operation is scriptable and serializable without a GUI.
- Stable handles: external references never depend on movable dense-memory indices.
- Explicit capabilities: optional hardware features are queried, recorded, and never silently assumed.
- Deterministic profiles: deterministic execution is opt-in per subsystem with declared precision and platform guarantees.
- Immutable authoring IR: creation graphs are content-addressed, diffable, versioned, and migratable.
- Runtime data orientation: compiled runtime representations are separate from authoring IR.
- No hidden global state: clocks, RNGs, devices, caches, stores, and schedulers are injected.
- Bounded execution: graphs, scripts, mods, planners, optimizers, and procedural systems expose time, memory, and iteration budgets.
- Observability: every major system reports timings, memory, fallbacks, quality tier, warnings, and reproducibility metadata.
- Graceful degradation: fallback paths preserve correctness before visual fidelity or throughput.

## 4. Definition of “full advanced” for a subsystem

A subsystem is not complete until all applicable gates pass:

1. **Specification:** versioned data model, semantics, coordinate/units conventions, errors, and lifecycle.
2. **Implementation:** production algorithms, bounded resource use, cancellation, recovery, and fallback behavior.
3. **Composition:** certified interaction with adjacent systems, not only isolated unit behavior.
4. **Correctness:** property, fuzz, adversarial, regression, and reference tests.
5. **Performance:** representative workloads, budgets, traces, memory high-water marks, and honest baselines.
6. **Interchange:** deterministic serialization, migration, import/export mapping, and round-trip loss reports.
7. **Headless tooling:** CLI/API automation, diagnostics, batch operation, and machine-readable reports.
8. **Documentation:** concepts, API reference, recipes, limits, compatibility matrix, and migration guide.
9. **Production scenes:** at least three representative end-to-end workloads and one stress workload.
10. **Release:** packed clean install, type checks, browser artifacts, source identity, constructor identity, and registry smoke.

## 5. Dependency layers

### Layer A — Foundation

- Versioned schema and content-addressed object model
- Persistent/diffable DAG and scene IR
- Stable handles, arenas, sparse sets, dirty-bit propagation
- Job graph, worker execution, frame budgets, cancellation
- Canonical deterministic math profile
- Trace, memory, GPU timestamp, and quality telemetry
- Project snapshots, diffs, patches, migrations, and replay logs

### Layer B — Creation kernel

- Attribute-preserving editable topology
- Curves, surfaces, volumes, point clouds, strands, SDFs, and instances
- Modifier compiler and procedural field graph
- UV, painting, baking, color, materials, rigging, sculpting, retopology
- glTF/OpenUSD-centric interchange

### Layer C — Simulation and runtime

- Unified scheduling, collision, rigid/articulated/soft/continuum simulation
- Animation synthesis, active ragdolls, vehicles, destruction, fluids, VFX
- World partition, navigation, AI, gameplay, networking, saves, mods

### Layer D — Rendering and media

- Unified WebGPU-first frame graph with WebGL2 fallback
- Visibility, meshlet, virtual texture/geometry, materials, shadows, GI, atmosphere
- Offline/spectral/differentiable paths where capability and workload permit
- Audio DSP/acoustics, sequencer, camera, compositing, media export

### Layer E — Platform and ecosystem

- Asset compiler, streaming containers, OPFS cache, live patching
- CI visual regression, fuzzing, device matrix, PWA/desktop packaging
- CLI, SDK, plugin contracts, examples, documentation, governance

## 6. Release milestones

Milestone numbering is architectural; semantic versions are selected at release time based on compatibility.

### M0 — Program contracts and baseline certification

Deliverables:
- Machine-readable capability and feature-status registry.
- Versioned project/scene schema and canonical units/coordinate conventions.
- Benchmark protocol prohibiting unsupported universal claims.
- Device/browser certification matrix and golden-scene manifest.
- Existing API inventory mapped to complete, experimental, duplicate, or missing.
- Permanent architecture dependency checks.

Exit gates:
- Every public feature maps to owner, maturity, tests, documentation, and fallback.
- No advanced feature is advertised from file/class existence alone.
- Current Renderer and engine release suites remain green.

### M1 — Persistent state, determinism, telemetry, and tooling substrate

Deliverables:
- Content-addressed assets and immutable/diffable DAGs.
- Schema versioning and generated migration lenses.
- Copy-on-write snapshots, branching timelines, rollback, replay, and causal metadata.
- Fixed-timestep scheduler with interpolation, bounded catch-up, late input snapshots, and idempotent events.
- Deterministic fixed-point/canonical profile with explicit compatibility report.
- CPU/worker/GPU trace ring, GPU timestamps, memory ledger, overdraw and density metrics.
- Stable handles, dirty bitsets, Morton/spatial indexing, and quality fallback controller.
- Atomic OPFS/IndexedDB save generations and corruption/fault tests.

Exit gates:
- Long replay restores canonical state hashes under the declared deterministic profile.
- Save interruption cannot destroy the previous valid generation.
- Profiling disabled path is measured and bounded.

### M2 — Blender-class editable geometry kernel

Deliverables:
- Attribute-preserving half-edge/indexed hybrid topology.
- Vertex/edge/face/corner/instance domains with arbitrary typed layers.
- UV sets, colors, normals, tangents, creases, sharp/seam flags, materials, weights, morphs.
- Production operators: extrude, inset, bevel, bridge, loop/ring, knife, dissolve, weld, fill, triangulate, quadrangulate, subdivide, bisect, merge, split, duplicate, detach, normals, data transfer.
- Non-manifold diagnostics, exact/self-intersection checks, watertightness, printability, repair, stress-estimator hooks.
- Curves, NURBS/B-Rep adapter boundary, text, point clouds, strands, volumes, sparse SDF bricks, meshlets.
- Transactional undo/redo and incremental dependency invalidation.

Exit gates:
- Every operator preserves or explicitly reports all attribute transformations.
- Property/fuzz suites cover manifold and non-manifold inputs.
- Million-element edit and undo workloads have budgets and traces.

### M3 — Production modifier stack and graph IR

Deliverables:
- Immutable modifier DAG and compiled incremental evaluator.
- Bevel, exact/fast booleans, subdivision, array, mirror, solidify, weld, triangulate, decimate, weighted normals, shrinkwrap, lattice, curve/surface/mesh deform, skin, screw, remesh, data transfer, UV operations, SDF/voxel conversion.
- Editable cages, apply/bake, partial recomputation, cache keys, provenance, diagnostics.
- Arbitrary-stack compatibility matrix and deterministic serialization.
- OpenSubdiv-compatible boundary where legally and technically available; certified internal fallback.

Exit gates:
- Curated adversarial stack corpus passes topology and attribute invariants.
- Cache invalidation is proven by dependency tests.

### M4 — Geometry Nodes procedural platform

Deliverables:
- Typed node/field IR, domains, fields, attributes, capture, instances, groups, assets.
- Geometry, curve, volume, point, strand, material, simulation, repeat, and foreach zones.
- Lazy/incremental evaluation, CPU/WASM and GPU execution planning, bounded graph execution.
- E-graph optimizer with sound rewrite proofs, node/time caps, cost model, and deterministic extraction.
- Debug probes, intermediate geometry inspection, version migration, graph diff/patch.
- PCG/WFC/constraint and SMT adapter nodes with timeout and relaxation reports.

Exit gates:
- Large procedural city, foliage ecosystem, character scatter, and simulation-zone scenes.
- Optimizer never changes results outside declared numeric tolerances.

### M5 — Sculpt, remesh, and retopology

Deliverables:
- Multiresolution sculpt hierarchy, dynamic topology, voxel/manifold remesh.
- Push/pull, draw, inflate, crease, smooth, flatten, scrape, clay, grab, snake, pose, cloth, elastic, mask, face-set, and texture brushes.
- Pressure/tilt/stroke resampling, symmetry, persistent bases, sculpt layers.
- Surface-constrained manual retopology, quad-dominant hooks, projection, relaxation, patching, loop completion.
- High-poly BVHs and bounded out-of-core tiles.

Exit gates:
- Multi-million element stroke latency and memory budgets.
- Stroke replay is deterministic under declared profile.
- Retopology output reports manifoldness, distortion, and projection error.

### M6 — UV, painting, baking, procedural textures, and color

Deliverables:
- Seam-aware unwrap, live unwrap, pins, distortion, texel density, stacking/alignment, UDIM, production packing.
- Texture, vertex, weight, mask, projection, and PBR-channel painting with layers.
- Cage/raycast high-to-low normal, AO, curvature, height, thickness, ID, position, and material baking.
- Deterministic 2D/3D noise and texture graph compiler.
- OCIO adapter, linear workflow, HDR/wide gamut, EXR-oriented outputs, color validation.

Exit gates:
- Round-trip UV and painted-asset corpus with quantified loss.
- Baker reference comparisons and ray miss/overlap diagnostics.

### M7 — Coherent material and shading system

Deliverables:
- One versioned material graph and typed shader AST.
- WGSL/GLSL emission, reflection, binding layouts, variant control, pipeline keys, source maps.
- Layered PBR: metallic/roughness, specular, clearcoat, sheen, anisotropy, transmission, volume, subsurface, thin film, parallax/displacement, decals, foliage, hair, skin, eyes, cloth, water, glass, car paint, retroreflection.
- Material functions, reusable groups, derivatives, texture/UDIM/virtual-texture sampling.
- E-graph/domain optimizer with bounded extraction and semantic tests.
- glTF and MaterialX mapping with explicit loss reports.
- Physical camera exposure, ACES/AgX-compatible adapters, histogram adaptation, output transforms.

Exit gates:
- Material conformance spheres and production assets across WebGL2, WebGPU, and offline reference path.
- No silent feature dropping; unsupported nodes produce actionable reports.

### M8 — Unified advanced renderer

Deliverables:
- Single frame graph, resource lifetime model, render-world representation, visibility contract, motion/history contract, and quality controller.
- WebGPU-first GPU-driven indirect submission; WebGL2 CPU/WASM fallback.
- Frustum/Hi-Z/two-pass occlusion, meshlets, visibility buffer, compute shading, OIT, clustered/froxel lighting.
- Virtual geometry DAG and virtual texture residency with memory budgets and streaming priorities.
- Virtual/cascaded/contact-hardening shadows; DDGI/radiance cascades/caches; SSR plus SDF/BVH fallback reflections.
- Atmosphere, aerial perspective, clouds, volumetrics, weather, wetness, puddles, mud, snow.
- TSR/TAA, reactive masks, dynamic resolution, software VRS, f16/f32 precision tiers.
- Gaussian splats, dynamic/4D splats, hybrid mesh-splat depth, relighting and shadows.
- Device loss, cache invalidation, compilation scheduling, fallback and diagnostics.

Exit gates:
- One stress scene combines skinned characters, hair, transparency, particles, virtual geometry/textures, shadows, GI, weather, postprocessing, XR-compatible views, and streaming.
- Physical-device matrix reports visual and performance results without universal claims.

### M9 — Offline, spectral, differentiable, neural, and compositing paths

Deliverables:
- Progressive wavefront path tracer with MIS, emissive sampling, volumes, hair, SSS, caustic-capable mode, AOVs, denoiser adapter, checkpointing, tiled export.
- Spectral transport profile with dispersion, thin film, fluorescence hooks, diffraction/lens adapters.
- Differentiable raster/raymarch interfaces with gradient checks for camera, lighting, materials, and supported geometry.
- NRC, neural material/texture/motion codec interfaces with supplied/trained-weight provenance and analytical fallback.
- Node compositing, masks, cryptomatte-compatible IDs, deep-output adapter, EXR/PNG pipelines.
- Render queue, deterministic frame stepping, distributed worker protocol.

Exit gates:
- Reference scenes quantify error against named offline baselines.
- Gradient finite-difference checks and long accumulation stability pass.

### M10 — Rigging, deformation, animation, and motion synthesis

Deliverables:
- Armatures, constraints, FK/IK, pole vectors, limits, spline IK, retargeting, root motion.
- Weight painting, dual-quaternion and linear skinning, delta-mush/volume preservation, PSD/correctives, morphs.
- Curves, dope-sheet data, NLA, layers, drivers, state machines, blend trees, compression.
- Contact-preserving full-body IK, predictive foot/hand placement, aim/look/spine/eye solvers.
- Motion matching, phase features, supplied neural-model interface, style/fatigue/injury parameters.
- Reduced-coordinate active ragdolls, PD control, balance/support polygon, recovery stepping.
- FACS/ARKit-compatible facial channels, visemes, wrinkle/tension outputs, audio alignment.
- Strand/hair and gear secondary motion.

Exit gates:
- Cross-proportion retarget corpus, contact error budgets, foot-slip metrics, recovery tests, crowd performance workloads.

### M11 — Physics and unified multiphysics

Deliverables:
- PhysX WASM production path where available plus deterministic internal profiles.
- Broadphase, CCD, GJK/EPA/SAT, triangle meshlets, sparse SDF contacts.
- Rigid, character, constraints, articulations/Featherstone, vehicles, anisotropic/Stribeck/rolling/torsional friction.
- TGS/XPBD/VBD execution profiles with graph coloring and island scheduling.
- IPC/barrier solver profile with continuous collision and explicit convergence/failure report.
- Soft bodies, cloth tearing, FEM tetrahedra, fracture, debris, dust.
- MLS-MPM continuum profile for elastic/plastic/granular/fluid materials and two-way coupling.
- Eulerian/Lagrangian fluids, buoyancy, drag, wakes, surface tension.
- Differentiable/adjoint interfaces for supported smooth dynamics and explicit non-differentiable event policy.
- Shared transform/contact/stress layouts with bounded GPU upload/readback paths.

Exit gates:
- Conservation, penetration, tunneling, drift, extreme mass-ratio and long-duration suites.
- Cross-platform deterministic certification only for paths designed to satisfy it.

### M12 — Cinematic VFX and sparse combustion

Deliverables:
- Sparse brick-grid density, temperature, fuel, soot, oxygen, velocity, pressure.
- MacCormack/BFECC advection, pressure projection, vorticity confinement, turbulence, combustion, expansion, buoyancy.
- Moving SDF obstacle and two-way debris coupling.
- Blackbody spectral lookup, Beer-Lambert extinction, HG phase functions, deep shadows, emission injection into lighting.
- GPU particles, ribbons, trails, embers, ash, shockwaves, heat haze and pressure fields.
- Declarative VFX graph, seeded substeps, cache/flipbook/volume export adapters.

Exit gates:
- Explosion, fire, smoke, weather interaction and moving-obstacle reference scenes.
- Sparse residency and VRAM budgets are enforced.

### M13 — Audio, acoustics, speech/foley/music synthesis, and mastering

Deliverables:
- Sample-accurate AudioWorklet/WASM graph, buses, sidechains, automation, offline render.
- Modal impact, scraping/fracture, aeroacoustic, fluid/bubble, vehicle, weapon and mechanical synthesis.
- Waveguide/Karplus-Strong/FM/granular instruments and external neural-audio model interface.
- Articulatory/formant voice and creature synthesis with declared quality limits.
- Acoustic ray tracing, diffraction approximation, absorption/transmission, dynamic FDN/convolution.
- HOA, HRTF, Doppler and air absorption.
- BS.1770/EBU R128 metering, limiter, multiband dynamics, stem export.

Exit gates:
- Reference impulse responses, localization tests, loudness reports, glitch/dropout endurance, offline determinism.
- No Dolby/Netflix certification claim without external certification.

### M14 — Worlds, gameplay, AI, navigation, ecosystems, and UI

Deliverables:
- 64-bit sector coordinates, origin rebasing, world partition, octree/grid streaming, deterministic snapshots.
- Terrain/voxel deformation, foliage, wind, fire/weather/ecosystems.
- Navmesh/voxel navigation, dynamic cuts, flow fields, ORCA/RVO, crowd density control.
- ECS/gameplay lifecycle, tags/reactions, inventory, crafting, economy, ballistics, vehicles.
- Utility AI, HTN/GOAP, social memory, rumor/reputation, sensory fields, theory-of-mind tiers, evidence decay.
- Semantic scene constraints, WFC/SMT generation, storylets and drama manager.
- GPU MSDF UI, HarfBuzz shaping, screen/world/diegetic surfaces, signals, input contexts, accessibility and localization.

Exit gates:
- Country-scale procedural streaming scenario, dense city crowd, systemic ecosystem, and complete gameplay vertical slice.

### M15 — Networking, servers, security, saves, and modding

Deliverables:
- Headless server tick with no GPU requirement.
- WebTransport/QUIC adapter, dirty-mask deltas, acknowledged baselines, interest management.
- Rollback, prediction, reconciliation, lag-compensated rewind, replay.
- Spatial authority shards, overlap halos, atomic handoff, failure recovery.
- CRDT/diff contracts where appropriate; authoritative conflict rules elsewhere.
- Opt-in protected fields, replay validation, Merkle asset/shader attestation, lobby policies.
- Capability-scoped QuickJS/WASM mod sandbox, fuel, memory quota, WGSL validation.
- Optional peer mesh and commit/reveal experiments; no claim that client-side anti-cheat is absolute.
- Verifiable compute receipt research adapter, off critical path.

Exit gates:
- Loss, latency, reorder, shard failure, cheating, malicious mod, save corruption and migration suites.

### M16 — Cameras, cinematics, video, and sequencing

Deliverables:
- Physical lenses, anamorphic/fisheye/tilt-shift profiles, shutter/rolling shutter, DoF, aberrations and breathing.
- Collision whiskers/SDF sweeps, anticipation, late latch, trauma/comfort, cutaways, sensor modes.
- Camera graph and Lie-algebra quaternion transitions; virtual operator, multi-subject composition, portals/mirrors.
- Sequencer, sample-accurate tracks, time dilation, camera director, replay/photo/hero-shot modes.
- Video frame/audio export, render queue, deterministic timelines and media metadata.

Exit gates:
- Camera collision, composition, VR comfort, temporal history and export synchronization suites.

### M17 — XR and hardware

Deliverables:
- WebXR stereo instancing, foveation adapters, spacewarp research profile.
- Hand joints, filtered intent, physical interaction and haptics.
- Plane/mesh/SDF room fusion, light estimation, passthrough compositing.
- Multi-window rendering, OffscreenCanvas workers, WebHID/WebMIDI/gamepad profiles.
- Hardware capability/permission flows and privacy controls.

Exit gates:
- Named headset/device matrix and motion-to-photon reports where measurable.

### M18 — Asset pipeline, OpenUSD, streaming, and live operations

Deliverables:
- Native OpenUSD composition subset progressing to layers, variants, references, payloads, overrides and schemas in WASM.
- glTF 2.0 complete extension-aware pipeline with round-trip loss reports.
- OBJ/STL/PLY/Alembic/MaterialX/OpenEXR/KTX2 adapters; legally isolated FBX converter boundary.
- Content compiler for meshlets, collisions, textures, motion databases, modal audio and streamable packages.
- HTTP range/progressive fallback, mip tails, priority paging, staging rings, OPFS overlay generations.
- Signed binary patches, remote config, session pinning, reproducible cooking, HMR shadow pipelines.

Exit gates:
- Large-world progressive load, interrupted patch, offline boot, reimport, round-trip and migration suites.

### M19 — Platform, deployment, QA, and self-tuning

Deliverables:
- Web/PWA/desktop exports; documented mobile/browser matrix; native wrapper boundaries.
- Headless WebGPU/software raster visual CI with perceptual diffs.
- Cross-platform state-hash watchdog for deterministic profiles.
- Bot playtest swarms, coverage/stuck/performance heatmaps.
- Fault injection for device loss, network faults, storage corruption and invalid inputs.
- Leak/fragmentation sentinel, allocation epochs, NaN quarantine.
- Bounded hardware auto-tuner for tile sizes, precision and CPU/GPU variants.
- Runtime specialization, copy-and-patch templates, cache caps, data-layout migration, fast/exact math tiers.

Exit gates:
- Clean deployment and update on every supported target.
- Endurance, thermal, memory, recovery, accessibility and security reports.

### M20 — Research profiles and non-standard worlds

Deliverables:
- 4D slicing, non-Euclidean portals, logarithmic scale coordinates.
- Retarded-time/relativistic optical profile.
- Quantum-analogue superposition gameplay state.
- Atmospheric/ecological emergence and rule-fusion experiments.
- Procedural DNA/residual streaming and saliency-based network scheduling.
- Causal world branches and selective re-simulation.

Exit gates:
- Each profile is isolated, bounded, reproducible and cannot weaken the production core.

### M21 — Documentation and ecosystem completion

Deliverables:
- Generated API reference, architecture book, examples, recipes, diagnostics guide.
- Feature/capability/device matrices and maturity labels.
- Plugin SDK, schema SDK, shader/material/node authoring SDK.
- Migration/deprecation/security policies.
- Complete sample projects: DCC pipeline, cinematic scene, open-world runtime, multiplayer, XR, offline render.
- Governance, release checklist, benchmark reproducibility package.

Exit gates:
- A new user can reproduce every supported production workflow from clean installs and published documentation.

## 7. Cross-cutting performance work

The following requested techniques are implemented only where measurements justify them:

- GPU-driven indirect submission and render bundles
- Hi-Z two-pass culling and CPU/WASM fallback
- Visibility-buffer compute shading and hybrid transparency
- Software VRS, temporal amortization, dynamic resolution
- f16 precision tiers and packed G-buffers
- Meshlet/mip-tail progressive streaming
- Spatial hashes, Morton layouts, scans and radix compaction
- Dirty-bit temporal memoization
- Runtime scene specialization and bounded kernel caches
- E-graph optimization
- Pipeline overlap and late-latching
- Neural surrogate adapters with analytical guardrails
- Profile-guided data layouts
- Fast/exact transcendental tiers

No multiplier becomes documentation until reproduced by a checked-in benchmark with environment metadata, confidence intervals, correctness comparison, and a baseline that represents competent competing code.

## 8. Required production scenarios

The program is not complete without these end-to-end scenarios:

1. **Creation:** import → edit → modifier/node graph → sculpt/retopo → UV/paint/bake → rig/animate → export/reimport.
2. **Renderer:** streamed city with virtual geometry/textures, weather, crowds, vehicles, GI, reflections, shadows, transparency, VFX and dynamic resolution.
3. **Cinematic:** physical cameras, sequencer, facial/body animation, combustion, acoustics, offline render, compositing and synchronized media export.
4. **Simulation:** rigid/articulated/cloth/soft/fracture/fluid/MPM interaction with diagnostics and deterministic replay profile.
5. **Multiplayer:** partitioned world, authoritative servers, rollback, shard handoff, saves, mods and hostile-network testing.
6. **XR:** stereo/foveation, hands, room geometry, spatial audio, accessibility and device loss.
7. **Headless CI:** reproducible build, asset cooking, bot playtest, visual diff, fault injection, package verification and deployment.

## 9. Release policy

- Work lands in bounded subsystem branches or commits and is integrated only when milestone gates pass.
- Experimental modules remain explicitly experimental and outside production claims.
- Renderer changes land in `faoxomjs-renderer` first, then synchronize exactly into FaoxomJS.
- Each releasable milestone receives full type, behavior, package, browser, source-drift, identity, benchmark and clean-registry certification.
- npm/GitHub publication occurs only after applicable gates pass.
- Generated dependencies, caches and temporary artifacts are removed after certification to preserve workspace limits.

## 10. Immediate execution order

1. Implement M0 capability registry and inventory automation.
2. Implement M1 schemas, state snapshots/diffs, deterministic scheduler and trace substrate.
3. Use those foundations for M2 geometry and M7 material IR rather than adding disconnected classes.
4. Unify the renderer in M8 only after the material and render-world contracts are stable.
5. Build every later system on the same state, graph, scheduling, telemetry and migration contracts.

This order is mandatory: skipping it would reproduce the current industry failure mode of broad feature names without coherent composition or verifiable production maturity.
