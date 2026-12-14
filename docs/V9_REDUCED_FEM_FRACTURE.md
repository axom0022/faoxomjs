# Reduced FEM and fracture

`TetrahedralFEMFracture` simulates volumetric tetrahedral solids with deformation gradients, Green strain, and St. Venant–Kirchhoff stress derived from Young’s modulus and Poisson ratio. Internal nodal forces are assembled from rest-shape inverses and tetrahedral volume, then integrated semi-implicitly with damping, gravity, and positional constraints.

Per-element strain energy drives fracture. Elements crossing the configured threshold are deactivated and emit their four crack-surface faces with measured failure strain, allowing topology, debris, collision, and rendering systems to consume deterministic fracture events. Degenerate rest elements are rejected.

`ReducedFEMModel` projects full nodal forces into authored modal bases, integrates generalized coordinates, and reconstructs full positions. It supports distant or repeated deformables where full element assembly is unnecessary.

Energy and fracture telemetry support conservation checks and autonomous software certification. Coupling hooks remain data-oriented so MPM, fluids, rigid bodies, and vegetation models can exchange forces externally.
