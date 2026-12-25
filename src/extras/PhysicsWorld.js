import { faoxominverseinertia, faoxomshapeextents, faoxomworldpoint } from "../core/index.js";

import { Box3, Ray, Vector3, faoxomclamp, faoxomvalue } from "../math/index.js";

import { faoxomcollisioncontact } from "./faoxomcollisioncontact.js";
import { ContactManifoldCache } from "./ContactManifold.js";
import { sweptAABB, sweptPlane, sweptRotationalAABB } from "./ContinuousCollision.js";
import { PhysicsIslandBuilder } from "./PhysicsIsland.js";
import { DeterministicIslandScheduler } from "./DeterministicIslandScheduler.js";
import { CCDSolver } from "./CCDSolver.js";
import { TriMeshBVH } from "./TriMeshBVH.js";

class PhysXom {
    constructor(zaika) {
        zaika = zaika || {};
        var zaikb = zaika.gravity;
        if (zaikb) {
            if (zaikb.clone) this.gravity = zaikb.clone(); else this.gravity = new Vector3(zaikb[0] !== undefined ? zaikb[0] : zaikb.x || 0, zaikb[1] !== undefined ? zaikb[1] : zaikb.y || 0, zaikb[2] !== undefined ? zaikb[2] : zaikb.z || 0);
        } else this.gravity = new Vector3(0, -9.81, 0);
        this.fixedTimeStep = faoxomvalue(zaika.fixedTimeStep, 1 / 60);
        this.maxSubSteps = Math.max(1, Math.floor(faoxomvalue(zaika.maxSubSteps, 8)));
        this.accumulator = 0;
        this.bodies = [];
        this.controllers = [];
        this.constraints = [];
        this.vehicles = [];
        this.softBodies = [];
        this.fluids = [];
        this.ragdolls = [];
        this.time = 0;
        this.broadphase = zaika.broadphase || "sap";
        this.broadphaseCellSize = Math.max(.1, faoxomvalue(zaika.broadphaseCellSize, 4));
        this.iterations = Math.max(1, Math.floor(faoxomvalue(zaika.iterations, 6)));
        this.onCollision = null;
        this.onCollisionStart = null;
        this.onCollisionStay = null;
        this.onCollisionEnd = null;
        this._activeContacts = new Map;
        this._stepContacts = new Map;
        this._stepPairs = null;
        this._sleepActiveKeys = new Set;
        this._sleepTouching = new Set;
        this._sleepStaleKeys = [];
        this._broadphaseScratch = new Box3;
        this.manifolds = new ContactManifoldCache(zaika.manifolds);
        this.islandBuilder = new PhysicsIslandBuilder;
        this.islandScheduler = zaika.islandScheduler || (zaika.islandScheduling ? new DeterministicIslandScheduler(zaika.islandScheduling) : null);
        this.islands = [];
        this._islandSleepTimes = new Map;
        this._awakeDynamicBodies = 0;
        this._dynamicBodies = 0;
        this._activeSubsystems = 0;
        this._restingState = false;
        this.stats = { steps: 0, bodies: 0, broadphasePairs: 0, narrowphaseTests: 0, contacts: 0, manifolds: 0, islands: 0, activeIslands: 0, sleeping: 0, stepMs: 0 };
        this.deterministic = zaika.deterministic !== false;
        this.name = "PhysXom";
        this.version = "v10";
        this.executionBackend = "js-full";
        this.originOffset = new Vector3;
        this.profiler = zaika.profiler || null;
        this.capabilities = new Set([ "rigid-bodies", "broadphase", "narrowphase", "persistent-manifolds", "contact-solver", "sleeping-islands", "ccd", "rotational-ccd", "constraints", "d6-joints", "queries", "characters", "vehicles", "ragdolls", "destruction", "cloth", "soft-bodies", "fluids", "large-world-origin", "profiling", "determinism", "rollback" ]);
    }
    capabilityReport() {
        return { name: this.name, version: this.version, fullEngine: true, executionBackend: this.executionBackend, capabilities: Array.from(this.capabilities), bodies: this.bodies.length, constraints: this.constraints.length, originOffset: this.originOffset.toArray(), stats: Object.assign({}, this.stats) };
    }
    shiftOrigin(offset) {
        if (!offset || offset.lengthSq && offset.lengthSq() === 0) return this;
        this.originOffset.add(offset);
        for (var bodyIndex = 0; bodyIndex < this.bodies.length; bodyIndex++) {
            var body = this.bodies[bodyIndex]; body.position.sub(offset); body.previousPosition.sub(offset); body.syncObject();
        }
        var shiftedPoints = new Set;
        var shiftPoint = function(point) { if (point && !shiftedPoints.has(point)) { point.sub(offset); shiftedPoints.add(point); } };
        this.manifolds.manifolds.forEach(function(manifold) { for (var pointIndex = 0; pointIndex < manifold.points.length; pointIndex++) shiftPoint(manifold.points[pointIndex].point); });
        this._activeContacts.forEach(function(contact) { shiftPoint(contact.point); });
        this._stepContacts.forEach(function(contact) { shiftPoint(contact.point); });
        var shiftParticles = function(system) { if (!system || !system.particles) return; for (var index = 0; index < system.particles.length; index++) { var particle = system.particles[index], position = particle.position || particle.pos; if (position) position.sub(offset); if (particle.previousPosition) particle.previousPosition.sub(offset); if (particle.prev) particle.prev.sub(offset); } };
        for (var softIndex = 0; softIndex < this.softBodies.length; softIndex++) shiftParticles(this.softBodies[softIndex]);
        for (var fluidIndex = 0; fluidIndex < this.fluids.length; fluidIndex++) shiftParticles(this.fluids[fluidIndex]);
        return this;
    }
    addBody(zaika) {
        if (this.bodies.indexOf(zaika) === -1) {
            this.bodies.push(zaika); zaika._physicsWorld = this; this._restingState = false;
            if (!zaika.isStatic && !zaika.isKinematic) { this._dynamicBodies++; if (!zaika.sleeping) this._awakeDynamicBodies++; }
        }
        return zaika;
    }
    removeBody(zaika) {
        var zaikb = this.bodies.indexOf(zaika);
        if (zaikb !== -1) {
            this.bodies.splice(zaikb, 1);
            if (!zaika.isStatic && !zaika.isKinematic) { this._dynamicBodies--; if (!zaika.sleeping) this._awakeDynamicBodies--; }
            zaika._physicsWorld = null; this._restingState = false;
        }
        this.manifolds.removeBody(zaika);
    }
    addController(zaika) {
        if (this.controllers.indexOf(zaika) === -1) { this.controllers.push(zaika); this._activeSubsystems++; }
        return zaika;
    }
    removeController(zaika) {
        var zaikb = this.controllers.indexOf(zaika);
        if (zaikb !== -1) { this.controllers.splice(zaikb, 1); this._activeSubsystems--; }
    }
    addConstraint(zaika) {
        if (this.constraints.indexOf(zaika) === -1) this.constraints.push(zaika);
        return zaika;
    }
    removeConstraint(zaika) {
        var zaikb = this.constraints.indexOf(zaika);
        if (zaikb !== -1) this.constraints.splice(zaikb, 1);
    }
    addVehicle(zaika) {
        if (this.vehicles.indexOf(zaika) === -1) { this.vehicles.push(zaika); this._activeSubsystems++; }
        return zaika;
    }
    removeVehicle(zaika) {
        var zaikb = this.vehicles.indexOf(zaika);
        if (zaikb !== -1) { this.vehicles.splice(zaikb, 1); this._activeSubsystems--; }
    }
    addSoftBody(zaika) {
        if (this.softBodies.indexOf(zaika) === -1) { this.softBodies.push(zaika); this._activeSubsystems++; }
        return zaika;
    }
    removeSoftBody(zaika) {
        var zaikb = this.softBodies.indexOf(zaika);
        if (zaikb !== -1) { this.softBodies.splice(zaikb, 1); this._activeSubsystems--; }
        return zaika;
    }
    addFluid(zaika) {
        if (this.fluids.indexOf(zaika) === -1) { this.fluids.push(zaika); this._activeSubsystems++; }
        return zaika;
    }
    removeFluid(zaika) {
        var zaikb = this.fluids.indexOf(zaika);
        if (zaikb !== -1) { this.fluids.splice(zaikb, 1); this._activeSubsystems--; }
        return zaika;
    }
    addRagdoll(zaika) {
        if (this.ragdolls.indexOf(zaika) === -1) { this.ragdolls.push(zaika); this._activeSubsystems++; }
        return zaika;
    }
    removeRagdoll(zaika) {
        var zaikb = this.ragdolls.indexOf(zaika);
        if (zaikb !== -1) { this.ragdolls.splice(zaikb, 1); this._activeSubsystems--; }
        return zaika;
    }
    step(zaika) {
        this.accumulator += Math.min(Math.max(zaika || 0, 0), .5);
        var resting = this._awakeDynamicBodies === 0 && this._activeSubsystems === 0;
        if (resting && this.accumulator >= this.fixedTimeStep) {
            var restingSteps = Math.min(this.maxSubSteps, Math.floor(this.accumulator / this.fixedTimeStep));
            this.accumulator -= restingSteps * this.fixedTimeStep; this.time += restingSteps * this.fixedTimeStep;
            this.stats.steps += restingSteps;
            if (!this._restingState) {
                this.stats.bodies = this.bodies.length; this.stats.broadphasePairs = 0; this.stats.narrowphaseTests = 0;
                this.stats.contacts = this._activeContacts.size; this.stats.manifolds = this.manifolds.size; this.stats.activeIslands = 0; this.stats.sleeping = this._dynamicBodies; this.stats.stepMs = 0;
                this._restingState = true;
            }
            return;
        }
        var zaikb = 0;
        while (this.accumulator >= this.fixedTimeStep && zaikb < this.maxSubSteps) {
            this.singleStep(this.fixedTimeStep);
            this.accumulator -= this.fixedTimeStep;
            this.time += this.fixedTimeStep;
            zaikb++;
        }
    }
    copyActiveContacts() {
        this._stepContacts.clear();
        this._activeContacts.forEach(function(zaika, zaikb) { this._stepContacts.set(zaikb, zaika); }, this);
    }
    singleStep(zaika) {
        var zaikaa = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
        this._stepContacts.clear();
        this.manifolds.beginFrame();
        for (var zaikb = 0; zaikb < this.controllers.length; zaikb++) this.controllers[zaikb].preStep(zaika);
        for (var zaikc = 0; zaikc < this.ragdolls.length; zaikc++) this.ragdolls[zaikc].preStep(zaika);
        for (var zaikd = 0; zaikd < this.softBodies.length; zaikd++) if (this.softBodies[zaikd].preStep) this.softBodies[zaikd].preStep(zaika);
        for (var zaike = 0; zaike < this.vehicles.length; zaike++) this.vehicles[zaike].update(zaika);
        for (var zaikf = 0; zaikf < this.fluids.length; zaikf++) this.fluids[zaikf].step(zaika);
        var zaikfa = this._activeSubsystems === 0 && this._awakeDynamicBodies === 0;
        if (zaikfa) {
            this.manifolds.manifolds.forEach(function(manifold) { manifold.touched = true; manifold.untouchedFrames = 0; });
            this.manifolds.endFrame();
            this.copyActiveContacts();
            this.stats.steps++;
            this.stats.bodies = this.bodies.length;
            this.stats.broadphasePairs = 0;
            this.stats.narrowphaseTests = 0;
            this.stats.contacts = this._activeContacts.size;
            this.stats.manifolds = this.manifolds.size;
            this.stats.activeIslands = 0;
            this.stats.sleeping = this._dynamicBodies;
            this.stats.stepMs = (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now()) - zaikaa;
            if (this.profiler) this.profiler.record(this);
            return;
        }
        for (var zaikg = 0; zaikg < this.bodies.length; zaikg++) this.bodies[zaikg].integrate(zaika, this.gravity);
        this.resolveContinuous();
        var zaikha = true;
        for (var zaikhb = 0; zaikhb < this.bodies.length; zaikhb++) if (!this.bodies[zaikhb].isStatic && !this.bodies[zaikhb].sleeping) { zaikha = false; break; }
        this.stats.narrowphaseTests = 0;
        if (zaikha) {
            this._stepPairs = [];
            this.stats.broadphasePairs = 0;
            this.stats.islands = this.islands.length;
            this.stats.activeIslands = 0;
            this.manifolds.manifolds.forEach(function(manifold) { manifold.touched = true; manifold.untouchedFrames = 0; });
            this.copyActiveContacts();
        } else {
            this._stepPairs = this.collectPotentialPairs();
            this.stats.broadphasePairs = this._stepPairs.length;
            if (this._stepPairs.length === 0 && this.constraints.length === 0) {
                this.islands = [];
                this.stats.islands = 0; this.stats.activeIslands = 0;
                for (var independentIndex = 0; independentIndex < this.bodies.length; independentIndex++) {
                    var independentBody = this.bodies[independentIndex];
                    if (independentBody.isStatic || independentBody.isKinematic || independentBody.sleeping) continue;
                    var independentThreshold = independentBody.sleepThreshold * independentBody.sleepThreshold;
                    if (independentBody.velocity.lengthSq() < independentThreshold && independentBody.angularVelocity.lengthSq() < independentThreshold) independentBody.sleepTime += zaika; else independentBody.sleepTime = 0;
                    if (independentBody.sleepTime > .75) independentBody.sleep();
                }
            } else {
            this.islands = this.islandBuilder.build(this.bodies, this._stepPairs, this.constraints);
            if (this.islandScheduler) { var classifiedIslands = this.islandScheduler.classify(this.islands); for (var classifiedIndex = 0; classifiedIndex < classifiedIslands.length; classifiedIndex++) classifiedIslands[classifiedIndex].island.sleeping = !classifiedIslands[classifiedIndex].active; }
            this.stats.islands = this.islands.length;
            this.stats.activeIslands = 0;
            for (var zaikh = 0; zaikh < this.islands.length; zaikh++) if (!this.islands[zaikh].sleeping) this.stats.activeIslands++;
            for (var zaiki = 0; zaiki < this.iterations; zaiki++) {
                for (var zaikj = 0; zaikj < this.islands.length; zaikj++) {
                    var zaikja = this.islands[zaikj];
                    if (zaikja.sleeping) { if (zaiki === 0) this.resolveCollisions(false, zaikja.pairs, zaiki); continue; }
                    for (var zaikjb = 0; zaikjb < zaikja.constraints.length; zaikjb++) if (zaikja.constraints[zaikjb].enabled !== false) zaikja.constraints[zaikjb].solve(zaika);
                    this.resolveCollisions(zaiki === this.iterations - 1, zaikja.pairs, zaiki);
                }
            }
            }
        }
        this._stepPairs = null;
        this.manifolds.endFrame();
        this.flushContactEvents();
        for (var zaikj = 0; zaikj < this.controllers.length; zaikj++) this.controllers[zaikj].postStep(zaika);
        for (var zaikk = 0; zaikk < this.softBodies.length; zaikk++) this.softBodies[zaikk].updateGeometry();
        for (var zaikl = 0; zaikl < this.ragdolls.length; zaikl++) this.ragdolls[zaikl].postStep(zaika);
        this.updateSleeping(zaika);
        this.stats.steps++;
        this.stats.bodies = this.bodies.length;
        this.stats.contacts = this._activeContacts.size;
        this.stats.manifolds = this.manifolds.size;
        this.stats.sleeping = 0;
        for (var zaikm = 0; zaikm < this.bodies.length; zaikm++) if (this.bodies[zaikm].sleeping) this.stats.sleeping++;
        this.stats.stepMs = (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now()) - zaikaa;
        if (this.profiler) this.profiler.record(this);
    }
    contactKey(zaika, zaikb) {
        return zaika.id < zaikb.id ? zaika.id + ":" + zaikb.id : zaikb.id + ":" + zaika.id;
    }
    flushContactEvents() {
        var zaika = this;
        this._stepContacts.forEach(function(zaikb, zaikc) {
            var zaikd = zaika._activeContacts.has(zaikc);
            if (!zaikd && zaika.onCollisionStart) zaika.onCollisionStart(zaikb.bodyA, zaikb.bodyB, zaikb);
            if (zaikd && zaika.onCollisionStay) zaika.onCollisionStay(zaikb.bodyA, zaikb.bodyB, zaikb);
        });
        this._activeContacts.forEach(function(zaikb, zaikc) {
            if (!zaika._stepContacts.has(zaikc) && zaika.onCollisionEnd) zaika.onCollisionEnd(zaikb.bodyA, zaikb.bodyB, zaikb);
        });
        var zaike = this._activeContacts; this._activeContacts = this._stepContacts; this._stepContacts = zaike; this._stepContacts.clear();
    }
    resolveContinuous() {
        for (var zaika = 0; zaika < this.bodies.length; zaika++) {
            var zaikb = this.bodies[zaika];
            if (!zaikb.ccd || zaikb.isStatic) continue;
            var linearCcdMotion = zaikb.previousPosition.distanceTo(zaikb.position);
            var angularCcdMotion = zaikb.previousRotation.angleTo(zaikb.rotation) * faoxomshapeextents(zaikb.shape).length();
            if (Math.max(linearCcdMotion, angularCcdMotion) < zaikb.ccdMotionThreshold) continue;
            var zaikc = null, zaikd = null;
            for (var zaike = 0; zaike < this.bodies.length; zaike++) {
                var zaikf = this.bodies[zaike];
                if (zaikf === zaikb || zaikf.isSensor) continue;
                if (((zaikb.collisionMask >>> 0) & (zaikf.collisionGroup >>> 0)) === 0 || ((zaikf.collisionMask >>> 0) & (zaikb.collisionGroup >>> 0)) === 0) continue;
                var zaikg;
                if (zaikb.shape.type === "capsule" && zaikf.shape.type === "convex") {
                    var capsuleMotion = (new Vector3).subVectors(zaikb.position, zaikb.previousPosition), convexMotion = (new Vector3).subVectors(zaikf.position, zaikf.previousPosition);
                    zaikg = CCDSolver.sweepCapsuleConvex({ center: zaikb.previousPosition, radius: zaikb.shape.radius, height: zaikb.shape.height, rotation: zaikb.previousRotation, endRotation: zaikb.rotation }, capsuleMotion, { shape: zaikf.shape, position: zaikf.previousPosition, rotation: zaikf.previousRotation, endRotation: zaikf.rotation }, 1, convexMotion);
                    if (!zaikg.hit) zaikg = null;
                } else if (zaikb.shape.type === "capsule" && zaikf.shape.type === "mesh" && zaikf.shape.vertices && zaikf.shape.vertices.length >= 3) {
                    var meshVertices = new Array(zaikf.shape.vertices.length), meshMotion = (new Vector3).subVectors(zaikf.position, zaikf.previousPosition); for (var meshVertex = 0; meshVertex < meshVertices.length; meshVertex++) meshVertices[meshVertex] = faoxomworldpoint(zaikf.previousPosition, zaikf.previousRotation, zaikf.shape.vertices[meshVertex]);
                    var meshBvh = zaikf.isStatic ? zaikf._ccdWorldBvh : null; if (!meshBvh) { var meshPositions = new Float64Array(meshVertices.length * 3); for (var meshPosition = 0; meshPosition < meshVertices.length; meshPosition++) { meshPositions[meshPosition * 3] = meshVertices[meshPosition].x; meshPositions[meshPosition * 3 + 1] = meshVertices[meshPosition].y; meshPositions[meshPosition * 3 + 2] = meshVertices[meshPosition].z; } meshBvh = new TriMeshBVH({ attributes: { position: { array: meshPositions } }, index: zaikf.shape.indices ? { array: zaikf.shape.indices } : null }); if (zaikf.isStatic) zaikf._ccdWorldBvh = meshBvh; }
                    zaikg = CCDSolver.sweepCapsuleMesh({ center: zaikb.previousPosition, radius: zaikb.shape.radius, height: zaikb.shape.height, rotation: zaikb.previousRotation, endRotation: zaikb.rotation }, (new Vector3).subVectors(zaikb.position, zaikb.previousPosition), { vertices: meshVertices, indices: zaikf.shape.indices, bvh: meshBvh, position: zaikf.previousPosition, rotation: zaikf.previousRotation, endRotation: zaikf.rotation }, 1, meshMotion);
                    if (!zaikg.hit) zaikg = null;
                } else zaikg = zaikf.shape.type === "plane" ? sweptPlane(zaikb, zaikf, 1e-4) : sweptAABB(zaikb, zaikf, 1e-4);
                var rotationalHit = zaikf.shape.type === "plane" ? null : sweptRotationalAABB(zaikb, zaikf, 1e-4);
                if (rotationalHit && (!zaikg || rotationalHit.toi < zaikg.toi)) zaikg = rotationalHit;
                if (zaikg && (!zaikc || zaikg.toi < zaikc.toi)) { zaikc = zaikg; zaikd = zaikf; }
            }
            if (!zaikc) continue;
            var zaikh = (new Vector3).subVectors(zaikb.position, zaikb.previousPosition);
            var safeToi = Math.max(0, zaikc.toi - 1e-4), targetRotation = zaikb.rotation.clone();
            zaikb.position.copy(zaikb.previousPosition).addScaledVector(zaikh, safeToi);
            if (zaikc.rotational) { zaikb.rotation.copy(zaikb.previousRotation).slerp(targetRotation, safeToi); zaikb.angularVelocity.set(0, 0, 0); }
            var zaiki = zaikd && !zaikd.isStatic ? zaikd.velocity : new Vector3;
            var zaikj = zaikb.velocity.clone().sub(zaiki).dot(zaikc.normal);
            if (zaikj < 0) zaikb.velocity.addScaledVector(zaikc.normal, -zaikj);
            zaikb.syncObject();
        }
    }
    collectPotentialPairs() {
        if (this.gpuBroadphase && this.gpuBroadphase.pairs) {
            var zaika = this.gpuBroadphase.pairs;
            var zaikb = [];
            for (var zaikc = 0; zaikc < zaika.length; zaikc++) {
                var zaikd = this.bodies[zaika[zaikc][0]], zaike = this.bodies[zaika[zaikc][1]];
                if (zaikd && zaike) zaikb.push([ zaikd, zaike ]);
            }
            return zaikb;
        }
        if (this.broadphase === "sap") {
            var zaikf = [], zaikg = [], sapScratch = this._broadphaseScratch;
            for (var zaikh = 0; zaikh < this.bodies.length; zaikh++) {
                var zaiki = this.bodies[zaikh];
                if (zaiki.shape.type === "plane") continue;
                var zaikj = zaiki.shape.getAABB(zaiki.position, sapScratch, zaiki.rotation);
                zaiki._sapMinX = zaikj.min.x; zaiki._sapMinY = zaikj.min.y; zaiki._sapMinZ = zaikj.min.z;
                zaiki._sapMaxX = zaikj.max.x; zaiki._sapMaxY = zaikj.max.y; zaiki._sapMaxZ = zaikj.max.z;
                zaikg.push(zaiki);
            }
            zaikg.sort(function(zaika, zaikb) { return zaika._sapMinX - zaikb._sapMinX || zaika.id - zaikb.id; });
            for (var zaikk = 0; zaikk < zaikg.length; zaikk++) {
                var zaikl = zaikg[zaikk];
                for (var zaikm = zaikk + 1; zaikm < zaikg.length && zaikg[zaikm]._sapMinX <= zaikl._sapMaxX; zaikm++) {
                    var zaikn = zaikg[zaikm];
                    if (zaikl._sapMaxY < zaikn._sapMinY || zaikl._sapMinY > zaikn._sapMaxY || zaikl._sapMaxZ < zaikn._sapMinZ || zaikl._sapMinZ > zaikn._sapMaxZ) continue;
                    if (zaikl.isStatic && zaikn.isStatic) continue;
                    zaikf.push([ zaikl, zaikn ]);
                }
            }
            for (var zaiko = 0; zaiko < this.bodies.length; zaiko++) if (this.bodies[zaiko].shape.type === "plane") for (var zaikp = 0; zaikp < this.bodies.length; zaikp++) if (zaiko !== zaikp && this.bodies[zaikp].shape.type !== "plane" && !(this.bodies[zaiko].isStatic && this.bodies[zaikp].isStatic)) zaikf.push([ this.bodies[zaiko], this.bodies[zaikp] ]);
            return zaikf;
        }
        if (this.broadphase !== "grid") {
            var zaikq = [];
            for (var zaikr = 0; zaikr < this.bodies.length; zaikr++) for (var zaiks = zaikr + 1; zaiks < this.bodies.length; zaiks++) zaikq.push([ this.bodies[zaikr], this.bodies[zaiks] ]);
            return zaikq;
        }
        var zaiki = Math.max(.1, this.broadphaseCellSize || 4);
        var zaikj = {};
        var zaikk = {};
        var zaikl = [];
        for (var zaikm = 0; zaikm < this.bodies.length; zaikm++) {
            var zaikn = this.bodies[zaikm];
            if (zaikn.shape.type === "plane") {
                zaikl.push(zaikm);
                continue;
            }
            var zaiko = zaikn.shape.getAABB(zaikn.position, null, zaikn.rotation);
            var zaikp = Math.floor(zaiko.min.x / zaiki), zaikq = Math.floor(zaiko.max.x / zaiki), zaikr = Math.floor(zaiko.min.y / zaiki), zaiks = Math.floor(zaiko.max.y / zaiki), zaikt = Math.floor(zaiko.min.z / zaiki), zaiku = Math.floor(zaiko.max.z / zaiki);
            for (var zaikv = zaikp; zaikv <= zaikq; zaikv++) for (var zaikw = zaikr; zaikw <= zaiks; zaikw++) for (var zaikx = zaikt; zaikx <= zaiku; zaikx++) {
                var zaiky = zaikv + ":" + zaikw + ":" + zaikx;
                if (!zaikj[zaiky]) zaikj[zaiky] = [];
                zaikj[zaiky].push(zaikm);
            }
        }
        for (var zaikz in zaikj) {
            var zaikaa = zaikj[zaikz];
            for (var zaikab = 0; zaikab < zaikaa.length; zaikab++) for (var zaikac = zaikab + 1; zaikac < zaikaa.length; zaikac++) {
                var zaikad = Math.min(zaikaa[zaikab], zaikaa[zaikac]), zaikae = Math.max(zaikaa[zaikab], zaikaa[zaikac]), zaikaf = zaikad + ":" + zaikae;
                if (!zaikk[zaikaf]) {
                    zaikk[zaikaf] = true;
                }
            }
        }
        for (var zaikag = 0; zaikag < zaikl.length; zaikag++) for (var zaikah = 0; zaikah < this.bodies.length; zaikah++) {
            if (zaikl[zaikag] === zaikah) continue;
            if (this.bodies[zaikah].shape.type === "plane") continue;
            var zaikai = Math.min(zaikl[zaikag], zaikah), zaikaj = Math.max(zaikl[zaikag], zaikah);
            zaikk[zaikai + ":" + zaikaj] = true;
        }
        var zaikak = [];
        for (var zaikal in zaikk) {
            var zaikam = zaikal.split(":");
            zaikak.push([ this.bodies[Number(zaikam[0])], this.bodies[Number(zaikam[1])] ]);
        }
        return zaikak;
    }
    resolveContactPoint(bodyA, bodyB, contact, pointState, iteration, pointCount) {
        var normal = contact.normal, point = contact.point;
        if (iteration === 0 && (pointState.normalImpulse > 0 || pointState.tangentImpulse !== 0)) {
            pointState.normalImpulse *= this.manifolds.warmStartFactor;
            pointState.tangentImpulse *= this.manifolds.warmStartFactor;
            var cached = normal.clone().multiplyScalar(pointState.normalImpulse).addScaledVector(pointState.tangent, pointState.tangentImpulse);
            bodyA.applyImpulse(cached.clone().negate(), point, false); bodyB.applyImpulse(cached, point, false);
        }
        var material = bodyA.physicsMaterial && bodyB.physicsMaterial ? bodyA.physicsMaterial.combine(bodyB.physicsMaterial) : { dynamicFriction: Math.sqrt(Math.max(0, bodyA.friction * bodyB.friction)), restitution: Math.min(bodyA.restitution, bodyB.restitution), adhesion: 0, softness: 0, contactDamping: 0 };
        var inverseMass = bodyA.inverseMass + bodyB.inverseMass || 1;
        var correction = Math.max(0, contact.penetration - .003) * (.8 / this.iterations) / Math.max(1, pointCount);
        if (!bodyA.isStatic) bodyA.position.addScaledVector(normal, -correction * bodyA.inverseMass / inverseMass);
        if (!bodyB.isStatic) bodyB.position.addScaledVector(normal, correction * bodyB.inverseMass / inverseMass);
        var velocityA = bodyA.getVelocityAtPoint(point), velocityB = bodyB.getVelocityAtPoint(point), relative = (new Vector3).subVectors(velocityB, velocityA), normalVelocity = relative.dot(normal);
        if (normalVelocity < 0 || pointState.normalImpulse > 0) {
            var offsetA = (new Vector3).subVectors(point, bodyA.position), offsetB = (new Vector3).subVectors(point, bodyB.position);
            var crossA = (new Vector3).crossVectors(offsetA, normal), crossB = (new Vector3).crossVectors(offsetB, normal);
            var effectiveMass = bodyA.inverseMass + bodyB.inverseMass + (new Vector3).crossVectors(faoxominverseinertia(bodyA, crossA), offsetA).dot(normal) + (new Vector3).crossVectors(faoxominverseinertia(bodyB, crossB), offsetB).dot(normal);
            var restitution = Math.abs(normalVelocity) > 1 ? material.restitution : 0;
            var impulse = (-(1 + restitution) * normalVelocity + material.adhesion - material.contactDamping * normalVelocity) / (effectiveMass + material.softness || 1);
            var previousImpulse = pointState.normalImpulse; pointState.normalImpulse = Math.max(0, previousImpulse + impulse); impulse = pointState.normalImpulse - previousImpulse;
            var normalImpulse = normal.clone().multiplyScalar(impulse), wake = (bodyA.sleeping || bodyB.sleeping) && Math.abs(normalVelocity) > .25;
            bodyA.applyImpulse(normalImpulse.clone().negate(), point, wake); bodyB.applyImpulse(normalImpulse, point, wake);
            var tangent = relative.clone().addScaledVector(normal, -relative.dot(normal));
            if (tangent.lengthSq() > 1e-8) {
                tangent.normalize();
                var tangentMass = bodyA.inverseMass + bodyB.inverseMass + (new Vector3).crossVectors(faoxominverseinertia(bodyA, (new Vector3).crossVectors(offsetA, tangent)), offsetA).dot(tangent) + (new Vector3).crossVectors(faoxominverseinertia(bodyB, (new Vector3).crossVectors(offsetB, tangent)), offsetB).dot(tangent);
                var tangentDelta = -relative.dot(tangent) / (tangentMass || 1), limit = pointState.normalImpulse * material.dynamicFriction;
                var previousTangent = pointState.tangent.dot(tangent) < 0 ? -pointState.tangentImpulse : pointState.tangentImpulse;
                var nextTangent = faoxomclamp(previousTangent + tangentDelta, -limit, limit); tangentDelta = nextTangent - previousTangent;
                pointState.tangent.copy(tangent); pointState.tangentImpulse = nextTangent;
                var frictionImpulse = tangent.multiplyScalar(tangentDelta);
                bodyA.applyImpulse(frictionImpulse.clone().negate(), point, wake); bodyB.applyImpulse(frictionImpulse, point, wake);
            }
        }
    }
    resolveCollisions(finalIteration, pairs, iteration) {
        pairs = pairs || this.collectPotentialPairs(); iteration = iteration || 0;
        for (var pairIndex = 0; pairIndex < pairs.length; pairIndex++) {
            var bodyA = pairs[pairIndex][0], bodyB = pairs[pairIndex][1];
            if (bodyA.isStatic && bodyB.isStatic) continue;
            if (bodyA.sleeping && bodyB.sleeping) { this.manifolds.touch(bodyA, bodyB); var sleepingKey = this.contactKey(bodyA, bodyB), previous = this._activeContacts.get(sleepingKey); if (previous) this._stepContacts.set(sleepingKey, previous); continue; }
            if (((bodyA.collisionMask >>> 0) & (bodyB.collisionGroup >>> 0)) === 0 || ((bodyB.collisionMask >>> 0) & (bodyA.collisionGroup >>> 0)) === 0) continue;
            this.stats.narrowphaseTests++;
            var contact = faoxomcollisioncontact(bodyA, bodyB); if (!contact) continue;
            if (iteration === 0) this._stepContacts.set(this.contactKey(bodyA, bodyB), { bodyA: bodyA, bodyB: bodyB, normal: contact.normal.clone(), point: contact.point.clone(), penetration: contact.penetration, sensor: bodyA.isSensor || bodyB.isSensor, time: this.time });
            if (!(bodyA.isSensor || bodyB.isSensor)) {
                var points = contact.points && contact.points.length ? contact.points : null;
                if (points) for (var pointIndex = 0; pointIndex < points.length; pointIndex++) this.manifolds.update(bodyA, bodyB, points[pointIndex]);
                var state = this.manifolds.update(bodyA, bodyB, contact).point;
                this.resolveContactPoint(bodyA, bodyB, contact, state, iteration, 1);
                if (finalIteration) { bodyA.syncObject(); bodyB.syncObject(); }
            }
            if (finalIteration) {
                if (bodyA.onCollision) bodyA.onCollision(bodyB, contact.normal, contact.penetration);
                if (bodyB.onCollision) bodyB.onCollision(bodyA, contact.normal.clone().negate(), contact.penetration);
                if (this.onCollision) this.onCollision(bodyA, bodyB, contact.normal, contact.penetration);
            }
        }
    }
    updateSleeping(dt) {
        var activeKeys = this._sleepActiveKeys, touching = this._sleepTouching; activeKeys.clear(); touching.clear();
        this._activeContacts.forEach(function(contact) { if (!contact.sensor) { touching.add(contact.bodyA); touching.add(contact.bodyB); } });
        for (var islandIndex = 0; islandIndex < this.islands.length; islandIndex++) {
            var island = this.islands[islandIndex], keyParts = [], stable = true;
            for (var bodyIndex = 0; bodyIndex < island.bodies.length; bodyIndex++) {
                var body = island.bodies[bodyIndex]; keyParts.push(body.id);
                var thresholdSq = body.sleepThreshold * body.sleepThreshold;
                var poseThreshold = body.sleepThreshold * dt * 32;
                var linearStable = body.velocity.lengthSq() < thresholdSq || touching.has(body) && body.position.distanceToSquared(body.previousPosition) < poseThreshold * poseThreshold;
                if (!linearStable || body.angularVelocity.lengthSq() >= thresholdSq) stable = false;
            }
            var key = keyParts.join(":"), elapsed = stable ? (this._islandSleepTimes.get(key) || 0) + dt : 0; activeKeys.add(key); this._islandSleepTimes.set(key, elapsed);
            for (var member = 0; member < island.bodies.length; member++) island.bodies[member].sleepTime = elapsed;
            if (elapsed > .75) for (var sleepingMember = 0; sleepingMember < island.bodies.length; sleepingMember++) island.bodies[sleepingMember].sleep();
        }
        var stale = this._sleepStaleKeys; stale.length = 0; this._islandSleepTimes.forEach(function(value, key) { if (!activeKeys.has(key)) stale.push(key); });
        for (var staleIndex = 0; staleIndex < stale.length; staleIndex++) this._islandSleepTimes.delete(stale[staleIndex]);
    }
    snapshot() {
        var zaika = [];
        for (var zaikb = 0; zaikb < this.bodies.length; zaikb++) {
            var zaikc = this.bodies[zaikb];
            zaika.push({
                position: zaikc.position.toArray(),
                rotation: [ zaikc.rotation.x, zaikc.rotation.y, zaikc.rotation.z, zaikc.rotation.w ],
                velocity: zaikc.velocity.toArray(),
                angularVelocity: zaikc.angularVelocity.toArray(),
                force: zaikc.force.toArray(),
                torque: zaikc.torque.toArray(),
                previousPosition: zaikc.previousPosition.toArray(),
                previousRotation: [ zaikc.previousRotation.x, zaikc.previousRotation.y, zaikc.previousRotation.z, zaikc.previousRotation.w ],
                sleeping: zaikc.sleeping === true,
                sleepTime: zaikc.sleepTime || 0
            });
        }
        var zaikd = [];
        for (var zaike = 0; zaike < this.controllers.length; zaike++) zaikd.push(this.controllers[zaike].snapshotState ? this.controllers[zaike].snapshotState() : null);
        return {
            time: this.time,
            accumulator: this.accumulator,
            originOffset: this.originOffset.toArray(),
            bodies: zaika,
            controllers: zaikd
        };
    }
    restore(zaika) {
        if (!zaika) return this;
        var zaikb = Math.min(zaika.bodies.length, this.bodies.length);
        for (var zaikc = 0; zaikc < zaikb; zaikc++) {
            var zaikd = this.bodies[zaikc], zaike = zaika.bodies[zaikc];
            zaikd.position.fromArray(zaike.position);
            zaikd.rotation.set(zaike.rotation[0], zaike.rotation[1], zaike.rotation[2], zaike.rotation[3]);
            zaikd.velocity.fromArray(zaike.velocity);
            zaikd.angularVelocity.fromArray(zaike.angularVelocity);
            zaikd.force.fromArray(zaike.force);
            zaikd.torque.fromArray(zaike.torque);
            zaikd.previousPosition.fromArray(zaike.previousPosition);
            zaikd.previousRotation.set(zaike.previousRotation[0], zaike.previousRotation[1], zaike.previousRotation[2], zaike.previousRotation[3]);
            if (zaike.sleeping) zaikd.sleep(); else zaikd.wake();
            zaikd.sleepTime = zaike.sleepTime;
        }
        for (var zaikf = 0; zaikf < this.controllers.length; zaikf++) if (this.controllers[zaikf].restoreState && zaika.controllers[zaikf]) this.controllers[zaikf].restoreState(zaika.controllers[zaikf]);
        this.time = zaika.time;
        this.accumulator = zaika.accumulator;
        if (zaika.originOffset) this.originOffset.fromArray(zaika.originOffset);
        return this;
    }
    overlapAABB(zaika, zaikb) {
        zaikb = zaikb || {};
        var zaikc = [], zaikd = zaikb.mask === undefined ? 4294967295 : zaikb.mask >>> 0;
        for (var zaike = 0; zaike < this.bodies.length; zaike++) {
            var zaikf = this.bodies[zaike];
            if (zaikb.includeSensors === false && zaikf.isSensor || (zaikd & (zaikf.collisionGroup >>> 0)) === 0 || zaikb.predicate && !zaikb.predicate(zaikf)) continue;
            var zaikg = zaikf.shape.getAABB(zaikf.position, null, zaikf.rotation);
            if (zaikg.max.x >= zaika.min.x && zaikg.min.x <= zaika.max.x && zaikg.max.y >= zaika.min.y && zaikg.min.y <= zaika.max.y && zaikg.max.z >= zaika.min.z && zaikg.min.z <= zaika.max.z) zaikc.push(zaikf);
        }
        return zaikc;
    }
    querySphere(zaika, zaikb, zaikc) {
        zaikc = zaikc || {};
        var zaikd = new Vector3(zaikb, zaikb, zaikb);
        return this.overlapAABB({ min: zaika.clone().sub(zaikd), max: zaika.clone().add(zaikd) }, zaikc).filter(function(zaikd) {
            var zaike = zaikd.shape.getAABB(zaikd.position, null, zaikd.rotation);
            var zaikf = faoxomclamp(zaika.x, zaike.min.x, zaike.max.x), zaikg = faoxomclamp(zaika.y, zaike.min.y, zaike.max.y), zaikh = faoxomclamp(zaika.z, zaike.min.z, zaike.max.z);
            var zaiki = zaika.x - zaikf, zaikj = zaika.y - zaikg, zaikk = zaika.z - zaikh;
            return zaiki * zaiki + zaikj * zaikj + zaikk * zaikk <= zaikb * zaikb;
        });
    }
    sweepSphere(zaika, zaikb, zaikc, zaikd, zaike) {
        zaike = zaike || {};
        var zaikf = zaikc.clone();
        if (!zaikf.lengthSq()) return null;
        zaikf.normalize();
        var zaikg = new Ray(zaika, zaikf), zaikh = null, zaiki = zaikd === undefined ? Infinity : zaikd;
        for (var zaikj = 0; zaikj < this.bodies.length; zaikj++) {
            var zaikk = this.bodies[zaikj];
            if (zaikk === zaike.exclude || zaike.includeSensors === false && zaikk.isSensor || zaike.mask !== undefined && ((zaike.mask >>> 0) & (zaikk.collisionGroup >>> 0)) === 0 || zaike.predicate && !zaike.predicate(zaikk)) continue;
            var zaikl = zaikk.shape.getAABB(zaikk.position, null, zaikk.rotation), zaikm = new Vector3(zaikb, zaikb, zaikb);
            zaikl.min.sub(zaikm);
            zaikl.max.add(zaikm);
            var zaikn = zaikg.intersectBox(zaikl);
            if (!zaikn) continue;
            var zaiko = zaika.distanceTo(zaikn);
            if (zaiko > zaiki || zaikh && zaiko >= zaikh.distance) continue;
            var zaikp = new Vector3;
            var zaikq = Math.min(Math.abs(zaikn.x - zaikl.min.x), Math.abs(zaikn.x - zaikl.max.x)), zaikr = Math.min(Math.abs(zaikn.y - zaikl.min.y), Math.abs(zaikn.y - zaikl.max.y)), zaiks = Math.min(Math.abs(zaikn.z - zaikl.min.z), Math.abs(zaikn.z - zaikl.max.z));
            if (zaikq <= zaikr && zaikq <= zaiks) zaikp.x = zaikn.x - zaikl.min.x < zaikl.max.x - zaikn.x ? -1 : 1; else if (zaikr <= zaiks) zaikp.y = zaikn.y - zaikl.min.y < zaikl.max.y - zaikn.y ? -1 : 1; else zaikp.z = zaikn.z - zaikl.min.z < zaikl.max.z - zaikn.z ? -1 : 1;
            zaikh = { body: zaikk, point: zaikn, normal: zaikp, distance: zaiko, toi: zaiki > 0 && zaiki < Infinity ? zaiko / zaiki : 0 };
        }
        return zaikh;
    }
    raycast(zaika, zaikb, zaikc) {
        var zaikd = [];
        var zaike = zaikb === undefined ? Infinity : zaikb;
        var zaikea = zaikc && (zaikc.exclude !== undefined || zaikc.mask !== undefined || zaikc.group !== undefined || zaikc.includeSensors !== undefined || zaikc.predicate || zaikc.firstHit !== undefined) ? zaikc : { exclude: zaikc };
        var zaikeb = zaikea.mask === undefined ? 4294967295 : zaikea.mask >>> 0;
        var zaikec = zaikea.group === undefined ? 4294967295 : zaikea.group >>> 0;
        for (var zaikf = 0; zaikf < this.bodies.length; zaikf++) {
            var zaikg = this.bodies[zaikf];
            if (zaikg === zaikea.exclude || zaikea.includeSensors === false && zaikg.isSensor) continue;
            if ((zaikeb & (zaikg.collisionGroup >>> 0)) === 0 || ((zaikg.collisionMask >>> 0) & zaikec) === 0) continue;
            if (zaikea.predicate && !zaikea.predicate(zaikg)) continue;
            var zaikh = zaikg.shape.getAABB(zaikg.position, null, zaikg.rotation);
            var zaiki = zaika.intersectBox(zaikh);
            if (zaiki) {
                var zaikj = zaika.origin.distanceTo(zaiki);
                if (zaikj <= zaike) {
                    var zaikk = Math.min(Math.abs(zaiki.x - zaikh.min.x), Math.abs(zaiki.x - zaikh.max.x));
                    var zaikl = Math.min(Math.abs(zaiki.y - zaikh.min.y), Math.abs(zaiki.y - zaikh.max.y));
                    var zaikm = Math.min(Math.abs(zaiki.z - zaikh.min.z), Math.abs(zaiki.z - zaikh.max.z));
                    var zaikn = new Vector3(0, 0, 0);
                    if (zaikk <= zaikl && zaikk <= zaikm) zaikn.x = zaiki.x - zaikh.min.x < zaikh.max.x - zaiki.x ? -1 : 1; else if (zaikl <= zaikm) zaikn.y = zaiki.y - zaikh.min.y < zaikh.max.y - zaiki.y ? -1 : 1; else zaikn.z = zaiki.z - zaikh.min.z < zaikh.max.z - zaiki.z ? -1 : 1;
                    zaikd.push({
                        body: zaikg,
                        point: zaiki,
                        distance: zaikj,
                        normal: zaikn
                    });
                }
            }
        }
        zaikd.sort(function(zaika, zaikb) {
            return zaika.distance - zaikb.distance;
        });
        return zaikea.firstHit ? zaikd.slice(0, 1) : zaikd;
    }
}

const PhysicsWorld = PhysXom;

export { PhysXom, PhysicsWorld };
