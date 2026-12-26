import { TopologyMesh } from "./TopologyMesh.js";

class ModelingAbortError extends Error { constructor(message="Modeling operation aborted"){super(message);this.name="AbortError";} }
class AsyncModifierEvaluator {
    constructor(options={}){this.yieldEvery=Math.max(1,options.yieldEvery||1);this.stats={runs:0,completed:0,aborted:0,modifiers:0};}
    async evaluate(stack,input,options={}){const signal=options.signal,progress=options.onProgress||(()=>{});this.stats.runs++;let value=input;try{for(let index=0;index<stack.modifiers.length;index++){if(signal?.aborted)throw new ModelingAbortError();const modifier=stack.modifiers[index];if(!modifier.enabled)continue;value=modifier.evaluate(value,options);this.stats.modifiers++;progress({index:index+1,total:stack.modifiers.length,modifier:modifier.type,ratio:(index+1)/stack.modifiers.length});if((index+1)%this.yieldEvery===0)await new Promise(resolve=>setTimeout(resolve,0));}if(signal?.aborted)throw new ModelingAbortError();this.stats.completed++;const output=options.output||stack.output;return output==="topology"?(value instanceof TopologyMesh?value:TopologyMesh.fromGeometry(value)):(value instanceof TopologyMesh?value.toGeometry(options.geometryOptions):value);}catch(error){if(error?.name==="AbortError"){this.stats.aborted++;throw error;}throw error;}}
}

export { AsyncModifierEvaluator, ModelingAbortError };
