import { CSG } from "../geometries/CSG.js";
import { Geometry } from "../geometries/Geometry.js";
import { TopologyMesh } from "./TopologyMesh.js";
import { BevelModifier } from "./Modifiers.js";
import { TriangleBVH } from "./SpatialGeometry.js";

const add = (a, b) => a.map((x, i) => x + b[i]);
const sub = (a, b) => a.map((x, i) => x - b[i]);
const mul = (a, s) => a.map(x => x * s);
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const cross = (a, b) => [ a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0] ];
const length = a => Math.hypot(...a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mixPoint = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);

function pointTriangleDistance(p, a, b, c) {
    const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return length(ap);
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return length(bp);
    const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return length(sub(p, mixPoint(a, b, d1 / (d1 - d3))));
    const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return length(cp);
    const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return length(sub(p, mixPoint(a, c, d2 / (d2 - d6))));
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return length(sub(p, mixPoint(b, c, (d4 - d3) / ((d4 - d3) + (d5 - d6)))));
    return Math.abs(dot(ap, cross(ab, ac))) / Math.max(1e-12, length(cross(ab, ac)));
}
function rayTriangle(origin, a, b, c) { const direction = [ 1, .0000137, .0000079 ], e1 = sub(b, a), e2 = sub(c, a), h = cross(direction, e2), determinant = dot(e1, h); if (Math.abs(determinant) < 1e-9) return false; const inv = 1 / determinant, s = sub(origin, a), u = inv * dot(s, h); if (u < 0 || u > 1) return false; const q = cross(s, e1), v = inv * dot(direction, q); if (v < 0 || u + v > 1) return false; return inv * dot(e2, q) > 1e-8; }

class SignedDistanceField {
    constructor(sample, bounds = [ [ -1, -1, -1 ], [ 1, 1, 1 ] ], metadata = {}) { this.sample = sample; this.bounds = bounds; this.metadata = metadata; }
    distance(point) { return this.sample(point[0], point[1], point[2]); }
    union(other) { return new SignedDistanceField((x, y, z) => Math.min(this.sample(x, y, z), other.sample(x, y, z)), unionBounds(this.bounds, other.bounds), { operation: "union", sources: sourcesOf(this, other) }); }
    intersect(other) { return new SignedDistanceField((x, y, z) => Math.max(this.sample(x, y, z), other.sample(x, y, z)), intersectionBounds(this.bounds, other.bounds), { operation: "intersect", sources: sourcesOf(this, other) }); }
    subtract(other) { return new SignedDistanceField((x, y, z) => Math.max(this.sample(x, y, z), -other.sample(x, y, z)), this.bounds, { operation: "subtract", sources: sourcesOf(this, other) }); }
    smoothUnion(other, radius = .1) { return new SignedDistanceField((x, y, z) => { const a = this.sample(x, y, z), b = other.sample(x, y, z), h = clamp(.5 + .5 * (b - a) / radius, 0, 1); return b * (1 - h) + a * h - radius * h * (1 - h); }, unionBounds(this.bounds, other.bounds), { operation: "smoothUnion", radius, sources: sourcesOf(this, other) }); }
    smoothSubtract(other, radius = .1) { return new SignedDistanceField((x, y, z) => { const a = this.sample(x, y, z), b = -other.sample(x, y, z), h = clamp(.5 - .5 * (b + a) / radius, 0, 1); return a * (1 - h) + b * h + radius * h * (1 - h); }, this.bounds, { operation: "smoothSubtract", radius, sources: sourcesOf(this, other) }); }
    offset(distance) { return new SignedDistanceField((x, y, z) => this.sample(x, y, z) - distance, this.bounds, { operation: "offset", distance }); }
    static sphere(center = [ 0, 0, 0 ], radius = 1) { return new SignedDistanceField((x, y, z) => Math.hypot(x - center[0], y - center[1], z - center[2]) - radius, [ center.map(x => x - radius), center.map(x => x + radius) ], { primitive: "sphere" }); }
    static box(center = [ 0, 0, 0 ], size = [ 1, 1, 1 ], rounding = 0) { const half = size.map(x => x * .5); return new SignedDistanceField((x, y, z) => { const q = [ Math.abs(x - center[0]) - half[0] + rounding, Math.abs(y - center[1]) - half[1] + rounding, Math.abs(z - center[2]) - half[2] + rounding ]; return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(q[0], q[1], q[2]), 0) - rounding; }, [ center.map((x, i) => x - half[i] - rounding), center.map((x, i) => x + half[i] + rounding) ], { primitive: "box" }); }
    static capsule(a, b, radius) { const ba = sub(b, a), denominator = dot(ba, ba); return new SignedDistanceField((x, y, z) => { const pa = sub([ x, y, z ], a), h = clamp(dot(pa, ba) / Math.max(1e-12, denominator), 0, 1); return length(sub(pa, mul(ba, h))) - radius; }, [ a.map((x, i) => Math.min(x, b[i]) - radius), a.map((x, i) => Math.max(x, b[i]) + radius) ], { primitive: "capsule" }); }
    static fromGeometry(input, options = {}) {
        const geometry = input.geometry || input, bvh = new TriangleBVH(geometry, options), min = bvh.root.min.slice(), max = bvh.root.max.slice();
        return new SignedDistanceField((x, y, z) => { const point = [ x, y, z ], nearest = bvh.nearest(point), intersections = bvh.intersections(point); return (intersections % 2 ? -1 : 1) * (nearest?.distance ?? Infinity); }, [ min, max ], { primitive: "mesh", triangles: bvh.triangles.length, bvh, sources: [ bvh ] });
    }
}
function sourcesOf(...fields) { return fields.flatMap(field => field.metadata.sources || (field.metadata.bvh ? [ field.metadata.bvh ] : [])); }
function unionBounds(a, b) { return [ a[0].map((x, i) => Math.min(x, b[0][i])), a[1].map((x, i) => Math.max(x, b[1][i])) ]; }
function intersectionBounds(a, b) { return [ a[0].map((x, i) => Math.max(x, b[0][i])), a[1].map((x, i) => Math.min(x, b[1][i])) ]; }

