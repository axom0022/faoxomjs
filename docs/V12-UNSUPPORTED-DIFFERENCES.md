# V12 unsupported differences register

This register is part of the certification boundary. An entry remains a blocker unless it is explicitly excluded by the agreed headless scope or resolved with permanent test evidence.

| ID | Scope | Status | Current difference | Impact / boundary |
| --- | --- | --- | --- | --- |
| `boolean-transformed-fuzz` | Modeling Boolean | Resolved | Neighbor-cell distance welding, adaptive BSP retries, and bounded curve snapping certify all operations across the permanent eight-case corpus and 256 broad transformed-box seeds. | Resolved for the published transformed-box fuzz envelope by `validate:v12:booleans`; other operand classes retain their own certification requirements. |
| `uv-angle-solver` | UV parameterization | Partial | Angle refinement is an LSCM-initialized analytic-gradient constrained optimizer, not a formal complete ABF++ angle-system implementation. | Pathological charts can converge differently from Blender. |
| `retopology-continuous-tracing` | Retopology | Partial | Patch matching uses sampled boundary signatures and geometric welding; arbitrary nonconforming topology is unsupported. | Production flow equivalence is not certified for arbitrary surfaces. |
| `dyntopo-general-incidence` | Sculpt | Partial | Dynamic-topology splitting handles triangular and polygonal incident faces with deterministic synchronous and cooperatively yielding cancellable execution, but adaptation remains serial and local. | Production-scale parallel dyntopo throughput and arbitrary pathological incidence are not yet certified. |
| `out-of-core-durable-adapter` | Sculpt storage | Partial | IndexedDB and File System Access adapters pass standards-shaped transaction, binary persistence, corruption, deletion, checksummed durable-manifest, and manifest-driven resume contracts. | Injected quota failure preserves dirty pages for successful retry, and permission revocation is rejected deterministically; physical browser reload, vendor quota behavior, and filesystem durability matrices are not yet certified. |
| `voxel-adaptive-octree` | Voxel remeshing | Partial | The implementation now provides deterministic closed-manifold marching tetrahedra and uniform-grid and narrow-band adaptive-octree dual contouring with bounded regularized QEF placement, deterministic pruning, and closed-manifold extraction; active surface leaves currently converge to the requested finest level. | Mixed-resolution surface leaves, crack-free coarse/fine stitching, and production-scale adaptive equivalence are not yet certified. |
| `physical-gpu` | Device certification | Excluded | Physical/native GPU execution is unavailable in the headless certification environment. | Explicitly excluded from the agreed scope. |
| `xr-headset` | Device certification | Excluded | Physical XR headset execution is unavailable. | Explicitly excluded from the agreed scope. |

Focused API or fixture coverage does not resolve an entry. Resolution requires a version, permanent evidence, diagnostics, determinism checks, and representative production workloads.
