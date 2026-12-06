import path from "node:path";
import { spawnSync } from "node:child_process";
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),"..");
const runners=["run_webxr_room_mesh_validation.mjs","run_multi_screen_frustum_validation.mjs","run_acoustic_ray_tracer_validation.mjs","run_multi_next_validation.mjs","run_crdt_document_validation.mjs","run_xr_intelligence_validation.mjs","run_scene_command_runtime_validation.mjs","run_runtime_permission_policy_validation.mjs","run_runtime_foundations_validation.mjs"];
const started=Date.now();for(const runner of runners){const result=spawnSync(process.execPath,[path.join(root,"tests",runner)],{cwd:root,stdio:"inherit"});if(result.status!==0){console.error(`FAILED ${runner}`);process.exit(result.status||1);}}console.log(JSON.stringify({suite:"v9-browser",runners:runners.length,durationMs:Date.now()-started,passed:true}));
