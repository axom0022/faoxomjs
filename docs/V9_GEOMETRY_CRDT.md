# Runtime topology editing and geometry CRDT

`GeometryCRDT` is a deterministic replicated mesh model for concurrent runtime topology edits. Vertices and polygonal faces use Lamport-stamped last-writer-wins records with persistent deletion tombstones. Operations are immutable, globally identified, idempotent, and merge in deterministic stamp order.

Local operations create, update, and delete vertices or faces. Vertex deletion can cascade to dependent faces. `splitEdge()` inserts a shared vertex into every incident polygon while preserving winding. `extrudeFace()` constructs a translated cap and consistently wound side polygons from the source face normal.

Concurrent replicas converge independently of delivery order. A later update can intentionally revive a tombstoned record, while stale updates cannot. Faces referencing deleted vertices are excluded from live topology. Validation reports degeneracy and reference failures.

Snapshots include canonical operation order and a deterministic integrity hash. Compaction accepts an application-provided causal watermark and removes only tombstones and operations known to be globally observed. This avoids unsafe garbage collection under disconnected collaboration.

The CRDT can feed virtual-geometry snapshot staging, BVH rebuilds, content-addressed asset derivations, and `RealityKernel` transactions without treating mutable render buffers as authoritative state.
