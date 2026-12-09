# v9 FBX transform and skin-binding behavior

The binary parser supports the 13-byte FBX 7.4 and 25-byte FBX 7.5+ record formats, stops at the root null sentinel, and rejects invalid node/property boundaries.

Model transforms now evaluate FBX rotation order plus translation, rotation/scaling offsets and pivots, pre-rotation, local rotation, inverse post-rotation, and local scaling. Geometric translation, rotation, and scaling are applied to the generated mesh child rather than to the model hierarchy.

Skin clusters now interpret:

- `Transform` as the mesh bind matrix.
- `TransformLink` as the bone's global bind transform; its inverse is stored as the skeleton bone inverse.

Weights continue to retain the four strongest influences and are normalized per generated vertex.

## Remaining evidence limits

Axis-system and unit conversion still require explicit scene-global handling. Animated pivot evaluation is only partially represented because ordinary quaternion tracks do not encode all FBX pivot terms. Golden binary/ASCII fixtures and the originally reported failing character asset are still needed to certify visual deformation parity.
