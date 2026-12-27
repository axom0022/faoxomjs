function cookStable(value){if(value===null||typeof value!=="object")return JSON.stringify(value);if(ArrayBuffer.isView(value))return`[${Array.from(value).join(",")}]`;if(Array.isArray(value))return`[${value.map(cookStable).join(",")}]`;return`{${Object.keys(value).sort().map(key=>JSON.stringify(key)+":"+cookStable(value[key])).join(",")}}`;}
function cookHash(value){const bytes=value instanceof Uint8Array?value:new TextEncoder().encode(typeof value==="string"?value:cookStable(value));let hash=2166136261;for(const byte of bytes){hash^=byte;hash=Math.imul(hash,16777619);}return(hash>>>0).toString(16).padStart(8,"0");}
function cookBytes(value){if(value instanceof Uint8Array)return value.slice();if(ArrayBuffer.isView(value))return new Uint8Array(value.buffer,value.byteOffset,value.byteLength).slice();if(value instanceof ArrayBuffer)return new Uint8Array(value).slice();return new TextEncoder().encode(cookStable(value));}

class RuntimeAssetRegistry {
  constructor(options={}){this.name=options.name||"Runtime Assets";this.assets=new Map;this.stats={registrations:0,resolutions:0,scans:0};}
  register(id,payload,options={}){id=String(id);if(!id||this.assets.has(id))throw new Error(`Duplicate or invalid runtime asset ${id}`);const bytes=cookBytes(payload),asset={id,type:String(options.type||"binary"),version:String(options.version||"1"),dependencies:[...(options.dependencies||[])].map(String).sort(),tags:[...(options.tags||[])].map(String).sort(),bytes,hash:cookHash(bytes),metadata:options.metadata?JSON.parse(JSON.stringify(options.metadata)):null};this.assets.set(id,asset);this.stats.registrations++;return this;}
  descriptor(id){const value=this.assets.get(String(id));if(!value)throw new Error(`Unknown runtime asset ${id}`);return{id:value.id,type:value.type,version:value.version,dependencies:value.dependencies.slice(),tags:value.tags.slice(),bytes:value.bytes.byteLength,hash:value.hash,metadata:value.metadata};}
  dependencyOrder(ids=[...this.assets.keys()]){const output=[],state=new Map,visit=id=>{const asset=this.assets.get(id);if(!asset)throw new Error(`Missing runtime dependency ${id}`);if(state.get(id)===1)throw new Error(`Runtime dependency cycle at ${id}`);if(state.get(id)===2)return;state.set(id,1);for(const dependency of asset.dependencies)visit(dependency);state.set(id,2);output.push(id);};for(const id of [...ids].map(String).sort())visit(id);this.stats.resolutions++;return output;}
  scan(){const errors=[];for(const asset of this.assets.values())for(const dependency of asset.dependencies)if(!this.assets.has(dependency))errors.push({asset:asset.id,dependency,type:"missing"});try{this.dependencyOrder();}catch(error){errors.push({type:"cycle",message:error.message});}this.stats.scans++;return{valid:errors.length===0,errors,assets:this.assets.size,bytes:[...this.assets.values()].reduce((sum,value)=>sum+value.bytes.byteLength,0)};}
  manifest(){return{format:"faoxom-runtime-assets-1",name:this.name,assets:[...this.assets.keys()].sort().map(id=>this.descriptor(id))};}
  report(){return{...this.scan(),name:this.name,types:[...new Set([...this.assets.values()].map(value=>value.type))].sort(),stats:{...this.stats}};}
}

class ShaderPermutationCooker {
  constructor(options={}){this.maximumPermutations=Math.max(1,options.maximumPermutations||1024);this.entries=new Map;this.stats={shaders:0,permutations:0};}
  cook(id,source,defines={}){id=String(id);const names=Object.keys(defines).sort(),permutations=[{}];for(const name of names){const values=Array.isArray(defines[name])?defines[name]:[defines[name]],next=[];for(const permutation of permutations)for(const value of values)next.push({...permutation,[name]:value});permutations.splice(0,permutations.length,...next);if(permutations.length>this.maximumPermutations)throw new RangeError("Shader permutation limit exceeded");}const records=permutations.map(definition=>{const header=Object.keys(definition).sort().map(name=>`#define ${name} ${definition[name]}`).join("\n"),code=header+(header?"\n":"")+String(source);return{defines:definition,hash:cookHash(code),code};}).sort((a,b)=>a.hash.localeCompare(b.hash));this.entries.set(id,records);this.stats.shaders++;this.stats.permutations+=records.length;return records;}
  manifest(){return{format:"faoxom-shader-cook-1",shaders:[...this.entries].sort().map(([id,records])=>({id,permutations:records.map(value=>({defines:value.defines,hash:value.hash,bytes:new TextEncoder().encode(value.code).byteLength}))}))};}
  report(){return{shaders:this.entries.size,maximumPermutations:this.maximumPermutations,stats:{...this.stats}};}
}

