const MOBILE_MEMORY_PROFILES = Object.freeze({
    constrained: Object.freeze({ cpuBytes: 48 << 20, gpuBytes: 96 << 20, transientBytes: 8 << 20, maxInstancesPerBatch: 256 }),
    balanced: Object.freeze({ cpuBytes: 96 << 20, gpuBytes: 192 << 20, transientBytes: 16 << 20, maxInstancesPerBatch: 512 }),
    performance: Object.freeze({ cpuBytes: 192 << 20, gpuBytes: 384 << 20, transientBytes: 32 << 20, maxInstancesPerBatch: 1024 })
});

class TypedArrayPool {
    constructor(options) { options=options||{}; this.maxBytes=options.maxBytes||8<<20; this.retainedBytes=0; this.buckets=new Map; this.hits=0; this.misses=0; }
    bucket(bytes){var n=256;while(n<bytes)n<<=1;return n;}
    acquire(Type,length){var bytes=length*Type.BYTES_PER_ELEMENT,size=this.bucket(bytes),key=Type.name+":"+size,list=this.buckets.get(key),buffer=list&&list.pop();if(buffer){this.retainedBytes-=buffer.byteLength;this.hits++;}else{buffer=new ArrayBuffer(size);this.misses++;}return new Type(buffer,0,length);}
    release(array){if(!array||!array.buffer||array.byteOffset!==0)return false;var buffer=array.buffer;if(buffer.byteLength+this.retainedBytes>this.maxBytes)return false;var key=array.constructor.name+":"+buffer.byteLength,list=this.buckets.get(key);if(!list)this.buckets.set(key,list=[]);list.push(buffer);this.retainedBytes+=buffer.byteLength;return true;}
    trim(targetBytes){targetBytes=Math.max(0,targetBytes||0);for(const list of this.buckets.values())while(list.length&&this.retainedBytes>targetBytes)this.retainedBytes-=list.pop().byteLength;return this.retainedBytes;}
    report(){return{retainedBytes:this.retainedBytes,maxBytes:this.maxBytes,hits:this.hits,misses:this.misses,buckets:this.buckets.size};}
}

class MobileFrameArena {
    constructor(bytes){this.buffer=new ArrayBuffer(Math.max(1024,bytes||1<<20));this.offset=0;this.highWater=0;this.overflows=0;}
    reset(){this.offset=0;return this;}
    alloc(Type,length){var alignment=Math.max(4,Type.BYTES_PER_ELEMENT),offset=(this.offset+alignment-1)&~(alignment-1),end=offset+length*Type.BYTES_PER_ELEMENT;if(end>this.buffer.byteLength){this.overflows++;return null;}this.offset=end;if(end>this.highWater)this.highWater=end;return new Type(this.buffer,offset,length);}
    report(){return{capacity:this.buffer.byteLength,used:this.offset,highWater:this.highWater,overflows:this.overflows};}
}

class MobileMemoryBudget {
    constructor(options){options=options||{};var profile=MOBILE_MEMORY_PROFILES[options.profile]||MOBILE_MEMORY_PROFILES.constrained;this.profile=options.profile||"constrained";this.limits=Object.assign({},profile,options.limits);this.usage={cpuBytes:0,gpuBytes:0,transientBytes:0};this.resources=new Map;this.sequence=0;this.evictions=0;}
    reserve(kind,bytes,options){options=options||{};if(!(kind in this.usage))throw new Error("Unknown memory budget kind "+kind);bytes=Math.max(0,bytes|0);var id=options.id||"memory-"+(++this.sequence);this.ensure(kind,bytes,options.evict);if(this.usage[kind]+bytes>this.limits[kind])return null;this.resources.set(id,{id,kind,bytes,priority:Number(options.priority||0),lastUsed:++this.sequence,dispose:options.dispose});this.usage[kind]+=bytes;return id;}
    touch(id){var record=this.resources.get(id);if(record)record.lastUsed=++this.sequence;return !!record;}
    release(id){var record=this.resources.get(id);if(!record)return false;this.resources.delete(id);this.usage[record.kind]-=record.bytes;if(record.dispose)record.dispose();return true;}
    ensure(kind,incoming,evict){if(this.usage[kind]+incoming<=this.limits[kind])return true;var candidates=[];for(const record of this.resources.values())if(record.kind===kind)candidates.push(record);candidates.sort((a,b)=>a.priority-b.priority||a.lastUsed-b.lastUsed);for(const record of candidates){if(evict&&evict(record)===false)continue;this.release(record.id);this.evictions++;if(this.usage[kind]+incoming<=this.limits[kind])return true;}return false;}
    setLimit(kind,bytes){this.limits[kind]=Math.max(0,bytes|0);this.ensure(kind,0);return this;}
    report(){return{profile:this.profile,limits:Object.assign({},this.limits),usage:Object.assign({},this.usage),resources:this.resources.size,evictions:this.evictions};}
}

export { MobileFrameArena, MobileMemoryBudget, MOBILE_MEMORY_PROFILES, TypedArrayPool };
