import { ShaderMaterial } from "../materials/ShaderMaterial.js";
import { PhysicalMaterial } from "../materials/PhysicalMaterial.js";
import { TopologyMesh } from "./TopologyMesh.js";
import { vertexNormals } from "./Modifiers.js";

const fract = x => x - Math.floor(x);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = x => x * x * (3 - 2 * x);
const hash = (x, y, z, seed = 0) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453123);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

class ProceduralNoise {
    static value3(x, y, z, seed = 0) {
        const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = smooth(fract(x)), fy = smooth(fract(y)), fz = smooth(fract(z)); let result = 0;
        for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) result += hash(ix + dx, iy + dy, iz + dz, seed) * (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz);
        return result;
    }
    static fbm3(x, y, z, options = {}) { let amplitude = 1, frequency = options.frequency || 1, total = 0, weight = 0; for (let octave = 0; octave < (options.octaves || 5); octave++) { total += ProceduralNoise.value3(x * frequency, y * frequency, z * frequency, (options.seed || 0) + octave * 17) * amplitude; weight += amplitude; frequency *= options.lacunarity || 2; amplitude *= options.gain ?? .5; } return total / Math.max(1e-9, weight); }
    static worley3(x, y, z, options = {}) {
        const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), distances = [];
        for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const cx = ix + dx, cy = iy + dy, cz = iz + dz; distances.push(Math.hypot(cx + hash(cx, cy, cz, options.seed) - x, cy + hash(cx, cy, cz, (options.seed || 0) + 1) - y, cz + hash(cx, cy, cz, (options.seed || 0) + 2) - z)); }
        distances.sort((a, b) => a - b); return options.mode === "edge" ? distances[1] - distances[0] : options.mode === "f2" ? distances[1] : distances[0];
    }
    static voronoi3(x, y, z, options = {}) { return ProceduralNoise.worley3(x, y, z, options); }
    static gabor3(x, y, z, options = {}) { const frequency = options.frequency || 4, bandwidth = options.bandwidth || 1, angle = options.angle || .7, projection = x * Math.cos(angle) + z * Math.sin(angle); return Math.exp(-(x * x + y * y + z * z) * bandwidth) * Math.cos(Math.PI * 2 * frequency * projection + (options.phase || 0)); }
    static ridged3(x, y, z, options = {}) { return 1 - Math.abs(ProceduralNoise.fbm3(x, y, z, options) * 2 - 1); }
    static sample(type, x, y, z, options = {}) { const method = ProceduralNoise[`${type || "fbm"}3`] || ProceduralNoise.fbm3; return method(x, y, z, options); }
}

class ProceduralDisplacement {
    constructor(options = {}) { this.options = { type: "fbm", strength: .1, scale: 1, octaves: 5, ...options }; }
    evaluate(x, y, z, index, geometry) { const options = this.options, sample = typeof options.source === "function" ? options.source(x, y, z, index, geometry) : ProceduralNoise.sample(options.type, x * options.scale, y * options.scale, z * options.scale, options); return (sample * 2 - 1) * options.strength; }
    apply(geometry, target = geometry.clone()) {
        let position = target.attributes.position, normal = target.attributes.normal; if (!normal) { target.computeVertexNormals(); normal = target.attributes.normal; }
        for (let i = 0; i < position.count; i++) { const offset = this.evaluate(position.getX(i), position.getY(i), position.getZ(i), i, target), mask = typeof this.options.mask === "function" ? this.options.mask(i, target) : 1; position.setXYZ(i, position.getX(i) + normal.getX(i) * offset * mask, position.getY(i) + normal.getY(i) * offset * mask, position.getZ(i) + normal.getZ(i) * offset * mask); }
        position.needsUpdate = true; target.computeVertexNormals(); target.computeBounds(); return target;
    }
    generateMaps(geometry, options = {}) {
        const displaced = this.apply(geometry), count = displaced.attributes.position.count, height = new Float32Array(count), normal = new Float32Array(count * 3), roughness = new Float32Array(count), ao = new Float32Array(count);
        const p = displaced.attributes.position, n = displaced.attributes.normal, source = geometry.attributes.position;
        for (let i = 0; i < count; i++) { height[i] = Math.hypot(p.getX(i) - source.getX(i), p.getY(i) - source.getY(i), p.getZ(i) - source.getZ(i)); normal.set([ n.getX(i), n.getY(i), n.getZ(i) ], i * 3); const detail = Math.abs(this.evaluate(p.getX(i), p.getY(i), p.getZ(i), i, displaced)); roughness[i] = clamp((options.baseRoughness ?? .5) + detail * (options.roughnessStrength ?? 1)); ao[i] = clamp(1 - detail * (options.aoStrength ?? 1)); }
        return { displaced, height, normal, roughness, ao, count };
    }
}

