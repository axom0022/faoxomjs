function certificationStable(value){if(value===null||typeof value!=="object")return JSON.stringify(value);if(ArrayBuffer.isView(value))return`[${Array.from(value).map(certificationStable)}]`;if(Array.isArray(value))return`[${value.map(certificationStable)}]`;return`{${Object.keys(value).sort().map(key=>JSON.stringify(key)+":"+certificationStable(value[key])).join(",")}}`;}
function certificationHash(value){const text=certificationStable(value);let hash=2166136261;for(let index=0;index<text.length;index++){hash^=text.charCodeAt(index);hash=Math.imul(hash,16777619);}return(hash>>>0).toString(16).padStart(8,"0");}

class ParityCertificationMatrix {
  constructor(options={}){this.program=options.program||"V12";this.gates=new Map;this.stats={updates:0,certifications:0,rejections:0};}
  define(id,options={}){id=String(id);if(!id||this.gates.has(id))throw new Error(`Duplicate or invalid certification gate ${id}`);this.gates.set(id,{id,area:String(options.area||"general"),requirement:String(options.requirement||id),status:"pending",evidence:[],diagnostics:[],exclusion:null});return this;}
  pass(id,evidence){const gate=this.require(id);gate.status="pass";gate.evidence=Array.isArray(evidence)?evidence.slice():[evidence];gate.diagnostics=[];gate.exclusion=null;this.stats.updates++;return this;}
  fail(id,diagnostics){const gate=this.require(id);gate.status="fail";gate.diagnostics=Array.isArray(diagnostics)?diagnostics.slice():[diagnostics];gate.exclusion=null;this.stats.updates++;return this;}
  exclude(id,reason){const gate=this.require(id);reason=String(reason||"");if(!reason)throw new Error("Certification exclusions require a reason");gate.status="excluded";gate.exclusion=reason;gate.diagnostics=[];this.stats.updates++;return this;}
  require(id){const gate=this.gates.get(String(id));if(!gate)throw new Error(`Unknown certification gate ${id}`);return gate;}
  certify(){const blockers=[...this.gates.values()].filter(gate=>gate.status==="pending"||gate.status==="fail");if(blockers.length){this.stats.rejections++;const error=new Error(`Parity certification blocked by ${blockers.map(gate=>gate.id).join(", ")}`);error.blockers=blockers.map(gate=>gate.id);throw error;}this.stats.certifications++;return{program:this.program,hash:certificationHash(this.toJSON()),gates:this.gates.size,excluded:[...this.gates.values()].filter(gate=>gate.status==="excluded").map(gate=>gate.id)};}
  toJSON(){return{format:"faoxom-parity-matrix-1",program:this.program,gates:[...this.gates.values()].sort((a,b)=>a.id.localeCompare(b.id)).map(gate=>({...gate,evidence:gate.evidence.slice(),diagnostics:gate.diagnostics.slice()}))};}
  static fromJSON(data){if(!data||data.format!=="faoxom-parity-matrix-1")throw new Error("Unsupported parity matrix");const result=new ParityCertificationMatrix({program:data.program});for(const gate of data.gates){result.define(gate.id,gate);Object.assign(result.gates.get(gate.id),gate);}return result;}
  report(){const counts={pending:0,pass:0,fail:0,excluded:0};for(const gate of this.gates.values())counts[gate.status]++;return{program:this.program,gates:this.gates.size,counts,certifiable:counts.pending===0&&counts.fail===0,hash:certificationHash(this.toJSON()),stats:{...this.stats}};}
}

class DeterministicReplayHarness {
  constructor(options={}){this.repetitions=Math.max(2,options.repetitions||3);this.scenarios=new Map;this.stats={runs:0,scenarios:0,mismatches:0};}
  add(id,scenario){if(!id||this.scenarios.has(String(id))||typeof scenario!=="function")throw new Error(`Invalid or duplicate replay scenario ${id}`);this.scenarios.set(String(id),scenario);return this;}
  async run(context={}){const reports=[];for(const [id,scenario] of [...this.scenarios].sort()){const hashes=[],outputs=[];for(let repetition=0;repetition<this.repetitions;repetition++){const output=await scenario({repetition,context});outputs.push(output);hashes.push(certificationHash(output));this.stats.runs++;}const deterministic=hashes.every(hash=>hash===hashes[0]);if(!deterministic)this.stats.mismatches++;reports.push({id,deterministic,hash:hashes[0],hashes});}this.stats.scenarios+=reports.length;return{format:"faoxom-deterministic-replay-1",repetitions:this.repetitions,scenarios:reports,deterministic:reports.every(value=>value.deterministic)};}
  report(){return{repetitions:this.repetitions,scenarios:this.scenarios.size,stats:{...this.stats}};}
}

class SerializationMigrationRegistry {
  constructor(){this.formats=new Map;this.stats={migrations:0,steps:0,rejections:0};}
  register(format,from,to,migrate){format=String(format);from=Number(from);to=Number(to);if(!format||!Number.isInteger(from)||to!==from+1||typeof migrate!=="function")throw new Error("Migration steps must advance one integer version");const steps=this.formats.get(format)||new Map;if(steps.has(from))throw new Error(`Duplicate migration ${format} ${from}`);steps.set(from,{to,migrate});this.formats.set(format,steps);return this;}
  migrate(format,value,targetVersion){let result=JSON.parse(JSON.stringify(value)),version=Number(result.version||0),guard=0;targetVersion=Number(targetVersion);while(version<targetVersion){const step=this.formats.get(String(format))?.get(version);if(!step){this.stats.rejections++;throw new Error(`Missing migration ${format} ${version}`);}result=step.migrate(result);version=step.to;result.version=version;this.stats.steps++;if(++guard>1024)throw new Error("Migration step limit exceeded");}if(version!==targetVersion){this.stats.rejections++;throw new Error("Migration cannot downgrade data");}this.stats.migrations++;return result;}
  report(){return{formats:[...this.formats].sort().map(([format,steps])=>({format,versions:[...steps.keys()].sort((a,b)=>a-b)})),stats:{...this.stats}};}
}

export { DeterministicReplayHarness, ParityCertificationMatrix, SerializationMigrationRegistry, certificationHash, certificationStable };
