# FaoxomJS whole-engine performance opportunity audit

## Scope and standard

The review covers 800 JavaScript source files and approximately 72,412 source lines across rendering, simulation, animation, assets, networking, XR, audio, world streaming, and offline processing.

An opportunity is classified as no-regression only when it preserves public API behavior, deterministic order, retained-value safety, output bytes where compatibility requires them, backend fallbacks, and validation. Scratch values must remain private and cache entries must be generation-validated and invalidated when a dependency changes.

A tenfold improvement is realistic for several specific CPU paths. It is not a defensible promise for every complete frame because native GPU work, browser driver overhead, network latency, and intrinsically linear output materialization remain lower bounds.

## Priority 0: renderer submission and frame allocation

| Priority | Location | Finding | Better alternative without semantic loss | Likely impact |
| --- | --- | --- | --- | --- |
| P0 | `WebGPURenderer.render` | Per visible object allocates matrices, an 80-float upload, default colors, world-split arrays, bind-group entry arrays, and two bind groups every frame. | Keep generation-safe per-object render records containing persistent model upload storage, model/material bind groups, skeleton bind groups, normal-matrix scratch, and world-split scalar scratch. Rebuild only when pipeline layout, texture/sampler, skeleton buffer, or resource generation changes. | 5–20x lower main-thread submission cost in object-heavy WebGPU scenes; near-zero frame garbage. |
| P0 | `WebGLRenderer.uploadUniform` | Matrix, vector-array, color-array, and numeric-array uniforms repeatedly convert to fresh `Float32Array` values. | Upload compatible typed storage directly; maintain per-program grow-only flatten scratch for object arrays; cache immutable uniform conversions by value/version. | 2–10x faster uniform-heavy submission and substantial GC reduction. |
| P0 | `WebGLRenderer` shadow, lighting, precision, and material paths | Many `Vector3`, `Matrix3`, `Matrix4`, `Color`, and short typed arrays are created inside render and shadow loops. | Renderer-owned scratch frames indexed by recursion depth, plus immutable shared default colors and matrices. Copy only values that escape. | 2–8x CPU improvement in light-, shadow-, and high-precision-heavy frames. |
| P0 | `WebGPURenderer` visible collection | New opaque and transparent arrays plus a new render closure are created every frame, while the compiled runtime still feeds an object traversal path. | Persistent visible arrays with length reset; hoist render-record function; consume compiled execution order directly when valid and retain traversal fallback. | 1.5–4x scene-submission improvement and zero list garbage. |
| P0 | WebGPU compute systems | `WebGPUWavefrontPipeline`, FLIP, FEM, VCM, geometry CRDT, virtual-material resolution, and related passes create bind groups and entry arrays for stable resources on every dispatch. | Cache bind groups by pipeline-layout identity and resource generations; invalidate on buffer resize/replacement. Prebuild pass records for stable stage graphs. | 3–20x command-encoding improvement depending on stage and bounce count. |

## Priority 1: simulation, animation, and geometry

| Priority | Location | Finding | Better alternative without semantic loss | Likely impact |
| --- | --- | --- | --- | --- |
| P1 | `PhysicsWorld.step`, CCD, and contact solve | Step replaces maps, creates sets, and allocates many vectors per pair, contact, friction solve, CCD sweep, and query. | Clear and reuse maps/sets; world-owned vector/matrix scratch lanes; pooled contact work records; cache static mesh world vertices and BVHs by transform generation. | 3–10x on contact-heavy CPU physics, lower P95 pauses. |
| P1 | `DeterministicIslandScheduler.solve` | `filter`, `map`, closure creation, commit object creation, and sorting occur each solve. | Reusable active/prepared/commit arrays; indexed task callbacks; stable radix or insertion ordering for already sorted island IDs. | 2–6x scheduler CPU reduction while preserving deterministic commit order. |
| P1 | `SkinnedCrowd.update/render` | Capacity-sized typed arrays and uniform arrays are allocated per update/render; setup maps agents into temporary objects. | Persistent grow-only pose, culling, uniform, and readback scratch; dirty ranges; packed agent writer without intermediate objects. | 5–30x crowd CPU setup/update improvement and zero steady-state garbage. |
| P1 | `DeformedGeometry` | Morph and skin evaluation creates vectors and a matrix inside each vertex/influence path and calls skeleton update per queried vertex. | Caller- or geometry-owned scratch bundle; update skeleton once per deformation batch; scalar morph accumulation; batch deformation API preserving the scalar API. | 5–25x CPU deformation and raycast preparation. |
| P1 | `NeuralMotion.inferBatch` | Converts generic inputs repeatedly and allocates a sample buffer per call. | Persistent sample workspace; direct strided reads for arrays and typed arrays; specialized typed fast path with generic fallback. | 2–8x inference preparation. |
| P1 | `GPUAnimationPipeline` | Batch setup is fixed, but individual runtime changes still upload the entire prefix and recompute pose sharing. | Dirty interval accumulation and one `commitInstances()` upload per frame; incremental palette reference counts. Existing immediate API can auto-commit for compatibility. | 5–100x when many agents change in one frame. |