class GeometryMapBaker {
    constructor(options = {}) { this.options = options; }
    bake(input, options = {}) {
        const mesh = input instanceof TopologyMesh ? input : TopologyMesh.fromGeometry(input, { weldTolerance: options.weldTolerance ?? 1e-6 }), normals = vertexNormals(mesh), curvature = new Float32Array(mesh.vertices.length), cavity = new Float32Array(mesh.vertices.length), ao = new Float32Array(mesh.vertices.length);
        let min = Infinity, max = -Infinity;
        for (const vertex of mesh.vertices) {
            const neighbors = mesh.adjacentVertices(vertex.id), normal = normals[vertex.id]; let signed = 0, occlusion = 0, weight = 0;
            for (const neighborId of neighbors) { const delta = mesh.vertices[neighborId].position.map((x, i) => x - vertex.position[i]), d = Math.hypot(...delta) || 1, direction = delta.map(x => x / d), bend = direction[0] * normal[0] + direction[1] * normal[1] + direction[2] * normal[2]; signed += bend / d; occlusion += Math.max(0, bend); weight++; }
            signed /= Math.max(1, weight); curvature[vertex.id] = signed; cavity[vertex.id] = Math.max(0, -signed); ao[vertex.id] = clamp(1 - occlusion / Math.max(1, weight) * (options.aoStrength ?? 1)); min = Math.min(min, signed); max = Math.max(max, signed);
        }
        if (options.normalize !== false) for (let i = 0; i < curvature.length; i++) { curvature[i] = (curvature[i] - min) / Math.max(1e-9, max - min); cavity[i] = clamp(cavity[i] / Math.max(Math.abs(min), 1e-9)); }
        return { topology: mesh, curvature, cavity, ao, minCurvature: min, maxCurvature: max };
    }
    apply(input, options = {}) { const result = this.bake(input, options), geometry = input instanceof TopologyMesh ? input.toGeometry() : input.clone(); geometry.setAttribute(options.curvatureAttribute || "curvature", result.curvature, 1); geometry.setAttribute(options.cavityAttribute || "cavity", result.cavity, 1); geometry.setAttribute(options.aoAttribute || "proceduralAO", result.ao, 1); return geometry; }
}

const triplanarGLSL = `
vec3 faoxomTriplanarWeights(vec3 n, float sharpness){ vec3 w=pow(abs(n),vec3(max(sharpness,0.0001))); return w/max(w.x+w.y+w.z,0.00001); }
vec4 faoxomTriplanar(sampler2D map,vec3 p,vec3 n,float scale,float sharpness){ vec3 w=faoxomTriplanarWeights(n,sharpness); vec4 x=texture2D(map,p.yz*scale); vec4 y=texture2D(map,p.xz*scale); vec4 z=texture2D(map,p.xy*scale); return x*w.x+y*w.y+z*w.z; }
`;
const triplanarWGSL = `fn faoxomTriplanarWeights(n:vec3<f32>,sharpness:f32)->vec3<f32>{let w=pow(abs(n),vec3<f32>(max(sharpness,0.0001)));return w/max(w.x+w.y+w.z,0.00001);}`;

