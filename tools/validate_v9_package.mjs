import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),"..");
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"faoxom-v9-package-"));
function run(command,args,cwd){const result=spawnSync(command,args,{cwd,encoding:"utf8",env:Object.assign({},process.env,{npm_config_audit:"false",npm_config_fund:"false"})});if(result.status!==0)throw new Error(`${command} ${args.join(" ")} failed\n${result.stdout}\n${result.stderr}`);return result.stdout;}
try{
  const packed=JSON.parse(run("npm",["pack","--json","--pack-destination",temp],root));const tarball=path.join(temp,packed[0].filename),consumer=path.join(temp,"consumer");fs.mkdirSync(consumer);fs.writeFileSync(path.join(consumer,"package.json"),JSON.stringify({private:true,type:"module"}));run("npm",["install","--ignore-scripts",tarball],consumer);
  const script=`import Faoxom,{Mesh,Vector3,Scene}from'faoxomjs';import{WorkflowRuntime,StateArchive,RuntimeTelemetry}from'faoxomjs/runtime';import{CRDTDocument}from'faoxomjs/world';import{AcousticRayTracer}from'faoxomjs/audio';import{WebXRDepthSensing}from'faoxomjs/xr';const constructors=[Mesh,Vector3,Scene,WorkflowRuntime,StateArchive,RuntimeTelemetry,CRDTDocument,AcousticRayTracer,WebXRDepthSensing];if(!Faoxom||constructors.some(v=>typeof v!=='function'))throw new Error('package export missing');console.log(JSON.stringify({passed:true,exports:constructors.length+1,version:Faoxom.VERSION}));`;
  fs.writeFileSync(path.join(consumer,"validate.mjs"),script);const output=run(process.execPath,["validate.mjs"],consumer).trim();const sha256=crypto.createHash("sha256").update(fs.readFileSync(tarball)).digest("hex");console.log(JSON.stringify({tool:"v9-package-validation",passed:true,tarball:packed[0].filename,packageBytes:packed[0].size,unpackedBytes:packed[0].unpackedSize,files:packed[0].entryCount,sha256,consumer:JSON.parse(output)},null,2));
}finally{fs.rmSync(temp,{recursive:true,force:true});}
