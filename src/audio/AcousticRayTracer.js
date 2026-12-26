import { BVH } from "../extras/BVH.js";
import { Vector3 } from "../math/index.js";

function acousticVector(value, fallback) {
    if (value && value.x !== undefined) return value.clone ? value.clone() : new Vector3(Number(value.x) || 0, Number(value.y) || 0, Number(value.z) || 0);
    if (value && value.length !== undefined) return new Vector3(Number(value[0]) || 0, Number(value[1]) || 0, Number(value[2]) || 0);
    return fallback ? fallback.clone() : new Vector3;
}
function acousticClamp(value, low = 0, high = 1) { return Math.max(low, Math.min(high, Number(value) || 0)); }
function acousticBands(value, count, fallback) {
    const output = new Float32Array(count);
    for (let i = 0; i < count; i++) output[i] = acousticClamp(value && value.length !== undefined ? value[Math.min(i, value.length - 1)] : value === undefined ? fallback : value);
    return output;
}
function acousticRandom(seed) {
    let state = seed >>> 0;
    return () => { state = state + 1831565813 >>> 0; let value = state; value = Math.imul(value ^ value >>> 15, value | 1); value ^= value + Math.imul(value ^ value >>> 7, value | 61); return ((value ^ value >>> 14) >>> 0) / 4294967296; };
}
function acousticDirection(random, hemisphereNormal, direction = new Vector3) {
    const z = random() * 2 - 1, angle = random() * Math.PI * 2, radius = Math.sqrt(Math.max(0, 1 - z * z));
    direction.set(Math.cos(angle) * radius, Math.sin(angle) * radius, z);
    if (hemisphereNormal && direction.dot(hemisphereNormal) < 0) direction.multiplyScalar(-1);
    return direction;
}
function acousticClosest(origin, direction, length, point, result, offset, closest) {
    offset.subVectors(point, origin); const along = Math.max(0, Math.min(length, offset.dot(direction))); closest.copy(origin).addScaledVector(direction, along); result.along = along; result.distance = closest.distanceTo(point); return result;
}

class AcousticMaterial {
    constructor(options = {}, bandCount = 4) {
        this.name = options.name || "material";
        this.absorption = acousticBands(options.absorption, bandCount, .2);
        this.transmission = acousticBands(options.transmission, bandCount, 0);
        this.scattering = acousticClamp(options.scattering === undefined ? .1 : options.scattering);
    }
    clone() { return new AcousticMaterial({ name: this.name, absorption: this.absorption, transmission: this.transmission, scattering: this.scattering }, this.absorption.length); }
    toJSON() { return { name: this.name, absorption: Array.from(this.absorption), transmission: Array.from(this.transmission), scattering: this.scattering }; }
}

