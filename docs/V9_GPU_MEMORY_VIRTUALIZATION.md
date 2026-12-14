# GPU memory virtualization

`GPUMemoryVirtualizer` separates stable virtual allocation identities from transient device handles. Allocations are page-aligned, budgeted, prioritized, pinnable, and optionally backed by CPU shadow storage. Residency requests allocate device memory on demand and restore shadow contents.

When a request exceeds the residency budget, unpinned allocations are evicted by priority and least-recent use. Dirty resources can be downloaded before eviction; writes to resident resources upload immediately. Pinned-budget exhaustion and oversized allocations fail explicitly instead of silently overcommitting.

Transactional edits remove newly created allocations and restore metadata/shadow content when a callback fails. Device loss invalidates every physical handle while retaining virtual state. Recovery installs a replacement adapter and can prewarm selected resources in deterministic order.

The adapter contract supports WebGPU buffers, textures represented through application-specific handles, native backends, and test devices without adding a core dependency.