const cubeCorners = [ [ 0, 0, 0 ], [ 1, 0, 0 ], [ 1, 1, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ], [ 1, 0, 1 ], [ 1, 1, 1 ], [ 0, 1, 1 ] ];
const tetrahedra = [ [ 0, 5, 1, 6 ], [ 0, 1, 2, 6 ], [ 0, 2, 3, 6 ], [ 0, 3, 7, 6 ], [ 0, 7, 4, 6 ], [ 0, 4, 5, 6 ] ];
class SDFMesher {
    constructor(options = {}) { this.resolution = options.resolution || 32; this.padding = options.padding ?? .05; this.isoLevel = options.isoLevel || 0; }
    mesh(field, options = {}) {
        const resolution = options.resolution || this.resolution, dimensions = Array.isArray(resolution) ? resolution : [ resolution, resolution, resolution ], bounds = options.bounds || field.bounds, extent = bounds[1].map((x, i) => x - bounds[0][i]), padding = options.padding ?? this.padding, min = bounds[0].map((x, i) => x - extent[i] * padding), max = bounds[1].map((x, i) => x + extent[i] * padding), step = max.map((x, i) => (x - min[i]) / dimensions[i]), positions = [], indices = [], cache = new Map();
        const sample = (x, y, z) => field.sample(x, y, z) - this.isoLevel, vertex = (a, b, va, vb) => { const t = clamp(va / (va - vb), 0, 1), p = mixPoint(a, b, t), key = p.map((x, i) => Math.round(x / Math.max(1e-12, step[i]) * 1e5)).join(":"); let id = cache.get(key); if (id === undefined) { id = positions.length / 3; positions.push(...p); cache.set(key, id); } return id; };
        for (let z = 0; z < dimensions[2]; z++) for (let y = 0; y < dimensions[1]; y++) for (let x = 0; x < dimensions[0]; x++) {
            const points = cubeCorners.map(c => [ min[0] + (x + c[0]) * step[0], min[1] + (y + c[1]) * step[1], min[2] + (z + c[2]) * step[2] ]), values = points.map(p => sample(...p));
            if (values.every(v => v >= 0) || values.every(v => v < 0)) continue;
            for (const tetra of tetrahedra) polygonizeTetra(tetra.map(i => points[i]), tetra.map(i => values[i]), vertex, indices);
        }
        const geometry = new Geometry(); geometry.setAttribute("position", new Float32Array(positions), 3).setIndex(indices);
        const epsilon = Math.max(1e-6, Math.min(...step) * .35), normals = new Float32Array(positions.length), sources = field.metadata.sources || [], uvs = sources.some(source => source.geometry.attributes.uv) ? new Float32Array(positions.length / 3 * 2) : null, sourceMaterials = sources.length ? new Float32Array(positions.length / 3) : null;
        for (let index = 0; index < positions.length; index += 3) { const x = positions[index], y = positions[index + 1], z = positions[index + 2], gradient = [ field.sample(x + epsilon, y, z) - field.sample(x - epsilon, y, z), field.sample(x, y + epsilon, z) - field.sample(x, y - epsilon, z), field.sample(x, y, z + epsilon) - field.sample(x, y, z - epsilon) ], magnitude = Math.hypot(...gradient) || 1; normals.set(gradient.map(value => value / magnitude), index); if (sources.length) { let nearest = null, source = null; for (const candidate of sources) { const hit = candidate.nearest([ x, y, z ], nearest?.distance ?? Infinity); if (hit && (!nearest || hit.distance < nearest.distance)) { nearest = hit; source = candidate; } } if (nearest) { sourceMaterials[index / 3] = nearest.triangle.materialIndex; const uv = source.interpolate(nearest, "uv"); if (uvs && uv) uvs.set(uv.slice(0, 2), index / 3 * 2); } } }
        geometry.setAttribute("normal", normals, 3); if (uvs) geometry.setAttribute("uv", uvs, 2); if (sourceMaterials) geometry.setAttribute("sourceMaterial", sourceMaterials, 1); geometry.computeBounds(); geometry.userData.sdf = { resolution: dimensions, field: { ...field.metadata, bvh: undefined, sources: undefined }, accelerated: sources.length > 0 }; return geometry;
    }
}
function polygonizeTetra(points, values, vertex, indices) {
    const inside = values.map(v => v < 0), insideIds = inside.map((v, i) => v ? i : -1).filter(i => i >= 0), outsideIds = inside.map((v, i) => !v ? i : -1).filter(i => i >= 0); if (!insideIds.length || !outsideIds.length) return;
    if (insideIds.length === 1 || insideIds.length === 3) { const invert = insideIds.length === 3, pivot = (invert ? outsideIds : insideIds)[0], others = invert ? insideIds : outsideIds, triangle = others.map(id => vertex(points[pivot], points[id], values[pivot], values[id])); if (new Set(triangle).size === 3) indices.push(...(invert ? triangle.slice().reverse() : triangle)); }
    else { const [ a, b ] = insideIds, [ c, d ] = outsideIds, ac = vertex(points[a], points[c], values[a], values[c]), ad = vertex(points[a], points[d], values[a], values[d]), bc = vertex(points[b], points[c], values[b], values[c]), bd = vertex(points[b], points[d], values[b], values[d]); indices.push(ac, ad, bc, ad, bd, bc); }
}


