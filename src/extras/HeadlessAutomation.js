function automationClone(value){if(value===undefined||value===null||typeof value!=="object")return value;if(ArrayBuffer.isView(value))return new value.constructor(value);if(typeof structuredClone==="function")return structuredClone(value);return JSON.parse(JSON.stringify(value));}
function validateProperty(name,value,descriptor={}){if(descriptor.type&&descriptor.type!==typeof value)throw new TypeError(`${name} must be ${descriptor.type}`);if(descriptor.minimum!==undefined&&value<descriptor.minimum)throw new RangeError(`${name} below minimum`);if(descriptor.maximum!==undefined&&value>descriptor.maximum)throw new RangeError(`${name} above maximum`);if(descriptor.enum&&!descriptor.enum.includes(value))throw new RangeError(`${name} is outside its enum`);return automationClone(value);}

class HeadlessDataAPI {
  constructor(){this.types=new Map;this.collections=new Map;this.sequence=0;this.stats={creates:0,updates:0,removes:0,restores:0};}
  registerType(name,schema={}){name=String(name);if(!name||this.types.has(name))throw new Error(`Duplicate or invalid data type ${name}`);this.types.set(name,{properties:automationClone(schema.properties||{})});this.collections.set(name,new Map);return this;}
  create(type,name,properties={}){type=String(type);name=String(name);const schema=this.types.get(type),collection=this.collections.get(type);if(!schema)throw new Error(`Unknown data type ${type}`);if(!name||collection.has(name))throw new Error(`Duplicate or invalid ${type} ${name}`);const values={};for(const [key,descriptor] of Object.entries(schema.properties)){if(properties[key]===undefined){if(descriptor.required&&descriptor.default===undefined)throw new Error(`Missing required property ${key}`);if(descriptor.default!==undefined)values[key]=automationClone(descriptor.default);}else values[key]=validateProperty(key,properties[key],descriptor);}for(const key of Object.keys(properties))if(!schema.properties[key])throw new Error(`Unknown ${type} property ${key}`);const block={id:++this.sequence,type,name,properties:values,version:1};collection.set(name,block);this.stats.creates++;return block;}
  get(type,name){return this.collections.get(String(type))?.get(String(name))||null;}
  set(type,name,property,value){const block=this.get(type,name),descriptor=this.types.get(String(type))?.properties[property];if(!block)throw new Error(`Unknown ${type} ${name}`);if(!descriptor)throw new Error(`Unknown ${type} property ${property}`);block.properties[property]=validateProperty(property,value,descriptor);block.version++;this.stats.updates++;return block;}
  remove(type,name){const removed=this.collections.get(String(type))?.delete(String(name))||false;if(removed)this.stats.removes++;return removed;}
  list(type){const collection=this.collections.get(String(type));if(!collection)throw new Error(`Unknown data type ${type}`);return[...collection.values()].sort((a,b)=>a.name.localeCompare(b.name));}
  snapshot(){return automationClone({format:"faoxom-headless-data-1",sequence:this.sequence,types:[...this.types].sort(),collections:[...this.collections].sort().map(([type,collection])=>[type,[...collection].sort()])});}
  restore(state){if(!state||state.format!=="faoxom-headless-data-1")throw new Error("Unsupported headless data snapshot");this.sequence=state.sequence;this.types=new Map(automationClone(state.types));this.collections=new Map(automationClone(state.collections).map(([type,values])=>[type,new Map(values)]));this.stats.restores++;return this;}
  report(){return{types:[...this.types.keys()].sort(),collections:Object.fromEntries([...this.collections].sort().map(([name,value])=>[name,value.size])),stats:{...this.stats}};}
}

class AutomationContext {
  constructor(values={}){this.values={mode:"OBJECT",active:null,selected:[],...automationClone(values)};this.stack=[];}
  get(name){return this.values[name];} set(name,value){this.values[name]=value;return this;}
  override(values,callback){this.stack.push(this.values);this.values={...this.values,...automationClone(values)};try{return callback(this);}finally{this.values=this.stack.pop();}}
  snapshot(){return automationClone(this.values);} restore(values){this.values=automationClone(values);return this;}
}

class AutomationEventBus {
  constructor(){this.listeners=new Map;this.sequence=0;}
  on(type,listener){if(typeof listener!=="function")throw new TypeError("Event listener must be a function");const list=this.listeners.get(type)||[];list.push(listener);this.listeners.set(type,list);return()=>{const index=list.indexOf(listener);if(index>=0)list.splice(index,1);};}
  emit(type,payload){const event={sequence:++this.sequence,type,payload:automationClone(payload)};for(const listener of (this.listeners.get(type)||[]).slice())listener(event);for(const listener of (this.listeners.get("*")||[]).slice())listener(event);return event;}
}