## Priority 1: GPU upload and command scratch

| Priority | Location | Finding | Better alternative without semantic loss | Likely impact |
| --- | --- | --- | --- | --- |
| P1 | `GPUParticles.update`, Gaussian sorting, ray queries, foveation, wavefront settings | New 4-to-40 element typed arrays are created for routine uniform/parameter uploads. | Constructor-owned `ArrayBuffer` views reused for every write. | Eliminates thousands of small allocations; 1.2–3x CPU improvement in pass-heavy frames. |
| P1 | `HiZOcclusion`, virtual geometry, virtual texture feedback | Clearing allocates a new capacity-sized zero array and uploads it. | Encode `clearBuffer` on the command encoder, or retain one bounded zero page and issue chunked writes where clear commands are unavailable. | 2–20x faster large clears and sharply lower bandwidth/GC. |
| P1 | `WebGPURenderer` matrix uploads | Shadow and light matrix uploads clone into new `Float32Array` instances. | Persistent 16-float upload scratch or native typed matrix storage. | Removes per-light/per-shadow allocations. |
| P1 | `WorldExecutionPlan.compileSubmission` | Slices signature storage and allocates a values array for every submission compile. | Reusable sort key/value workspaces with explicit count; sorter accepts bounded views without retaining them. | 1.5–4x submission rebuild speed. |
| P1 | `WorldSubmissionExecutor.build/executewebgpu` | Recreates visible arrays, group record arrays, resolved arrays, and bundle execution arrays on rebuild/execution. | Persistent group descriptors and bundle list; update lengths and generation stamps; consume typed submission spans directly. | 2–8x rebuilds and allocation-free steady execution. |

## Priority 2: asset, bake, and streaming wall time

| Priority | Location | Finding | Better alternative without semantic loss | Likely impact |
| --- | --- | --- | --- | --- |
| P2 | FBX node resolution | Independent child/property array decodes are awaited serially. | Bounded decode pool with deterministic result placement and identical final tree order. | 2–8x large FBX decode wall time. |
| P2 | `VTShadowBaker` | Every page bake is awaited serially. | Bounded concurrency using the existing memory/page budget; commit pages in stable coordinates. | 4–16x wall-time improvement on multi-core or GPU-backed bakers. |
| P2 | `VirtualShadowLightManager.processFeedback` | Feedback readback for every light view is serial; duplicate detection uses repeated linear `some`. | Concurrent independent readbacks; per-view reusable ID set; deterministic final stable sort. | 2–12x feedback wall time with many views. |
| P2 | `UniversalMaterialBaker` | Per pixel allocates accumulation arrays, UV arrays, sliced arrays, feature arrays, and awaits each sample serially. | Scalar/reusable accumulation, packed feature storage, bounded tile sampling, ordered commits, and worker/GPU kernels for pure samplers. | 5–30x baking speed, much lower peak garbage. |
| P2 | `NeuralRadianceLightBaker` | Clones every probe each iteration and allocates a 27-value sum per probe. | Two packed SH typed buffers and one scratch accumulator per worker; swap buffers after each iteration. | 5–20x propagation speed and lower memory. |
| P2 | `NeuralGeometryCompressor.trainCodebook` | Reallocates sums and weights every iteration and performs scalar exhaustive assignment. | Reuse accumulators; block centers for cache locality; worker-partition assignment with deterministic reduction. | 2–10x training speed without changing codebook math. |
| P2 | `RuntimeDelivery.update` | Allocates candidate/selected/set/history objects, fully sorts all candidates, and shifts history. | Persistent arrays and membership stamps; bounded top-k heap when budget limits selection; ring-buffer history. | 2–8x large streaming catalog updates. |

## Priority 2: state, networking, and rollback