const dualCubeEdges = [ [0,1], [1,2], [2,3], [3,0], [4,5], [5,6], [6,7], [7,4], [0,4], [1,5], [2,6], [3,7] ];
function dualSolveQEF(points,normals,regularization){const matrix=[[regularization,0,0],[0,regularization,0],[0,0,regularization]],rhs=[0,0,0],center=points.reduce((sum,point)=>sum.map((value,axis)=>value+point[axis]/points.length),[0,0,0]);for(let axis=0;axis<3;axis++)rhs[axis]+=regularization*center[axis];for(let id=0;id<points.length;id++){const normal=normals[id],value=dot(normal,points[id]);for(let row=0;row<3;row++){rhs[row]+=normal[row]*value;for(let column=0;column<3;column++)matrix[row][column]+=normal[row]*normal[column];}}const augmented=matrix.map((row,index)=>row.concat(rhs[index]));for(let column=0;column<3;column++){let pivot=column;for(let row=column+1;row<3;row++)if(Math.abs(augmented[row][column])>Math.abs(augmented[pivot][column]))pivot=row;if(Math.abs(augmented[pivot][column])<1e-14)return{point:center,solved:false};[augmented[column],augmented[pivot]]=[augmented[pivot],augmented[column]];const scale=augmented[column][column];for(let item=column;item<4;item++)augmented[column][item]/=scale;for(let row=0;row<3;row++)if(row!==column){const factor=augmented[row][column];for(let item=column;item<4;item++)augmented[row][item]-=factor*augmented[column][item];}}return{point:augmented.map(row=>row[3]),solved:true};}
class DualContourMesher {
    constructor(options = {}) { this.resolution = options.resolution || 32; this.padding = options.padding ?? .05; this.isoLevel = options.isoLevel || 0; this.lastReport = null; }
    mesh(field, options = {}) {
        const resolution = options.resolution || this.resolution, dimensions = Array.isArray(resolution) ? resolution.map(Number) : [ resolution, resolution, resolution ], bounds = options.bounds || field.bounds;
        if (dimensions.length !== 3 || dimensions.some(value => !Number.isInteger(value) || value < 2)) throw new RangeError("Dual contour resolution requires three integers of at least two");
        const extent = bounds[1].map((value, axis) => value - bounds[0][axis]), padding = options.padding ?? this.padding, min = bounds[0].map((value, axis) => value - extent[axis] * padding), max = bounds[1].map((value, axis) => value + extent[axis] * padding), step = max.map((value, axis) => (value - min[axis]) / dimensions[axis]), nx = dimensions[0], ny = dimensions[1], nz = dimensions[2], sampleCapacity = (nx + 1) * (ny + 1) * (nz + 1), samples = new Float64Array(sampleCapacity).fill(NaN), positions = [], indices = [], cells = new Int32Array(nx * ny * nz).fill(-1), sampleIndex = (x,y,z) => x + (nx + 1) * (y + (ny + 1) * z), cellIndex = (x,y,z) => x + nx * (y + ny * z), point = (x,y,z) => [ min[0] + x * step[0], min[1] + y * step[1], min[2] + z * step[2] ];
        let sampleCount=0,octreeNodes=0,prunedNodes=0;const sampleGrid=(x,y,z)=>{const id=sampleIndex(x,y,z),cached=samples[id];if(!Number.isNaN(cached))return cached;const p=point(x,y,z),value=field.sample(...p)-this.isoLevel;samples[id]=value;sampleCount++;return value;},adaptive=!!options.adaptive,activeSet=new Set;if(adaptive){if(nx!==ny||ny!==nz||(nx&(nx-1))!==0)throw new RangeError("Adaptive dual contouring requires equal power-of-two dimensions");const visit=(x,y,z,size)=>{octreeNodes++;const values=cubeCorners.map(c=>sampleGrid(x+c[0]*size,y+c[1]*size,z+c[2]*size)),negative=values[0]<0,same=values.every(value=>(value<0)===negative),diagonal=Math.hypot(step[0]*size,step[1]*size,step[2]*size);if(same&&Math.min(...values.map(Math.abs))>diagonal){prunedNodes++;return;}if(size>1){const half=size/2;for(const corner of cubeCorners)visit(x+corner[0]*half,y+corner[1]*half,z+corner[2]*half,half);}else if(!same)activeSet.add(cellIndex(x,y,z));};visit(0,0,0,nx);}else for(let z=0;z<=nz;z++)for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++)sampleGrid(x,y,z);
        let activeCells=0, intersections=0,qefSolved=0,qefFallbacks=0;const gradientEpsilon=Math.max(1e-8,Math.min(...step)*.1),qefRegularization=Math.max(1e-12,Number(options.qefRegularization||1e-6));
        for (let z=0;z<nz;z++) for (let y=0;y<ny;y++) for (let x=0;x<nx;x++) {
            if(adaptive&&!activeSet.has(cellIndex(x,y,z)))continue;const points=cubeCorners.map(c=>point(x+c[0],y+c[1],z+c[2])), values=cubeCorners.map(c=>sampleGrid(x+c[0],y+c[1],z+c[2]));
            if(values.every(value=>value>=0)||values.every(value=>value<0))continue;
            const crossings=[],normals=[];
            for(const edge of dualCubeEdges){const a=edge[0],b=edge[1],va=values[a],vb=values[b];if((va<0)===(vb<0))continue;const t=clamp(va/(va-vb),0,1),p=mixPoint(points[a],points[b],t),gradient=[field.sample(p[0]+gradientEpsilon,p[1],p[2])-field.sample(p[0]-gradientEpsilon,p[1],p[2]),field.sample(p[0],p[1]+gradientEpsilon,p[2])-field.sample(p[0],p[1]-gradientEpsilon,p[2]),field.sample(p[0],p[1],p[2]+gradientEpsilon)-field.sample(p[0],p[1],p[2]-gradientEpsilon)],magnitude=Math.hypot(...gradient)||1;crossings.push(p);normals.push(gradient.map(value=>value/magnitude));}
            if(!crossings.length)continue;const solution=dualSolveQEF(crossings,normals,qefRegularization),cellMin=point(x,y,z),cellMax=point(x+1,y+1,z+1),vertex=solution.point.map((value,axis)=>clamp(value,cellMin[axis],cellMax[axis]));if(solution.solved)qefSolved++;else qefFallbacks++;const id=positions.length/3;positions.push(...vertex);cells[cellIndex(x,y,z)]=id;activeCells++;intersections+=crossings.length;
        }
        const emit=(ids,reverse)=>{if(ids.some(id=>id<0)||new Set(ids).size!==4)return;const q=reverse?ids.slice().reverse():ids;indices.push(q[0],q[1],q[2],q[0],q[2],q[3]);};
        for(let z=1;z<nz;z++)for(let y=1;y<ny;y++)for(let x=0;x<nx;x++){const ids=[cells[cellIndex(x,y-1,z-1)],cells[cellIndex(x,y,z-1)],cells[cellIndex(x,y,z)],cells[cellIndex(x,y-1,z)]];if(ids.some(id=>id<0))continue;const a=sampleGrid(x,y,z),b=sampleGrid(x+1,y,z);if((a<0)!==(b<0))emit(ids,a<0);}
        for(let z=1;z<nz;z++)for(let y=0;y<ny;y++)for(let x=1;x<nx;x++){const ids=[cells[cellIndex(x-1,y,z-1)],cells[cellIndex(x-1,y,z)],cells[cellIndex(x,y,z)],cells[cellIndex(x,y,z-1)]];if(ids.some(id=>id<0))continue;const a=sampleGrid(x,y,z),b=sampleGrid(x,y+1,z);if((a<0)!==(b<0))emit(ids,a>=0);}
        for(let z=0;z<nz;z++)for(let y=1;y<ny;y++)for(let x=1;x<nx;x++){const ids=[cells[cellIndex(x-1,y-1,z)],cells[cellIndex(x,y-1,z)],cells[cellIndex(x,y,z)],cells[cellIndex(x-1,y,z)]];if(ids.some(id=>id<0))continue;const a=sampleGrid(x,y,z),b=sampleGrid(x,y,z+1);if((a<0)!==(b<0))emit(ids,a<0);}
        const geometry=new Geometry;geometry.setAttribute("position",new Float32Array(positions),3);geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBounds();this.lastReport={method:adaptive?"adaptive-octree-dual-contouring":"uniform-dual-contouring",dimensions:dimensions.slice(),samples:sampleCount,sampleCapacity:sampleCapacity,cells:nx*ny*nz,octreeNodes:octreeNodes,prunedNodes:prunedNodes,activeCells:activeCells,edgeIntersections:intersections,qefSolved:qefSolved,qefFallbacks:qefFallbacks,qefRegularization:qefRegularization,vertices:positions.length/3,faces:indices.length/3};geometry.userData.dualContour={...this.lastReport};return geometry;
    }
    report(){return this.lastReport&&{...this.lastReport,dimensions:this.lastReport.dimensions.slice()};}
}



