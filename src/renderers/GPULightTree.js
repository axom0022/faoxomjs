function vector(value,fallback=[0,0,0]) {
  if(value&&value.x!==undefined)return[Number(value.x)||0,Number(value.y)||0,Number(value.z)||0];
  if(value&&value.length>=3)return[Number(value[0])||0,Number(value[1])||0,Number(value[2])||0];
  return fallback.slice();
}
function luminance(value){return Math.max(0,value[0]*.2126+value[1]*.7152+value[2]*.0722);}
function subtract(a,b){return[a[0]-b[0],a[1]-b[1],a[2]-b[2]];}
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function length(value){return Math.hypot(value[0],value[1],value[2]);}
function normalize(value){const scale=1/(length(value)||1);return[value[0]*scale,value[1]*scale,value[2]*scale];}

class LightAliasTable {
  constructor(weights=[]) { this.build(weights); }
  build(weights) {
    this.count=weights.length;
    this.total=weights.reduce((sum,value)=>sum+Math.max(0,Number(value)||0),0);
    this.probability=new Float32Array(this.count);
    this.alias=new Uint32Array(this.count);
    this.pdf=new Float64Array(this.count);
    if(!this.count)return this;
    if(!this.total){for(let index=0;index<this.count;index++){this.probability[index]=1;this.alias[index]=index;this.pdf[index]=1/this.count;}return this;}
    const scaled=weights.map((value,index)=>{this.pdf[index]=Math.max(0,Number(value)||0)/this.total;return this.pdf[index]*this.count;}),small=[],large=[];
    scaled.forEach((value,index)=>(value<1?small:large).push(index));
    while(small.length&&large.length){const low=small.pop(),high=large.pop();this.probability[low]=scaled[low];this.alias[low]=high;scaled[high]=scaled[high]+scaled[low]-1;(scaled[high]<1?small:large).push(high);}
    for(const index of large.concat(small)){this.probability[index]=1;this.alias[index]=index;}
    return this;
  }
  sample(randomColumn,randomThreshold) {
    if(!this.count)return null;
    const column=Math.min(this.count-1,Math.floor(Math.max(0,Math.min(.999999999,randomColumn))*this.count));
    const index=randomThreshold<this.probability[column]?column:this.alias[column];
    return{index,pdf:this.pdf[index]};
  }
  pack(){return{probability:this.probability.slice(),alias:this.alias.slice(),pdf:new Float32Array(this.pdf)};}
}

class EmissiveTriangleSampler {
  constructor(triangles=[],materials=[]) { this.set(triangles,materials); }
  set(triangles,materials=[]) {
    this.triangles=[];
    const weights=[];
    for(let sourceIndex=0;sourceIndex<triangles.length;sourceIndex++) {
      const source=triangles[sourceIndex],a=vector(source.a),b=vector(source.b),c=vector(source.c),area=length(cross(subtract(b,a),subtract(c,a)))*.5;
      const material=source.emission?source:materials[source.material||0]||{},emission=vector(material.emission),strength=material.emissionStrength===undefined?1:Math.max(0,Number(material.emissionStrength)||0),power=area*luminance(emission)*strength;
      if(!(area>0&&power>0))continue;
      this.triangles.push({sourceIndex,a,b,c,area,emission:emission.map(value=>value*strength),power});weights.push(power);
    }
    this.alias=new LightAliasTable(weights);
    return this;
  }
  sample(randomLight,randomA,randomB) {
    const selected=this.alias.sample(randomLight,randomA);if(!selected)return null;
    const triangle=this.triangles[selected.index],root=Math.sqrt(Math.max(0,Math.min(1,randomB))),split=(randomA*0.7548776662466927+randomLight*.5698402909980532)%1,barycentric=[1-root,root*(1-split),root*split],position=[0,1,2].map(axis=>triangle.a[axis]*barycentric[0]+triangle.b[axis]*barycentric[1]+triangle.c[axis]*barycentric[2]);
    return{triangle:triangle.sourceIndex,position,barycentric,normal:normalize(cross(subtract(triangle.b,triangle.a),subtract(triangle.c,triangle.a))),emission:triangle.emission.slice(),areaPdf:selected.pdf/triangle.area,selectionPdf:selected.pdf};
  }
  pack() {
    const records=new Float32Array(this.triangles.length*20),indices=new Uint32Array(this.triangles.length);
    this.triangles.forEach((triangle,index)=>{records.set([...triangle.a,0,...triangle.b,0,...triangle.c,triangle.area,...triangle.emission,triangle.power],index*20);indices[index]=triangle.sourceIndex;});
    return{records,indices,...this.alias.pack()};
  }
}

function lightRecord(light,index) {
  const position=vector(light.position||light.center),radius=Math.max(0,Number(light.radius)||0),color=vector(light.color||light.emission,[1,1,1]),intensity=Math.max(0,light.intensity===undefined?1:Number(light.intensity)||0),power=Math.max(1e-12,light.power===undefined?luminance(color)*intensity:light.power),minimum=position.map(value=>value-radius),maximum=position.map(value=>value+radius);
  return{source:light,index,position,minimum,maximum,power,color:color.map(value=>value*intensity)};
}
function bounds(records){const minimum=[Infinity,Infinity,Infinity],maximum=[-Infinity,-Infinity,-Infinity];let power=0;for(const record of records){for(let axis=0;axis<3;axis++){minimum[axis]=Math.min(minimum[axis],record.minimum[axis]);maximum[axis]=Math.max(maximum[axis],record.maximum[axis]);}power+=record.power;}return{minimum,maximum,power};}
function distanceSquaredToBox(point,minimum,maximum){let result=0;for(let axis=0;axis<3;axis++){const delta=point[axis]<minimum[axis]?minimum[axis]-point[axis]:point[axis]>maximum[axis]?point[axis]-maximum[axis]:0;result+=delta*delta;}return result;}

