import {
  WeightedNURBSSurface, SmartUVUnwrapper, TangentSpaceGenerator,
  SculptSession, GeometryNodeGraph, HairGroom, ProceduralAssetFactory
} from "../src/index.js";

const controlNet = [];
for (let u = 0; u < 5; u++) {
  const row = [];
  for (let v = 0; v < 5; v++) row.push([ u - 2, Math.sin(u) * Math.cos(v) * .3, v - 2, 1 ]);
  controlNet.push(row);
}

let shell = new WeightedNURBSSurface(controlNet).tessellate({ segmentsU: 64, segmentsV: 64 });
shell = new SmartUVUnwrapper({ angle: Math.PI / 4, padding: .015 }).unwrap(shell);
TangentSpaceGenerator.generate(shell);

const sculpt = new SculptSession(shell, { symmetry: { x: true } });
sculpt.stroke("crease", [ 1, 0, 0 ], { radius: .5, strength: .08 });

const graph = new GeometryNodeGraph;
graph.addNode("source", "value", { value: sculpt.result() });
graph.addNode("solid", "solidify", { thickness: .04 });
graph.addNode("output", "output");
graph.connect("source", "solid", "geometry").connect("solid", "output", "geometry").setOutput("output");
const finalShell = await graph.evaluate({ cacheKey: "final-shell" });

const groom = new HairGroom({ seed: 12 }).generateFromSurface(finalShell, { count: 512, segments: 12, length: .25, curl: 1.5 });
const hairCards = groom.toCardGeometry({ width: .008 });
const gear = ProceduralAssetFactory.gear({ teeth: 36, thickness: .16 });

console.log({ shellVertices: finalShell.attributes.position.count, hairCardVertices: hairCards.attributes.position.count, gearVertices: gear.attributes.position.count });