class CookedPackage {
  constructor(entries=[],options={}){this.name=options.name||"package";this.entries=new Map;for(const entry of entries)this.add(entry.id,entry.bytes,entry);this.hash=this.computeHash();}
  add(id,bytes,options={}){id=String(id);if(!id||this.entries.has(id))throw new Error(`Duplicate package entry ${id}`);bytes=cookBytes(bytes);this.entries.set(id,{id,bytes,hash:cookHash(bytes),type:options.type||"binary",dependencies:[...(options.dependencies||[])].map(String).sort()});this.hash=this.computeHash();return this;}
  computeHash(){return cookHash([...this.entries.keys()].sort().map(id=>{const value=this.entries.get(id);return[id,value.hash,value.type,value.dependencies];}));}
  read(id){const entry=this.entries.get(String(id));if(!entry)throw new Error(`Unknown package entry ${id}`);if(cookHash(entry.bytes)!==entry.hash)throw new Error(`Package integrity failure for ${id}`);return entry.bytes.slice();}
  readRange(id,offset,length){const bytes=this.read(id);offset=Math.max(0,offset|0);return bytes.slice(offset,Math.min(bytes.length,offset+Math.max(0,length|0)));}
  manifest(){return{format:"faoxom-cooked-package-1",name:this.name,hash:this.computeHash(),entries:[...this.entries.keys()].sort().map(id=>{const value=this.entries.get(id);return{id,type:value.type,dependencies:value.dependencies.slice(),bytes:value.bytes.byteLength,hash:value.hash};})};}
  report(){return{name:this.name,entries:this.entries.size,bytes:[...this.entries.values()].reduce((sum,value)=>sum+value.bytes.byteLength,0),hash:this.computeHash()};}
}

class SceneCooker {
  constructor(options={}){this.registry=options.registry||new RuntimeAssetRegistry;this.shaderCooker=options.shaderCooker||new ShaderPermutationCooker(options);this.processors=new Map;this.stats={cooks:0,assets:0,bytes:0};}
  processor(type,handler){if(typeof handler!=="function")throw new TypeError("Cook processor must be a function");this.processors.set(String(type),handler);return this;}
  async cook(ids=[...this.registry.assets.keys()],options={}){const scan=this.registry.scan();if(!scan.valid)throw new Error(`Asset registry is invalid: ${scan.errors.map(value=>value.message||value.dependency).join(", ")}`);const entries=[];for(const id of this.registry.dependencyOrder(ids)){const asset=this.registry.assets.get(id),processor=this.processors.get(asset.type),output=processor?await processor(asset,{registry:this.registry,shaderCooker:this.shaderCooker,options}):asset.bytes;const bytes=cookBytes(output);entries.push({id,bytes,type:asset.type,dependencies:asset.dependencies});this.stats.assets++;this.stats.bytes+=bytes.byteLength;}this.stats.cooks++;return new CookedPackage(entries,{name:options.name||this.registry.name});}
  report(){return{processors:[...this.processors.keys()].sort(),registry:this.registry.report(),shaders:this.shaderCooker.report(),stats:{...this.stats}};}
}

class PackageStreamer {
  constructor(source,options={}){if(!source||typeof source.read!=="function")throw new TypeError("Package streamer requires a readable package");this.source=source;this.maximumEntries=Math.max(1,options.maximumEntries||64);this.maximumBytes=Math.max(1,options.maximumBytes||64*1024*1024);this.cache=new Map;this.clock=0;this.bytes=0;this.stats={loads:0,hits:0,evictions:0,bytesRead:0,cancellations:0};}
  async load(id,options={}){id=String(id);if(options.signal?.aborted){this.stats.cancellations++;throw Object.assign(new Error("Package load aborted"),{name:"AbortError"});}const cached=this.cache.get(id);if(cached){cached.used=++this.clock;this.stats.hits++;return cached.bytes.slice();}const bytes=await this.source.read(id);if(options.signal?.aborted){this.stats.cancellations++;throw Object.assign(new Error("Package load aborted"),{name:"AbortError"});}if(bytes.byteLength<=this.maximumBytes){while(this.cache.size>=this.maximumEntries||this.bytes+bytes.byteLength>this.maximumBytes)this.evict();this.cache.set(id,{bytes:bytes.slice(),used:++this.clock});this.bytes+=bytes.byteLength;}this.stats.loads++;this.stats.bytesRead+=bytes.byteLength;return bytes;}
  evict(){let oldest=null;for(const [id,value] of this.cache)if(!oldest||value.used<oldest[1].used)oldest=[id,value];if(!oldest)return false;this.cache.delete(oldest[0]);this.bytes-=oldest[1].bytes.byteLength;this.stats.evictions++;return true;}
  invalidate(id){const value=this.cache.get(String(id));if(!value)return false;this.cache.delete(String(id));this.bytes-=value.bytes.byteLength;return true;}
  report(){return{cached:this.cache.size,bytes:this.bytes,maximumEntries:this.maximumEntries,maximumBytes:this.maximumBytes,stats:{...this.stats}};}
}

export { CookedPackage, PackageStreamer, RuntimeAssetRegistry, SceneCooker, ShaderPermutationCooker, cookHash, cookStable };