class AutomationOperatorRegistry {
  constructor(data,options={}){this.data=data;this.context=options.context||new AutomationContext;this.events=options.events||new AutomationEventBus;this.operators=new Map;this.history=[];this.maximumUndo=Math.max(1,options.maximumUndo||128);this.stats={calls:0,completed:0,cancelled:0,failed:0,undos:0};}
  register(id,specification){id=String(id);if(!id||this.operators.has(id)||!specification||typeof specification.execute!=="function")throw new Error(`Invalid or duplicate operator ${id}`);this.operators.set(id,{id,label:specification.label||id,poll:specification.poll||null,execute:specification.execute});return this;}
  async call(id,properties={},options={}){const operator=this.operators.get(String(id));if(!operator)throw new Error(`Unknown operator ${id}`);if(operator.poll&&!operator.poll(this.context,properties,this.data)){this.stats.cancelled++;return{status:"CANCELLED",id:operator.id};}const checkpoint=this.data.snapshot(),contextState=this.context.snapshot();this.stats.calls++;this.events.emit("operator:start",{id:operator.id,properties});try{const output=await operator.execute(this.context,automationClone(properties),this.data);const status=output&&output.status||"FINISHED";if(status==="CANCELLED"){this.data.restore(checkpoint);this.context.restore(contextState);this.stats.cancelled++;return{status,id:operator.id,output};}if(options.undo!==false){this.history.push({id:operator.id,data:checkpoint,context:contextState});if(this.history.length>this.maximumUndo)this.history.shift();}this.stats.completed++;this.events.emit("operator:complete",{id:operator.id,status});return{status,id:operator.id,output};}catch(error){this.data.restore(checkpoint);this.context.restore(contextState);this.stats.failed++;this.events.emit("operator:error",{id:operator.id,message:error.message});throw error;}}
  undo(){const entry=this.history.pop();if(!entry)return false;this.data.restore(entry.data);this.context.restore(entry.context);this.stats.undos++;this.events.emit("operator:undo",{id:entry.id});return true;}
  reflect(){return[...this.operators.values()].sort((a,b)=>a.id.localeCompare(b.id)).map(value=>({id:value.id,label:value.label,hasPoll:!!value.poll}));}
  report(){return{operators:this.operators.size,history:this.history.length,maximumUndo:this.maximumUndo,stats:{...this.stats}};}
}

class AutomationDependencyGraph {
  constructor(){this.nodes=new Map;this.revision=0;this.stats={evaluations:0,nodesEvaluated:0,cacheHits:0,invalidations:0};}
  add(id,dependencies,evaluate){id=String(id);if(!id||this.nodes.has(id)||typeof evaluate!=="function")throw new Error(`Invalid or duplicate dependency node ${id}`);this.nodes.set(id,{id,dependencies:(dependencies||[]).map(String),evaluate,dirty:true,value:undefined,revision:0});this.order();return this;}
  order(){const output=[],state=new Map,visit=id=>{const node=this.nodes.get(id);if(!node)throw new Error(`Unknown dependency node ${id}`);if(state.get(id)===1)throw new Error(`Dependency graph cycle at ${id}`);if(state.get(id)===2)return;state.set(id,1);for(const dependency of node.dependencies.slice().sort())visit(dependency);state.set(id,2);output.push(id);};for(const id of [...this.nodes.keys()].sort())visit(id);return output;}
  invalidate(id){id=String(id);if(!this.nodes.has(id))throw new Error(`Unknown dependency node ${id}`);const queue=[id],visited=new Set;while(queue.length){const current=queue.shift();if(visited.has(current))continue;visited.add(current);this.nodes.get(current).dirty=true;for(const node of this.nodes.values())if(node.dependencies.includes(current))queue.push(node.id);}this.revision++;this.stats.invalidations+=visited.size;return visited.size;}
  async evaluate(id,context={}){const required=new Set,collect=current=>{if(required.has(current))return;const node=this.nodes.get(current);if(!node)throw new Error(`Unknown dependency node ${current}`);for(const dependency of node.dependencies)collect(dependency);required.add(current);};collect(String(id));for(const current of this.order())if(required.has(current)){const node=this.nodes.get(current);if(!node.dirty){this.stats.cacheHits++;continue;}const inputs=Object.fromEntries(node.dependencies.map(dependency=>[dependency,this.nodes.get(dependency).value]));node.value=await node.evaluate(inputs,context,node);node.dirty=false;node.revision=++this.revision;this.stats.nodesEvaluated++;}this.stats.evaluations++;return this.nodes.get(String(id)).value;}
  report(){return{nodes:this.nodes.size,revision:this.revision,order:this.order(),dirty:[...this.nodes.values()].filter(value=>value.dirty).map(value=>value.id).sort(),stats:{...this.stats}};}
}

class HeadlessAutomationRuntime {
  constructor(options={}){this.data=options.data||new HeadlessDataAPI;this.context=options.context||new AutomationContext;this.events=options.events||new AutomationEventBus;this.operators=new AutomationOperatorRegistry(this.data,{context:this.context,events:this.events,maximumUndo:options.maximumUndo});this.dependencies=new AutomationDependencyGraph;}
  report(){return{data:this.data.report(),operators:this.operators.report(),dependencies:this.dependencies.report(),context:this.context.snapshot()};}
}

export { AutomationContext, AutomationDependencyGraph, AutomationEventBus, AutomationOperatorRegistry, HeadlessAutomationRuntime, HeadlessDataAPI };
