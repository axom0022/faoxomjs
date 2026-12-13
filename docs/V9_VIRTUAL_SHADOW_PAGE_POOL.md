# FaoxomJS v9 shared virtual-shadow physical atlas

`VirtualShadowPhysicalPagePool` allows many `VirtualShadowMap` instances and light views to share one depth-texture array.

## Residency

- one physical array and comparison sampler are created for the pool;
- maps lease global layers by virtual page ID;
- cache hits update global recency and request weight;
- when full, eviction is global rather than restricted to one light;
- unpinned pages use deterministic LRU, weight, and stable-key ordering;
- eviction callbacks immediately clear the owning map’s page-table entry;
- pinned pages cannot be evicted;
- a fully pinned atlas rejects allocation instead of corrupting residency;
- releasing or disposing a map returns all of its layers without destroying the shared texture.

`VirtualShadowMap` accepts `pagePool` in its options. Its physical texture, array view, comparison sampler, page allocation, pinning, reporting, layer rendering, eviction handling, and disposal automatically switch to shared-atlas behavior. Per-map virtual page tables remain independent.

The shared atlas removes the previous requirement for every point-light face or sampled area-light view to allocate a separate physical depth array. Physical-device stress, fragmentation policies beyond fixed-size pages, and cross-queue lifetime certification remain outstanding hardware work.