class GPULightTree {
  constructor(lights=[],options={}) { this.leafSize=Math.max(1,options.leafSize||1);this.minimumDistance=Math.max(1e-6,options.minimumDistance||.01);this.nodes=[];this.order=[];this.records=[];this.stats={builds:0,refits:0,samples:0,zeroBounds:0};this.build(lights); }
  build(lights=[]) {
    this.records=lights.map(lightRecord);this.nodes=[];this.order=[];
    const recurse=records=>{const nodeIndex=this.nodes.length,aggregate=bounds(records),node={...aggregate,left:-1,right:-1,first:-1,count:0};this.nodes.push(node);
      if(records.length<=this.leafSize){node.first=this.order.length;node.count=records.length;for(const record of records)this.order.push(record.index);return nodeIndex;}
      const extent=aggregate.maximum.map((value,axis)=>value-aggregate.minimum[axis]),axis=extent[0]>=extent[1]&&extent[0]>=extent[2]?0:extent[1]>=extent[2]?1:2;records.sort((a,b)=>a.position[axis]-b.position[axis]||a.index-b.index);const middle=Math.floor(records.length/2);node.left=recurse(records.slice(0,middle));node.right=recurse(records.slice(middle));return nodeIndex;};
    if(this.records.length)recurse(this.records.slice());this.stats.builds++;return this;
  }
  bound(node,point) { return node.power/Math.max(this.minimumDistance*this.minimumDistance,distanceSquaredToBox(point,node.minimum,node.maximum)); }
  sample(point,randomValues) {
    if(!this.nodes.length)return null;point=vector(point);let nodeIndex=0,pdf=1,cursor=0;
    const random=()=>{const value=typeof randomValues==="function"?randomValues():randomValues&&randomValues.length?randomValues[cursor++%randomValues.length]:.5;return Math.max(0,Math.min(.999999999,Number(value)||0));};
    while(true){const node=this.nodes[nodeIndex];if(node.count){let local=0;if(node.count>1){const weights=[],records=[];let total=0;for(let offset=0;offset<node.count;offset++){const record=this.records[this.order[node.first+offset]],weight=record.power/Math.max(this.minimumDistance*this.minimumDistance,distanceSquaredToBox(point,record.minimum,record.maximum));weights.push(weight);records.push(record);total+=weight;}let threshold=random()*total;for(local=0;local<weights.length-1;local++){if(threshold<weights[local])break;threshold-=weights[local];}pdf*=total?weights[local]/total:1/node.count;}const lightIndex=this.order[node.first+local],record=this.records[lightIndex];this.stats.samples++;return{index:lightIndex,light:record.source,pdf,bound:this.bound(node,point)};}
      const left=this.nodes[node.left],right=this.nodes[node.right],leftBound=this.bound(left,point),rightBound=this.bound(right,point),total=leftBound+rightBound;if(!total){this.stats.zeroBounds++;nodeIndex=random()<.5?node.left:node.right;pdf*=.5;}else{const leftProbability=leftBound/total;if(random()<leftProbability){nodeIndex=node.left;pdf*=leftProbability;}else{nodeIndex=node.right;pdf*=1-leftProbability;}}}
  }
  refit(lights) {
    if(lights.length!==this.records.length)throw new RangeError("Light-tree refit requires unchanged light count");this.records=lights.map(lightRecord);
    for(let nodeIndex=this.nodes.length-1;nodeIndex>=0;nodeIndex--){const node=this.nodes[nodeIndex],records=node.count?Array.from({length:node.count},(_,offset)=>this.records[this.order[node.first+offset]]):[this.nodes[node.left],this.nodes[node.right]],aggregate=bounds(records);node.minimum=aggregate.minimum;node.maximum=aggregate.maximum;node.power=aggregate.power;}this.stats.refits++;return this;
  }
  pack() {
    const nodes=new ArrayBuffer(this.nodes.length*48),floats=new Float32Array(nodes),uints=new Uint32Array(nodes);
    this.nodes.forEach((node,index)=>{const offset=index*12;floats.set([...node.minimum,node.power,...node.maximum,0],offset);uints[offset+8]=node.left<0?0xffffffff:node.left;uints[offset+9]=node.right<0?0xffffffff:node.right;uints[offset+10]=node.first<0?0:node.first;uints[offset+11]=node.count;});
    return{nodes,order:new Uint32Array(this.order)};
  }
  report(){return{lights:this.records.length,nodes:this.nodes.length,leaves:this.nodes.filter(node=>node.count).length,leafSize:this.leafSize,stats:{...this.stats}};}
}

export { LightAliasTable, EmissiveTriangleSampler, GPULightTree };
