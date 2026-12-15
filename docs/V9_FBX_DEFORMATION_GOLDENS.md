# FBX deformation and outline goldens

The deterministic reference asset at `tests/fixtures/fbx/deformation-reference.json` records canonical FBX cluster semantics: source coordinates and units, indexed geometry, four-component skin indices and weights, bind matrix, posed bone matrices, and independently calculated deformed positions.

SHA-256: `7ac355906cc61d0e19b60f2cc8d6b5e7faefbfc61867a577c18ee20b5add8178`

`createDeformedGeometry()` evaluates morph positions and normalized linear-blend skinning using bind, bone-palette and inverse-bind matrices. `OutlineRenderer` snapshots skinned or morphed geometry each frame before edge extraction, so outlines follow deformation rather than cached rest topology positions.

The exact SVG golden is `tests/goldens/fbx-skinned-outline.svg`.

SHA-256: `7f525add5f5f9b6f76055b7c3e5c389db6687bd616033e1f10eca2ad5e2e7b91`

Validation compares every deformed component within `1e-6`, regenerates the SVG text byte-for-byte, verifies deformed outline construction, and retains the golden as a directly inspectable visual artifact. This certifies the included deterministic fixture; it does not claim provenance from a third-party proprietary FBX file.