class DualContourOctreeBalancer {
    constructor(){this.lastReport=null;}
    balance(input,options){options=options||{};var leaves=Array.from(input||[],function(leaf,id){var size=Number(leaf.size);if(!Number.isInteger(size)||size<1||(size&(size-1))!==0)throw new RangeError("Dual contour octree leaf size must be a positive power of two");return{id:leaf.id===undefined?id:leaf.id,x:Number(leaf.x),y:Number(leaf.y),z:Number(leaf.z),size:size,data:leaf.data};}),maximumIterations=Math.max(1,Number(options.maximumIterations||64)|0),splits=0,iteration=0;function overlap(a0,a1,b0,b1){return Math.min(a1,b1)-Math.max(a0,b0)>0;}function adjacent(a,b){var axes=[];if(a.x+a.size===b.x||b.x+b.size===a.x)axes.push(0);if(a.y+a.size===b.y||b.y+b.size===a.y)axes.push(1);if(a.z+a.size===b.z||b.z+b.size===a.z)axes.push(2);for(var axis of axes){if(axis===0&&overlap(a.y,a.y+a.size,b.y,b.y+b.size)&&overlap(a.z,a.z+a.size,b.z,b.z+b.size))return axis;if(axis===1&&overlap(a.x,a.x+a.size,b.x,b.x+b.size)&&overlap(a.z,a.z+a.size,b.z,b.z+b.size))return axis;if(axis===2&&overlap(a.x,a.x+a.size,b.x,b.x+b.size)&&overlap(a.y,a.y+a.size,b.y,b.y+b.size))return axis;}return-1;}for(;iteration<maximumIterations;iteration++){var splitIndex=-1;outer:for(var a=0;a<leaves.length;a++)for(var b=a+1;b<leaves.length;b++)if(adjacent(leaves[a],leaves[b])>=0&&Math.max(leaves[a].size,leaves[b].size)>Math.min(leaves[a].size,leaves[b].size)*2){splitIndex=leaves[a].size>leaves[b].size?a:b;break outer;}if(splitIndex<0)break;var leaf=leaves[splitIndex],half=leaf.size/2;if(half<1)throw new Error("Dual contour octree cannot satisfy 2:1 balance");var children=[];for(var corner of cubeCorners)children.push({id:String(leaf.id)+":"+corner.join(""),x:leaf.x+corner[0]*half,y:leaf.y+corner[1]*half,z:leaf.z+corner[2]*half,size:half,data:leaf.data});leaves.splice(splitIndex,1,...children);splits++;}leaves.sort(function(a,b){return a.z-b.z||a.y-b.y||a.x-b.x||a.size-b.size||String(a.id).localeCompare(String(b.id));});var transitions=[];for(var a=0;a<leaves.length;a++)for(var b=a+1;b<leaves.length;b++){var axis=adjacent(leaves[a],leaves[b]);if(axis<0||leaves[a].size===leaves[b].size)continue;var coarse=leaves[a].size>leaves[b].size?leaves[a]:leaves[b],fine=coarse===leaves[a]?leaves[b]:leaves[a];if(coarse.size===fine.size*2)transitions.push({axis:axis,coarse:coarse.id,fine:fine.id,ratio:2});}var balanced=true;for(var a=0;a<leaves.length;a++)for(var b=a+1;b<leaves.length;b++)if(adjacent(leaves[a],leaves[b])>=0&&Math.max(leaves[a].size,leaves[b].size)>Math.min(leaves[a].size,leaves[b].size)*2)balanced=false;this.lastReport={method:"dual-contour-octree-2:1-balance",inputLeaves:Array.from(input||[]).length,outputLeaves:leaves.length,splits:splits,iterations:iteration,balanced:balanced,transitions:transitions.length};if(!balanced)throw new Error("Dual contour octree balancing iteration limit exceeded");leaves.transitions=transitions;return leaves;}
    report(){return this.lastReport&&Object.assign({},this.lastReport);}
}

