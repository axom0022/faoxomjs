import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),"..");
const files=fs.readdirSync(path.join(root,"tests")).filter(name=>name.endsWith(".test.mjs")).sort();
const started=Date.now();
for(const name of files){const result=spawnSync(process.execPath,[path.join(root,"tests",name)],{cwd:root,stdio:"inherit"});if(result.status!==0){console.error(`FAILED ${name}`);process.exit(result.status||1);}}
console.log(JSON.stringify({suite:"faoxom-unit",files:files.length,durationMs:Date.now()-started,passed:true}));
