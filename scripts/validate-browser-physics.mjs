import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";
const root = new URL("../", import.meta.url).pathname;
const html = `<!doctype html><script type="importmap">{"imports":{"faoxomjs":"/esm/index.js"}}</script><script type="module">
import { PhysicsWorld, RigidBody, CollisionShape } from "/esm/physics.js";
import { Vector3 } from "/esm/math.js";
import { PhysXomAccelerator } from "/esm/physxom.js";
const started = performance.now();
const world = new PhysicsWorld({ iterations: 8 }); world.addBody(new RigidBody({ mass: 0, shape: new CollisionShape("plane") })); const boxes=[]; for(let i=0;i<4;i++) boxes.push(world.addBody(new RigidBody({mass:1,shape:new CollisionShape("box"),position:new Vector3(0,.51+i*1.01,0)}))); for(let i=0;i<600;i++) world.step(1/60);
const engine = new PhysXomAccelerator({ backend: "wasm-threads", threads: 2, capacity: 128, gravity: new Vector3(0,-10,0) }); const bodies=[]; for(let i=0;i<100;i++){const body=new RigidBody({position:new Vector3(0,10,0)});bodies.push(body);engine.bodyStore.create(body);} await engine.init(); const wasmResult=await engine.step(1); await engine.dispose();
globalThis.__result={crossOriginIsolated,sharedArrayBuffer:typeof SharedArrayBuffer!=="undefined",stack:boxes.map(body=>body.position.y),sleeping:boxes.every(body=>body.sleeping),manifolds:world.manifolds.size,backend:wasmResult.backend,threads:wasmResult.threads,wasmY:bodies[0].position.y,elapsedMs:performance.now()-started};
</script>`;
const mime={".js":"text/javascript",".wasm":"application/wasm",".html":"text/html",".json":"application/json"};
const server=createServer(async(req,res)=>{res.setHeader("Cross-Origin-Opener-Policy","same-origin");res.setHeader("Cross-Origin-Embedder-Policy","require-corp");try{if(req.url==="/"){res.setHeader("Content-Type","text/html");res.end(html);return;}const path=normalize(join(root,decodeURIComponent(req.url.split("?")[0])));if(!path.startsWith(root))throw new Error("invalid path");res.setHeader("Content-Type",mime[extname(path)]||"application/octet-stream");res.end(await readFile(path));}catch(error){res.statusCode=404;res.end(String(error));}});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
let browser;
try{browser=await chromium.launch({headless:true});const page=await browser.newPage();await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>globalThis.__result,undefined,{timeout:120000});const result=await page.evaluate(()=>globalThis.__result);assert.equal(result.crossOriginIsolated,true);assert.equal(result.sharedArrayBuffer,true);assert.equal(result.backend,"wasm-threads");assert.equal(result.sleeping,true);assert.ok(result.threads>=1);assert.ok(Math.abs(result.wasmY)<1e-5);result.stack.forEach((height,index)=>assert.ok(height>.4+index*.8));const report={format:"faoxom-v10-browser-validation-1",browser:await browser.version(),correctness:true,...result};const output="/home/user/reports/FAOXOM_V10_BROWSER_VALIDATION.json";await writeFile(output,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
