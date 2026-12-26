import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { TopologyMesh, TopologyDiagnostics } from "../src/index.js";

const size=Math.max(32,Number(process.env.FAOXOM_TOPOLOGY_SCALE||192)|0),positions=[],faces=[];
for(let y=0;y<=size;y++)for(let x=0;x<=size;x++)positions.push([x/size,y/size,Math.sin(x*.07)*Math.cos(y*.09)*.001]);
const stride=size+1;
for(let y=0;y<size;y++)for(let x=0;x<size;x++){const a=y*stride+x;faces.push([a,a+1,a+stride+1,a+stride]);}
const started=performance.now(),mesh=TopologyMesh.fromFaces(positions,faces),constructionMs=performance.now()-started;
const queryStarted=performance.now();let incidenceChecksum=0;for(let sample=0;sample<256;sample++){const id=(sample*2654435761>>>0)%mesh.vertices.length;incidenceChecksum+=mesh.vertexEdges(id).length+mesh.vertexFaces(id).length+mesh.adjacentVertices(id).length;}const queryMs=performance.now()-queryStarted;
const validationStarted=performance.now(),validation=mesh.validate(),validationMs=performance.now()-validationStarted,diagnostics=TopologyDiagnostics.inspect(mesh),memory=process.memoryUsage();
assert.equal(validation.valid,true);assert.equal(diagnostics.valid,true);assert.equal(mesh.faces.length,size*size);assert.equal(mesh.vertices.length,(size+1)*(size+1));assert.ok(constructionMs<30000);assert.ok(queryMs<10000);assert.ok(validationMs<30000);
console.log(JSON.stringify({format:"faoxom-v12-topology-scale-1",grid:size,vertices:mesh.vertices.length,edges:mesh.edges.length,faces:mesh.faces.length,halfEdges:mesh.halfEdges.length,constructionMs:+constructionMs.toFixed(2),queryMs:+queryMs.toFixed(2),validationMs:+validationMs.toFixed(2),incidenceChecksum,heapUsedBytes:memory.heapUsed,correctness:true},null,2));
