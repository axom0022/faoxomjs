import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),"..");
const packageJson=JSON.parse(fs.readFileSync(path.join(root,"package.json"),"utf8"));
const expected={
  runtime:["IntelligenceRuntime","SceneCommandRuntime","RuntimePermissionPolicy","RuntimeTelemetry","StateArchive","WorkflowRuntime"],
  world:["CRDTDocument","NavmeshCrowd","PortalSystem"],
  audio:["AcousticRayTracer","ProceduralFoley"],
  xr:["WebXRRoomMesh","WebXRDepthSensing","WebXRAnchorStore"],
  textures:["UVTexturePainter"],
  animation:["NeuralMotionModel","RigDefinition"],
  core:["MultiScreenFrustum"]
};
const errors=[],checks=[];
function check(ok,name,detail=""){checks.push({name,ok,detail});if(!ok)errors.push(`${name}${detail?`: ${detail}`:""}`);}
check(packageJson.version==="9.0.0-alpha.0","package-version",packageJson.version);
check(fs.readFileSync(path.join(root,"VERSION"),"utf8").trim()==="v9-alpha","version-file");
for(const [subpath,names] of Object.entries(expected)){
  const js=path.join(root,"esm",`${subpath}.js`),types=path.join(root,"esm",`${subpath}.d.ts`);check(fs.existsSync(js),`${subpath}-entry`);check(fs.existsSync(types),`${subpath}-types`);if(!fs.existsSync(js))continue;const module=await import(`${new URL(`file://${js}`).href}?audit=${Date.now()}`);const declaration=fs.existsSync(types)?fs.readFileSync(types,"utf8"):"";for(const name of names){check(typeof module[name]==="function",`${subpath}-export-${name}`);check(new RegExp(`(?:class|const|interface)\\s+${name}\\b`).test(declaration),`${subpath}-declaration-${name}`);}}
const Bundle=(await import(`${new URL(`file://${path.join(root,"FaoxomJs.js")}`).href}?audit=${Date.now()}`)).default;
for(const names of Object.values(expected))for(const name of names)check(typeof Bundle[name]==="function",`bundle-export-${name}`);
for(const [key,value] of Object.entries(packageJson.exports)){const target=typeof value==="string"?value:value.default||value.import;check(!target||fs.existsSync(path.join(root,target)),`package-export-${key}`,target||"");if(value&&value.types)check(fs.existsSync(path.join(root,value.types)),`package-types-${key}`,value.types);}
const bundles=["FaoxomJs.js","dist/faoxom.js","dist/faoxom.min.js","dist/faoxom.module.min.js"].map(file=>{const bytes=fs.readFileSync(path.join(root,file));return{file,bytes:bytes.length,md5:crypto.createHash("md5").update(bytes).digest("hex")};});
const report={tool:"v9-release-audit",version:packageJson.version,passed:errors.length===0,checks:checks.length,errors,bundles};
console.log(JSON.stringify(report,null,2));if(errors.length)process.exitCode=1;