class AcousticRayTracer {
    constructor(options = {}) {
        this.frequencies = Float32Array.from(options.frequencies || [ 125, 500, 2000, 8000 ]);
        if (!this.frequencies.length) throw new Error("AcousticRayTracer requires at least one frequency band");
        this.speedOfSound = Math.max(1, Number(options.speedOfSound) || 343);
        this.airAbsorption = acousticBands(options.airAbsorption || [ .0001, .0003, .001, .003 ], this.frequencies.length, 0);
        this.materials = new Map;
        this.surfaces = [];
        this.bvh = null;
        this.triangleMaterials = [];
        this.stats = { builds: 0, dynamicUpdates: 0, traces: 0, rays: 0, segments: 0, reflections: 0, diffractions: 0, arrivals: 0, triangleTests: 0 };
        this.addMaterial("default", options.defaultMaterial || { absorption: .2, scattering: .1 });
    }
    addMaterial(id, options = {}) {
        if (id === undefined || id === null) throw new Error("Acoustic material requires an id");
        const material = options instanceof AcousticMaterial ? options.clone() : new AcousticMaterial(Object.assign({}, options, { name: options.name || String(id) }), this.frequencies.length);
        if (material.absorption.length !== this.frequencies.length) throw new Error("Acoustic material frequency-band count mismatch");
        this.materials.set(id, material);
        return material;
    }
    removeMaterial(id) { if (id === "default") return false; return this.materials.delete(id); }
    addGeometry(id, geometryOrMesh, options = {}) {
        if (this.surfaces.some(surface => surface.id === id)) throw new Error(`Duplicate acoustic geometry ${id}`);
        const mesh = geometryOrMesh && geometryOrMesh.geometry ? geometryOrMesh : null;
        const geometry = mesh ? mesh.geometry : geometryOrMesh;
        const position = geometry && geometry.attributes && geometry.attributes.position ? geometry.attributes.position.array : geometry && (geometry.positions || geometry.vertices);
        const rawIndex = geometry && geometry.index ? geometry.index.array || geometry.index : geometry && geometry.indices;
        if (!position || position.length % 3 || !position.length) throw new Error("Acoustic geometry requires triangle positions");
        const matrix = options.matrix || (mesh && mesh.matrixWorld);
        if (mesh && mesh.updateMatrixWorld) mesh.updateMatrixWorld(true);
        const positions = new Float32Array(position.length), point = new Vector3;
        for (let i = 0; i < position.length; i += 3) { point.set(position[i], position[i + 1], position[i + 2]); if (matrix) point.applyMatrix4(matrix); positions[i] = point.x; positions[i + 1] = point.y; positions[i + 2] = point.z; }
        const indices = rawIndex ? Uint32Array.from(rawIndex) : null;
        const triangleCount = indices ? indices.length / 3 : positions.length / 9;
        if (!Number.isInteger(triangleCount) || triangleCount < 1) throw new Error("Acoustic geometry requires complete triangles");
        const material = options.material === undefined ? "default" : options.material;
        if (!this.materials.has(material)) throw new Error(`Unknown acoustic material ${material}`);
        const materialIndices = options.materials ? Array.from(options.materials) : null;
        if (materialIndices && materialIndices.length !== triangleCount) throw new Error("Acoustic per-triangle material count mismatch");
        if (materialIndices) for (const materialId of materialIndices) if (!this.materials.has(materialId)) throw new Error(`Unknown acoustic material ${materialId}`);
        this.surfaces.push({ id, positions, indices, triangleCount, material, materials: materialIndices });
        this.bvh = null;
        return this;
    }
    removeGeometry(id) { const index = this.surfaces.findIndex(surface => surface.id === id); if (index < 0) return false; this.surfaces.splice(index, 1); this.bvh = null; return true; }
    updateGeometry(id, geometryOrMesh, options = {}) { this.assertGeometryId(id); const zauindex=this.surfaces.findIndex(zausurface=>zausurface.id===id),zauold=this.surfaces[zauindex],zauoptions=Object.assign({ material:zauold.material, materials:zauold.materials },options);this.surfaces.splice(zauindex,1);this.addGeometry(id,geometryOrMesh,zauoptions);const zaurecord=this.surfaces.pop();this.surfaces.splice(zauindex,0,zaurecord);this.build(options.build);this.stats.dynamicUpdates++;return this; }
    assertGeometryId(id) { if(!this.surfaces.some(zausurface=>zausurface.id===id))throw new Error(`Unknown acoustic geometry ${id}`); }
    clearGeometry() { this.surfaces.length = 0; this.triangleMaterials.length = 0; if (this.bvh) this.bvh.dispose(); this.bvh = null; return this; }
    build(options = {}) {
        if (!this.surfaces.length) throw new Error("AcousticRayTracer requires geometry before build");
        let vertexCount = 0, indexCount = 0;
        for (const surface of this.surfaces) { vertexCount += surface.positions.length / 3; indexCount += surface.triangleCount * 3; }
        const positions = new Float32Array(vertexCount * 3), indices = new Uint32Array(indexCount), triangleMaterials = [];
        let vertexOffset = 0, positionOffset = 0, indexOffset = 0;
        for (const surface of this.surfaces) {
            positions.set(surface.positions, positionOffset);
            for (let triangle = 0; triangle < surface.triangleCount; triangle++) {
                for (let corner = 0; corner < 3; corner++) indices[indexOffset++] = vertexOffset + (surface.indices ? surface.indices[triangle * 3 + corner] : triangle * 3 + corner);
                triangleMaterials.push(surface.materials ? surface.materials[triangle] : surface.material);
            }
            vertexOffset += surface.positions.length / 3; positionOffset += surface.positions.length;
        }
        if (this.bvh) this.bvh.dispose();
        this.bvh = new BVH({ positions, indices }, options);
        this.triangleMaterials = triangleMaterials;
        this.stats.builds++;
        return this;
    }
    _material(faceIndex) { return this.materials.get(this.triangleMaterials[faceIndex]) || this.materials.get("default"); }
    _attenuate(energy, distance) { for (let band = 0; band < energy.length; band++) energy[band] *= Math.exp(-this.airAbsorption[band] * distance); }
    trace(sourceValue, listenerValue, options = {}) {
        if (!this.bvh) this.build(options.build);
        const source = acousticVector(sourceValue), listener = acousticVector(listenerValue), rayCount = Math.max(1, options.rays | 0 || 256), maxBounces = Math.max(0, options.maxBounces | 0 || 8), maxDistance = Math.max(.01, Number(options.maxDistance) || 100), receiverRadius = Math.max(.001, Number(options.receiverRadius) || .2), energyFloor = Math.max(0, Number(options.energyFloor) || 1e-5), random = acousticRandom(options.seed === undefined ? 1 : options.seed), arrivals = [];
        const directOffset = listener.clone().sub(source), directDistance = directOffset.length();
        if (directDistance > 1e-6) {
            const direction = directOffset.clone().divideScalar(directDistance), hit = this.bvh.raycastFirst(source, direction, { near: 1e-4, far: Math.max(0, directDistance - 1e-4) });
            this.stats.triangleTests += this.bvh.lastQueryTriangleTests;
            const energy = new Float32Array(this.frequencies.length); energy.fill(1); this._attenuate(energy, directDistance);
            const zauphase=new Float32Array(this.frequencies.length);for(let zauband=0;zauband<zauphase.length;zauband++)zauphase[zauband]=(directDistance*this.frequencies[zauband]/this.speedOfSound*Math.PI*2)%(Math.PI*2);
            if (hit) { const material = this._material(hit.faceIndex),zauincidence=Math.abs(direction.dot(hit.normal)); for (let band = 0; band < energy.length; band++) { const zauwavelength=this.speedOfSound/this.frequencies[band],zaudiffraction=options.diffraction===false?0:Math.min(.5,.5*Math.sqrt(zauwavelength/(zauwavelength+2*directDistance*Math.max(.001,1-zauincidence))));energy[band]*=Math.max(material.transmission[band],zaudiffraction);if(zaudiffraction>material.transmission[band])this.stats.diffractions++; } }
            if (energy.some(value => value > energyFloor)) arrivals.push({ time: directDistance / this.speedOfSound, distance: directDistance, bounce: 0, energy, phase:zauphase, direction: direction.clone(), occluded: !!hit });
        }
        const origin = new Vector3, direction = new Vector3, normalScratch = new Vector3, reflected = new Vector3, scattered = new Vector3, closestOffset = new Vector3, closestPoint = new Vector3, closestResult = { along: 0, distance: 0 }, energy = new Float32Array(this.frequencies.length), receivedScratch = new Float32Array(this.frequencies.length);
        for (let rayIndex = 0; rayIndex < rayCount; rayIndex++) {
            origin.copy(source); acousticDirection(random, null, direction); let pathDistance = 0; energy.fill(1 / rayCount);
            for (let bounce = 0; bounce <= maxBounces && pathDistance < maxDistance; bounce++) {
                const remaining = maxDistance - pathDistance, hit = this.bvh.raycastFirst(origin, direction, { near: 1e-4, far: remaining });
                this.stats.triangleTests += this.bvh.lastQueryTriangleTests;
                const segment = hit ? hit.distance : remaining, receiver = acousticClosest(origin, direction, segment, listener, closestResult, closestOffset, closestPoint);
                this.stats.segments++;
                if (bounce > 0 && receiver.distance <= receiverRadius) {
                    const received = receivedScratch; received.set(energy); this._attenuate(received, receiver.along);
                    const capture = 1 - receiver.distance / receiverRadius;
                    for (let band = 0; band < received.length; band++) received[band] *= capture;
                    if (received.some(value => value > energyFloor)) {const zaudistance=pathDistance+receiver.along,zauphase=new Float32Array(this.frequencies.length);for(let zauband=0;zauband<zauphase.length;zauband++)zauphase[zauband]=(zaudistance*this.frequencies[zauband]/this.speedOfSound*Math.PI*2)%(Math.PI*2);arrivals.push({ time: zaudistance / this.speedOfSound, distance: zaudistance, bounce, energy: new Float32Array(received), phase:zauphase, direction: direction.clone(), occluded: false });}
                }
                this._attenuate(energy, segment); pathDistance += segment;
                if (!hit || bounce === maxBounces) break;
                const material = this._material(hit.faceIndex);
                let peak = 0;
                for (let band = 0; band < energy.length; band++) { energy[band] *= Math.max(0, 1 - material.absorption[band] - material.transmission[band]); peak = Math.max(peak, energy[band]); }
                if (peak <= energyFloor) break;
                const normal = normalScratch.copy(hit.normal); if (direction.dot(normal) > 0) normal.multiplyScalar(-1);
                reflected.copy(direction).addScaledVector(normal, -2 * direction.dot(normal)).normalize();
                if (material.scattering > 0) reflected.lerp(acousticDirection(random, normal, scattered), material.scattering).normalize();
                origin.copy(hit.point).addScaledVector(normal, 1e-4); direction.copy(reflected); this.stats.reflections++;
            }
        }
        arrivals.sort((a, b) => a.time - b.time || a.bounce - b.bounce);
        this.stats.traces++; this.stats.rays += rayCount; this.stats.arrivals += arrivals.length;
        return { source, listener, frequencies: new Float32Array(this.frequencies), speedOfSound: this.speedOfSound, arrivals, rays: rayCount, maxBounces, receiverRadius };
    }
    synthesizeImpulseResponse(result, options = {}) {
        const sampleRate = Math.max(8000, options.sampleRate | 0 || 48000), duration = Math.max(.01, Number(options.duration) || Math.max(1, result.arrivals.length ? result.arrivals[result.arrivals.length - 1].time + .1 : 1)), channels = result.frequencies.length, frames = Math.ceil(duration * sampleRate), bands = Array.from({ length: channels }, () => new Float32Array(frames)), mono = new Float32Array(frames),zaubinaural=options.binaural===true,zauleft=zaubinaural?new Float32Array(frames):null,zauright=zaubinaural?new Float32Array(frames):null,zauheadradius=Math.max(.01,Number(options.headRadius)||.0875),zaurightaxis=(options.right?acousticVector(options.right):new Vector3(1,0,0)).normalize();
        for (const arrival of result.arrivals) { const frame = Math.round(arrival.time * sampleRate); if (frame < 0 || frame >= frames) continue;let zausum=0;for (let band = 0; band < channels; band++) { const zauphase=options.phase===false?1:Math.cos(arrival.phase?arrival.phase[band]:0),zauvalue=arrival.energy[band]*zauphase;bands[band][frame] += zauvalue;mono[frame] += zauvalue / channels;zausum+=zauvalue/channels; }if(zaubinaural){const zaulateral=acousticClamp(arrival.direction.dot(zaurightaxis),-1,1),zauitd=zaulateral*zauheadradius/this.speedOfSound,zauleftframe=Math.round((arrival.time+Math.max(0,zauitd))*sampleRate),zaurightframe=Math.round((arrival.time+Math.max(0,-zauitd))*sampleRate),zauleftgain=1-.35*Math.max(0,-zaulateral),zaurightgain=1-.35*Math.max(0,zaulateral);if(zauleftframe>=0&&zauleftframe<frames)zauleft[zauleftframe]+=zausum*zauleftgain;if(zaurightframe>=0&&zaurightframe<frames)zauright[zaurightframe]+=zausum*zaurightgain;} }
        return { sampleRate, duration, frequencies: new Float32Array(result.frequencies), bands, mono, binaural:zaubinaural?{left:zauleft,right:zauright,headRadius:zauheadradius}:null };
    }
    analyze(result) {
        let directEnergy = 0, reflectedEnergy = 0, earlyEnergy = 0, lateEnergy = 0, weightedTime = 0, total = 0;
        for (const arrival of result.arrivals) for (let band = 0; band < arrival.energy.length; band++) { const energy = arrival.energy[band] * arrival.energy[band]; total += energy; weightedTime += energy * arrival.time; if (arrival.bounce === 0) directEnergy += energy; else reflectedEnergy += energy; if (arrival.time <= .08) earlyEnergy += energy; else lateEnergy += energy; }
        let zauremaining=total,zaucount=0,zausumtime=0,zausumdb=0,zausumtimedb=0,zausumtime2=0;for(const zauarrival of result.arrivals){let zauenergy=0;for(const zauvalue of zauarrival.energy)zauenergy+=zauvalue*zauvalue;const zaudb=10*Math.log10(Math.max(1e-12,zauremaining/Math.max(total,1e-12)));zauremaining-=zauenergy;if(zauarrival.time>=.05&&zaudb<=-5&&zaudb>=-35){zaucount++;zausumtime+=zauarrival.time;zausumdb+=zaudb;zausumtimedb+=zauarrival.time*zaudb;zausumtime2+=zauarrival.time*zauarrival.time;}}const zaudenominator=zaucount*zausumtime2-zausumtime*zausumtime,zauslope=zaudenominator? (zaucount*zausumtimedb-zausumtime*zausumdb)/zaudenominator:0,zaurt60=zauslope<0?-60/zauslope:0;return { arrivals: result.arrivals.length, directEnergy, reflectedEnergy, earlyEnergy, lateEnergy, clarity80: 10 * Math.log10((earlyEnergy + 1e-12) / (lateEnergy + 1e-12)), centerTime: total ? weightedTime / total : 0, rt60:zaurt60 };
    }
    report() { return { frequencies: Array.from(this.frequencies), materials: this.materials.size, surfaces: this.surfaces.length, triangles: this.triangleMaterials.length, built: !!this.bvh, diffraction: true, phase: true, binauralImpulseResponse: true, dynamicGeometry: true, stats: Object.assign({}, this.stats) }; }
    dispose() { this.clearGeometry(); this.materials.clear(); return this; }
}

export { AcousticMaterial, AcousticRayTracer };