class TriplanarPhysicalMaterial extends PhysicalMaterial {
    constructor(options = {}) {
        super(options); this.type = "TriplanarPhysicalMaterial"; this.triplanarScale = options.triplanarScale ?? options.scale ?? 1; this.triplanarSharpness = options.triplanarSharpness ?? options.sharpness ?? 4; const previous = this.onBeforeCompile;
        this.onBeforeCompile = (shader, renderer, object) => { if (previous && previous !== PhysicalMaterial.prototype.onBeforeCompile) previous.call(this, shader, renderer, object); const declaration = `uniform float triplanarScale; uniform float triplanarSharpness; ${triplanarGLSL}`; shader.fragmentShader = shader.fragmentShader.replace("precision highp float;", `precision highp float; ${declaration}`).replaceAll("texture2D(diffuseMap,vUv)", "faoxomTriplanar(diffuseMap,vPosition,vNormal,triplanarScale,triplanarSharpness)").replaceAll("texture2D(normalMap,vUv)", "faoxomTriplanar(normalMap,vPosition,vNormal,triplanarScale,triplanarSharpness)").replaceAll("texture2D(roughnessMap,vUv)", "faoxomTriplanar(roughnessMap,vPosition,vNormal,triplanarScale,triplanarSharpness)").replaceAll("texture2D(metalnessMap,vUv)", "faoxomTriplanar(metalnessMap,vPosition,vNormal,triplanarScale,triplanarSharpness)").replaceAll("texture2D(aoMap,vUv)", "faoxomTriplanar(aoMap,vPosition,vNormal,triplanarScale,triplanarSharpness)"); shader.uniforms.triplanarScale = this.triplanarScale; shader.uniforms.triplanarSharpness = this.triplanarSharpness; };
        this.customProgramCacheKey = () => `faoxom-triplanar-physical:${this.triplanarScale}:${this.triplanarSharpness}`;
    }
}

class TriplanarMaterial extends ShaderMaterial {
    constructor(options = {}) {
        const vertexShader = `varying vec3 vWorldPosition; varying vec3 vWorldNormal; uniform mat4 modelMatrix; uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix; uniform mat3 normalMatrix; attribute vec3 position; attribute vec3 normal; void main(){vec4 world=modelMatrix*vec4(position,1.0);vWorldPosition=world.xyz;vWorldNormal=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
        const fragmentShader = `precision highp float; varying vec3 vWorldPosition; varying vec3 vWorldNormal; uniform sampler2D map; uniform sampler2D normalMap; uniform sampler2D roughnessMap; uniform float scale; uniform float sharpness; uniform vec3 color; ${triplanarGLSL} void main(){vec4 base=faoxomTriplanar(map,vWorldPosition,vWorldNormal,scale,sharpness);vec3 detail=faoxomTriplanar(normalMap,vWorldPosition,vWorldNormal,scale,sharpness).xyz*2.0-1.0;float rough=faoxomTriplanar(roughnessMap,vWorldPosition,vWorldNormal,scale,sharpness).r;float light=.25+.75*max(dot(normalize(vWorldNormal+detail*.35),normalize(vec3(.4,.8,.3))),0.0);gl_FragColor=vec4(base.rgb*color*mix(light,light*.8,rough),base.a);}`;
        super({ ...options, vertexShader, fragmentShader, uniforms: { map: options.map || null, normalMap: options.normalMap || options.map || null, roughnessMap: options.roughnessMap || options.map || null, scale: options.scale ?? 1, sharpness: options.sharpness ?? 4, color: options.color || [ 1, 1, 1 ], ...(options.uniforms || {}) } }); this.type = "TriplanarMaterial";
    }
}

export { ProceduralNoise, ProceduralDisplacement, GeometryMapBaker, TriplanarMaterial, TriplanarPhysicalMaterial, triplanarGLSL, triplanarWGSL };
