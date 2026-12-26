import { TopologyMesh, TopologyEditor, ModifierStack, AdvancedCSG, AdvancedSweepGeometry, GeometryTextureBaker, SkeletonSkinModifier, PoseSpaceDeformer } from "../src/index.js";

export function buildProductionModel({ cagePositions, cageFaces, path, cutter, skeleton }) {
  const editor = new TopologyEditor(TopologyMesh.fromFaces(cagePositions, cageFaces));
  editor.insetFaces([0], 0.12).extrudeFaces([0], 0.08);
  const stack = new ModifierStack([
    { type: "bevel", options: { width: 0.01, segments: 3, weighted: true } },
    { type: "catmullClark", options: { levels: 2, previewLevels: 1 } }
  ]);
  let geometry = stack.evaluate(editor.result());
  if (cutter) geometry = AdvancedCSG.subtract(geometry, cutter, { resolution: 40, filletRadius: 0.005 });
  const trim = path ? new AdvancedSweepGeometry(path, { radius: t => 0.01 + t * 0.004, tilt: t => t * Math.PI, segments: 64 }) : null;
  const maps = geometry.attributes.uv ? new GeometryTextureBaker({ width: 512, height: 512, samples: 32, padding: 8 }).bake(geometry) : null;
  const skin = skeleton ? new SkeletonSkinModifier({ radius: bone => bone.userData.envelopeRadius || 0.08, weighting: "heat", resolution: 40 }).generate(skeleton) : null;
  const correctives = skeleton ? new PoseSpaceDeformer({ kernel: "wendland" }) : null;
  return { geometry, trim, maps, skin, correctives };
}