class DualContourTransitionStitcher {
    constructor(){this.lastReport=null;}
    stitch(coarse,fine,options){options=options||{};coarse=Array.from(coarse||[],function(point){return Array.from(point,Number);});fine=Array.from(fine||[],function(point){return Array.from(point,Number);});var closed=options.closed!==false,coarseSegments=closed?coarse.length:coarse.length-1;if(coarseSegments<1||fine.length!==(closed?coarse.length*2:coarse.length*2-1))throw new RangeError("Dual contour transition requires a deterministic 2:1 boundary ratio");if(coarse.concat(fine).some(function(point){return point.length!==3||point.some(function(value){return!Number.isFinite(value);});}))throw new TypeError("Dual contour transition points must be finite 3D coordinates");var positions=coarse.concat(fine).map(function(point){return point.slice();}),fineOffset=coarse.length,faces=[];for(var segment=0;segment<coarseSegments;segment++){var c0=segment,c1=closed?(segment+1)%coarse.length:segment+1,f0=fineOffset+segment*2,f1=fineOffset+segment*2+1,f2=fineOffset+(closed?(segment*2+2)%fine.length:segment*2+2);faces.push([c0,f0,f1],[c0,f1,c1],[c1,f1,f2]);}var mesh=TopologyMesh.fromFaces(positions,faces),validation=mesh.validate({allowNonManifold:false}),boundaryEdges=mesh.edges.filter(function(edge){return edge.boundary;}).length;if(!validation.valid)throw new Error("Dual contour transition produced invalid topology: "+validation.errors.join("; "));this.lastReport={method:"dual-contour-2:1-transition",closed:closed,coarseVertices:coarse.length,fineVertices:fine.length,vertices:mesh.vertices.length,faces:mesh.faces.length,boundaryEdges:boundaryEdges,nonManifoldEdges:mesh.edges.filter(function(edge){return edge.halfEdges.length>2;}).length,ratio:2};mesh.userData.dualContourTransition=Object.assign({},this.lastReport);return mesh;}
    report(){return this.lastReport&&Object.assign({},this.lastReport);}
}

