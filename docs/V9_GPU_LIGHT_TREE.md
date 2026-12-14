# GPU light trees and emissive sampling

`GPULightTree` builds a deterministic binary hierarchy over analytic or finite lights. Every node stores spatial bounds and aggregate scalar power. Sampling traverses children using a conservative power-over-squared-distance importance bound evaluated at the shading point, accumulating the exact discrete selection PDF. Leaves may contain one or several lights.

`refit()` updates node bounds and power bottom-up while retaining topology and leaf ordering, allowing moving lights to avoid a rebuild when light count is stable. `pack()` emits 48-byte nodes and a packed leaf-order buffer suitable for WebGPU storage buffers.

`EmissiveTriangleSampler` filters degenerate and black triangles, computes area-times-emission power, constructs an O(1) Walker alias table, and samples uniform barycentrics over the selected triangle. Results expose both triangle-selection and area-measure PDFs for MIS with BSDF, environment, or ReSTIR proposals. Packed triangle and alias buffers are directly uploadable.

`LightAliasTable` also supports arbitrary environment-map texels, mesh clusters, or light-tree leaf distributions. Zero-total distributions fall back to a valid uniform PDF rather than generating non-finite weights.
