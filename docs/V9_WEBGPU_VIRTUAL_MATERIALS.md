# WebGPU virtual-material resolution

`WebGPUVirtualMaterialResolver` joins the bindless material table with virtual-texture residency in one device compute stage. Shading queries provide material IDs, UV coordinates and desired mip levels. Results contain base color, opacity, metalness, roughness, IOR, transmission, emission and compact texture handles.

Texture handles are mapped explicitly to virtual-texture layers. The shader requests the desired page through the atomic feedback bitset, walks progressively coarser mips until it finds a resident page, applies half-texel atlas clamping, and multiplies the sampled base-color page by the material factor. Missing pages retain a defined fallback while generating streaming feedback.

Material-table dirty ranges are uploaded before dispatch. Query and result buffers grow geometrically, while mappings can be changed incrementally. The 64-byte result record is directly consumable by visibility, raster, ReSTIR and wavefront shading passes.
