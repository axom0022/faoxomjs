# WebGPU texture-memory virtualization adapter

`WebGPUTextureMemoryAdapter` supplies a renderer-specific texture-tile backend for `GPUMemoryVirtualizer`. Each virtual allocation represents one fixed-format 2D tile with a texture, view and recoverable byte shadow.

Uploads support bounded partial writes into the shadow and issue complete `queue.writeTexture` updates. Rows are repacked to WebGPU's 256-byte alignment requirement without changing logical texel layout. Allocation, eviction, download, device-loss recovery and prewarming therefore use the existing virtualizer lifecycle.

The adapter exposes a convenience virtualizer factory with tile-granular budgets and resident-tile limits. It reports logical uploads separately from alignment padding and destroys physical textures on eviction or disposal.