class AdvancedCSG {
    static boolean(a, b, operation = "union", options = {}) {
        const method = operation === "difference" ? "subtract" : operation;
        if (options.manifold !== false || options.backend === "sdf" || options.smoothRadius > 0) {
            const left = SignedDistanceField.fromGeometry(a), right = SignedDistanceField.fromGeometry(b), radius = Math.max(0, options.smoothRadius || options.filletRadius || 0);
            let field;
            if (method === "subtract") field = radius ? left.smoothSubtract(right, radius) : left.subtract(right);
            else if (method === "intersect") field = left.intersect(right);
            else field = radius ? left.smoothUnion(right, radius) : left.union(right);
            const geometry = new SDFMesher(options).mesh(field, options), mesh = TopologyMesh.fromGeometry(geometry).weld(options.weldTolerance ?? 1e-7), report = mesh.validate({ closed: true });
            if (!report.valid && options.strict !== false) throw new Error(`Manifold CSG meshing failed: ${report.errors.join("; ")}`);
            const output = mesh.toGeometry(); output.userData.advancedCSG = { operation: method, backend: "sdf", manifold: report, filletRadius: radius }; return output;
        }
        const result = CSG[method](a, b), welded = TopologyMesh.fromGeometry(result).weld(options.weldTolerance ?? 1e-6), report = welded.validate({ allowNonManifold: !!options.allowNonManifold });
        if (!report.valid && options.strict !== false) throw new Error(`CSG produced invalid topology: ${report.errors.join("; ")}`);
        let output = welded;
        if (options.filletRadius > 0) output = new BevelModifier({ width: options.filletRadius, segments: options.filletSegments || 2, weighted: false, materialIndex: options.filletMaterialIndex || 0 }).evaluate(output);
        const geometry = output.toGeometry(); geometry.userData.advancedCSG = { operation: method, backend: "bsp", manifold: output.validate({ allowNonManifold: true }), filletRadius: options.filletRadius || 0 }; return geometry;
    }
    static union(a, b, options) { return AdvancedCSG.boolean(a, b, "union", options); }
    static subtract(a, b, options) { return AdvancedCSG.boolean(a, b, "subtract", options); }
    static intersect(a, b, options) { return AdvancedCSG.boolean(a, b, "intersect", options); }
    static smoothUnion(a, b, radius = .1, options = {}) { return AdvancedCSG.union(a, b, { ...options, smoothRadius: radius }); }
}

export { AdvancedCSG, DualContourMesher, DualContourOctreeBalancer, DualContourTransitionStitcher, SignedDistanceField, SDFMesher, pointTriangleDistance };
