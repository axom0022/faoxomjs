# v9 OutlineRenderer

`OutlineRenderer` renders cached `EdgeOutlineGeometry` as a second scene pass. It accepts a whole scene, one selected root, or an array of selected roots. The pass preserves the renderer's `autoClear` setting and can use depth-tested or always-visible line materials.

```js
const outlines = new OutlineRenderer(renderer, {
  color: 0x000000,
  thresholdAngle: 20,
  depthTest: true
});

renderer.render(scene, camera);
outlines.render(scene, camera, selectedObjects);
```

Call `invalidate(geometry)` after topology changes. Call `dispose()` when the pass is no longer needed.

## Limits

The implementation extracts static geometric edges. Object world transforms and instanced object transforms are respected at object level, but per-vertex skinning, morph deformation, and screen-space silhouette detection are not reconstructed in the outline geometry. WebGL line width remains platform-dependent.