| Priority | Location | Finding | Better alternative without semantic loss | Likely impact |
| --- | --- | --- | --- | --- |
| P2 | `RollbackSimulation.hashState` | Creates a `Float64Array` and `Uint8Array` for every numeric value and sorts object keys each hash. | One reusable 8-byte `DataView`; cache canonical key order by object schema/constructor; iterative stack to avoid closures. | 3–15x large-state hashing. |
| P2 | `IncrementalStateArchive` | Constructs encoders/decoders and JSON text for every section every capture. | Persistent codec instances, section version/hash cache, and direct byte hashing without decode-to-string. Preserve the exact serialized envelope. | 2–10x snapshot capture. |
| P2 | `NetworkedWorld` | Uses repeated `JSON.stringify` for baseline equality and a new encoder for byte accounting. | Field-type-specific equality, stable version stamps, one persistent encoder, and cached serialized payload for send/size. Preserve wire JSON. | 2–10x delta generation and lower GC. |
| P2 | `DeterministicStateSynchronizer` | Multiple binary envelope passes duplicate traversal and allocation. | Writer reset/reuse, pre-sized output, and hash while writing the first envelope. Preserve packet bytes and hash. | 1.5–4x synchronization packet production. |

## Priority 2: audio and XR

| Priority | Location | Finding | Better alternative without semantic loss | Likely impact |
| --- | --- | --- | --- | --- |
| P2 | `AcousticRayTracer.trace` | Allocates energy, phase, received-energy, direction, and arrival records inside ray/bounce loops. | Trace-local typed arenas and vector scratch; copy only accepted arrivals into retained result storage. | 3–15x dense acoustic tracing. |
| P2 | `WebXRDepthSensing.update` | Allocates a full depth image every CPU XR frame. | Ping-pong two retained depth buffers and resize only when dimensions change. | Removes full-frame allocation; 1.5–4x CPU depth ingestion. |
| P2 | `WebXRAnchorStore.update` | Builds a new tracked set, changed list, and matrix arrays every XR frame. | Retained identity epoch marks, reusable changed list, and retained 16-float matrices per anchor. | 2–6x anchor-heavy XR updates. |

## Safe implementation rules

1. Cache only behind explicit dependency generations: pipeline layout, buffer generation, texture/sampler generation, skeleton generation, material version, geometry version, and scene hierarchy version.
2. Reuse only private scratch. Publicly returned arrays, vectors, matrices, packets, and reports remain independently retained unless an existing API explicitly accepts a target.
3. Keep deterministic ordering. Parallel work writes to predetermined slots and commits in the original stable order.
4. Preserve binary and JSON wire formats where public compatibility depends on exact bytes.
5. Keep WebGL2, WebGPU, CPU, Node, worker, and XR fallback paths.
6. Add before/after allocation counts, medians, P95, output hashes, and retained-value tests for every optimized path.
7. Reject an optimization if its invalidation cannot be proven by a permanent mutation test.

## Recommended execution order

### Phase A: likely largest frame-time gain

1. Cache WebGPU object/material/skeleton bind groups.
2. Remove WebGPU per-object matrix, material, color, split, and entry-array allocations.
3. Replace WebGL uniform conversion allocations with direct/persistent storage.
4. Replace WebGL shadow/light/high-precision temporary math objects with scratch frames.
5. Cache stable compute bind groups across wavefront, FLIP, FEM, VCM, CRDT, and virtual-material passes.

### Phase B: simulation and crowd P95

6. Pool physics contact/CCD scratch and reuse per-step containers.
7. Make crowd and animation updates dirty-range based with one commit upload.
8. Add batch deformation scratch and one skeleton update per batch.
9. Replace large GPU zero uploads with command-buffer clears.

### Phase C: loading and offline throughput

10. Add deterministic bounded concurrency to FBX decode, shadow page baking, and shadow feedback.
11. Convert material and radiance baking to packed ping-pong storage.
12. Reuse rollback, archive, networking, acoustic, and XR frame scratch.

## Expected outcome

The renderer P0 work is the strongest candidate for a tenfold CPU-frame improvement in large object-heavy scenes because it removes per-object WebGPU bind-group creation and widespread render-loop allocation. Crowd setup, material baking, acoustic tracing, rollback hashing, and some multi-stage WebGPU encoders can also individually exceed tenfold improvement.

A whole-engine tenfold claim should be made only after the canonical physical-device scene demonstrates it end to end. The correct target is zero steady-state garbage, generation-safe cached GPU state, one upload per dirty range, no redundant resource binding, and bounded parallelism for independent work.
