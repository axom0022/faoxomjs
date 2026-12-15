# Micropolygon displacement

`MicropolygonDisplacementTessellator` determines a power-of-two dicing rate from projected edge length, target pixel size, and displacement-frequency bounds. Power-of-two levels support consistent shared-edge policies in higher-level patch schedulers.

Triangles are diced in barycentric space with unique lattice vertices. Positions, normals, and UVs interpolate from the control triangle; a displacement callback evaluates each vertex and moves it along the normalized shading normal. Output includes indexed micropolygons and displaced bounds for culling and BVH construction.

Dicing is explicitly capped and reports clamped patches. Packed 48-byte vertex records contain position, normal, UV, barycentrics, and displacement height, with a separate index buffer for GPU upload or virtual-geometry clustering.
