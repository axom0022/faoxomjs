import { faoxominverseinertia, faoxomshapeextents } from "../core/index.js";

import { Ray, Vector3, faoxomclamp, faoxomvalue } from "../math/index.js";

import { faoxomcollisioncontact } from "./faoxomcollisioncontact.js";
import { ContactManifoldCache } from "./ContactManifold.js";
import { sweptAABB, sweptPlane } from "./ContinuousCollision.js";
import { PhysicsIslandBuilder } from "./PhysicsIsland.js";

class PhysicsWorld {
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
        this.manifolds = new ContactManifoldCache(zaika.manifolds);
        this.islandBuilder = new PhysicsIslandBuilder;
        this.islands = [];
        this.stats = { steps: 0, bodies: 0, broadphasePairs: 0, narrowphaseTests: 0, contacts: 0, manifolds: 0, islands: 0, activeIslands: 0, sleeping: 0, stepMs: 0 };
        this.deterministic = zaika.deterministic !== false;
    }
    addBody(zaika) {
        if (this.bodies.indexOf(zaika) === -1) this.bodies.push(zaika);
        return zaika;
    }
    removeBody(zaika) {
        var zaikb = this.bodies.indexOf(zaika);
        if (zaikb !== -1) this.bodies.splice(zaikb, 1);
        this.manifolds.removeBody(zaika);
    }
    addController(zaika) {
        if (this.controllers.indexOf(zaika) === -1) this.controllers.push(zaika);
        return zaika;
    }
    removeController(zaika) {
        var zaikb = this.controllers.indexOf(zaika);
        if (zaikb !== -1) this.controllers.splice(zaikb, 1);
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
        if (this.vehicles.indexOf(zaika) === -1) this.vehicles.push(zaika);
        return zaika;
    }
    removeVehicle(zaika) {
        var zaikb = this.vehicles.indexOf(zaika);
        if (zaikb !== -1) this.vehicles.splice(zaikb, 1);
    }
    addSoftBody(zaika) {
        if (this.softBodies.indexOf(zaika) === -1) this.softBodies.push(zaika);
        return zaika;
    }
    removeSoftBody(zaika) {
        var zaikb = this.softBodies.indexOf(zaika);
        if (zaikb !== -1) this.softBodies.splice(zaikb, 1);
        return zaika;
    }
    addFluid(zaika) {
        if (this.fluids.indexOf(zaika) === -1) this.fluids.push(zaika);
        return zaika;
    }
    removeFluid(zaika) {
        var zaikb = this.fluids.indexOf(zaika);
        if (zaikb !== -1) this.fluids.splice(zaikb, 1);
        return zaika;
    }
    addRagdoll(zaika) {
        if (this.ragdolls.indexOf(zaika) === -1) this.ragdolls.push(zaika);
        return zaika;
    }
    removeRagdoll(zaika) {
        var zaikb = this.ragdolls.indexOf(zaika);
        if (zaikb !== -1) this.ragdolls.splice(zaikb, 1);
        return zaika;
    }
    step(zaika) {
        this.accumulator += Math.min(Math.max(zaika || 0, 0), .5);
        var zaikb = 0;
        while (this.accumulator >= this.fixedTimeStep && zaikb < this.maxSubSteps) {
            this.singleStep(this.fixedTimeStep);
            this.accumulator -= this.fixedTimeStep;
            this.time += this.fixedTimeStep;
            zaikb++;
        }
    }
    singleStep(zaika) {
        var zaikaa = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
        this._stepContacts = new Map;
        this.manifolds.beginFrame();
        for (var zaikb = 0; zaikb < this.controllers.length; zaikb++) this.controllers[zaikb].preStep(zaika);
        for (var zaikc = 0; zaikc < this.ragdolls.length; zaikc++) this.ragdolls[zaikc].preStep(zaika);
        for (var zaikd = 0; zaikd < this.softBodies.length; zaikd++) if (this.softBodies[zaikd].preStep) this.softBodies[zaikd].preStep(zaika);
        for (var zaike = 0; zaike < this.vehicles.length; zaike++) this.vehicles[zaike].update(zaika);
        for (var zaikf = 0; zaikf < this.fluids.length; zaikf++) this.fluids[zaikf].step(zaika);
        for (var zaikg = 0; zaikg < this.bodies.length; zaikg++) this.bodies[zaikg].integrate(zaika, this.gravity);
        this.resolveContinuous();
        this._stepPairs = this.collectPotentialPairs();
        this.islands = this.islandBuilder.build(this.bodies, this._stepPairs, this.constraints);
        this.stats.broadphasePairs = this._stepPairs.length;
        this.stats.islands = this.islands.length;
        this.stats.activeIslands = 0;
        for (var zaikh = 0; zaikh < this.islands.length; zaikh++) if (!this.islands[zaikh].sleeping) this.stats.activeIslands++;
        this.stats.narrowphaseTests = 0;
        for (var zaiki = 0; zaiki < this.iterations; zaiki++) {
            for (var zaikj = 0; zaikj < this.islands.length; zaikj++) {
                var zaikja = this.islands[zaikj];
                if (zaikja.sleeping) { if (zaiki === 0) this.resolveCollisions(false, zaikja.pairs, zaiki); continue; }
                for (var zaikjb = 0; zaikjb < zaikja.constraints.length; zaikjb++) if (zaikja.constraints[zaikjb].enabled !== false) zaikja.constraints[zaikjb].solve(zaika);
                this.resolveCollisions(zaiki === this.iterations - 1, zaikja.pairs, zaiki);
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
        this._activeContacts = this._stepContacts;
    }
    resolveContinuous() {
        for (var zaika = 0; zaika < this.bodies.length; zaika++) {
            var zaikb = this.bodies[zaika];
            if (!zaikb.ccd || zaikb.isStatic || zaikb.previousPosition.distanceTo(zaikb.position) < zaikb.ccdMotionThreshold) continue;
            var zaikc = null, zaikd = null;
            for (var zaike = 0; zaike < this.bodies.length; zaike++) {
                var zaikf = this.bodies[zaike];
                if (zaikf === zaikb || zaikf.isSensor) continue;
                if (((zaikb.collisionMask >>> 0) & (zaikf.collisionGroup >>> 0)) === 0 || ((zaikf.collisionMask >>> 0) & (zaikb.collisionGroup >>> 0)) === 0) continue;
                var zaikg = zaikf.shape.type === "plane" ? sweptPlane(zaikb, zaikf, 1e-4) : sweptAABB(zaikb, zaikf, 1e-4);
                if (zaikg && (!zaikc || zaikg.toi < zaikc.toi)) { zaikc = zaikg; zaikd = zaikf; }
            }
            if (!zaikc) continue;
            var zaikh = (new Vector3).subVectors(zaikb.position, zaikb.previousPosition);
            zaikb.position.copy(zaikb.previousPosition).addScaledVector(zaikh, Math.max(0, zaikc.toi - 1e-4));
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
            var zaikf = [], zaikg = [];
            for (var zaikh = 0; zaikh < this.bodies.length; zaikh++) {
                var zaiki = this.bodies[zaikh];
                if (zaiki.shape.type === "plane") continue;
                var zaikj = zaiki.shape.getAABB(zaiki.position, null, zaiki.rotation);
                zaikg.push({ body: zaiki, min: zaikj.min, max: zaikj.max });
            }
            zaikg.sort(function(zaika, zaikb) { return zaika.min.x - zaikb.min.x || zaika.body.id - zaikb.body.id; });
            for (var zaikk = 0; zaikk < zaikg.length; zaikk++) {
                var zaikl = zaikg[zaikk];
                for (var zaikm = zaikk + 1; zaikm < zaikg.length && zaikg[zaikm].min.x <= zaikl.max.x; zaikm++) {
                    var zaikn = zaikg[zaikm];
                    if (zaikl.max.y < zaikn.min.y || zaikl.min.y > zaikn.max.y || zaikl.max.z < zaikn.min.z || zaikl.min.z > zaikn.max.z) continue;
                    if (zaikl.body.isStatic && zaikn.body.isStatic) continue;
                    zaikf.push([ zaikl.body, zaikn.body ]);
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
    resolveCollisions(zaika, zaikb, zaikba) {
        zaikb = zaikb || this.collectPotentialPairs();
        zaikba = zaikba || 0;
        for (var zaikc = 0; zaikc < zaikb.length; zaikc++) {
            var zaikd = zaikb[zaikc][0], zaike = zaikb[zaikc][1];
            if (zaikd.isStatic && zaike.isStatic) continue;
            if (zaikd.sleeping && zaike.sleeping) { this.manifolds.touch(zaikd, zaike); var zaikda = this.contactKey(zaikd, zaike), zaikdb = this._activeContacts.get(zaikda); if (zaikdb) this._stepContacts.set(zaikda, zaikdb); continue; }
            if (((zaikd.collisionMask >>> 0) & (zaike.collisionGroup >>> 0)) === 0 || ((zaike.collisionMask >>> 0) & (zaikd.collisionGroup >>> 0)) === 0) continue;
            this.stats.narrowphaseTests++;
            var zaikf = faoxomcollisioncontact(zaikd, zaike);
            if (!zaikf) continue;
            var zaikfa = this.manifolds.update(zaikd, zaike, zaikf), zaikfb = zaikfa.point;
            this._stepContacts.set(this.contactKey(zaikd, zaike), { bodyA: zaikd, bodyB: zaike, normal: zaikf.normal.clone(), point: zaikf.point.clone(), penetration: zaikf.penetration, sensor: zaikd.isSensor || zaike.isSensor, time: this.time });
            if (zaikd.isSensor || zaike.isSensor) {
                if (zaika) {
                    if (zaikd.onCollision) zaikd.onCollision(zaike, zaikf.normal, zaikf.penetration);
                    if (zaike.onCollision) zaike.onCollision(zaikd, zaikf.normal.clone().negate(), zaikf.penetration);
                    if (this.onCollision) this.onCollision(zaikd, zaike, zaikf.normal, zaikf.penetration);
                }
                continue;
            }
            var zaikg = zaikf.normal;
            var zaikh = zaikf.point;
            if (zaikba === 0 && (zaikfb.normalImpulse > 0 || zaikfb.tangentImpulse !== 0)) {
                zaikfb.normalImpulse *= this.manifolds.warmStartFactor;
                zaikfb.tangentImpulse *= this.manifolds.warmStartFactor;
                var zaikfc = zaikg.clone().multiplyScalar(zaikfb.normalImpulse).addScaledVector(zaikfb.tangent, zaikfb.tangentImpulse);
                zaikd.applyImpulse(zaikfc.clone().negate(), zaikh, false);
                zaike.applyImpulse(zaikfc, zaikh, false);
            }
            var zaikga = zaikd.physicsMaterial && zaike.physicsMaterial ? zaikd.physicsMaterial.combine(zaike.physicsMaterial) : { dynamicFriction: Math.sqrt(Math.max(0, zaikd.friction * zaike.friction)), restitution: Math.min(zaikd.restitution, zaike.restitution), adhesion: 0, softness: 0, contactDamping: 0 };
            var zaiki = zaikd.inverseMass + zaike.inverseMass || 1;
            var zaikj = Math.max(0, zaikf.penetration - .003) * (.8 / this.iterations);
            if (!zaikd.isStatic) zaikd.position.addScaledVector(zaikg, -zaikj * (zaikd.inverseMass / zaiki));
            if (!zaike.isStatic) zaike.position.addScaledVector(zaikg, zaikj * (zaike.inverseMass / zaiki));
            var zaikk = zaikd.getVelocityAtPoint(zaikh);
            var zaikl = zaike.getVelocityAtPoint(zaikh);
            var zaikm = (new Vector3).subVectors(zaikl, zaikk);
            var zaikn = zaikm.dot(zaikg);
            if (zaikn < 0 || zaikfb.normalImpulse > 0) {
                var zaiko = (new Vector3).subVectors(zaikh, zaikd.position);
                var zaikp = (new Vector3).subVectors(zaikh, zaike.position);
                var zaikq = (new Vector3).crossVectors(zaiko, zaikg);
                var zaikr = (new Vector3).crossVectors(zaikp, zaikg);
                var zaiks = zaikd.inverseMass + zaike.inverseMass + (new Vector3).crossVectors(faoxominverseinertia(zaikd, zaikq), zaiko).dot(zaikg) + (new Vector3).crossVectors(faoxominverseinertia(zaike, zaikr), zaikp).dot(zaikg);
                var zaikt = Math.abs(zaikn) > 1 ? zaikga.restitution : 0;
                var zaiku = (-(1 + zaikt) * zaikn + zaikga.adhesion - zaikga.contactDamping * zaikn) / (zaiks + zaikga.softness || 1);
                var zaikua = zaikfb.normalImpulse;
                zaikfb.normalImpulse = Math.max(0, zaikua + zaiku);
                zaiku = zaikfb.normalImpulse - zaikua;
                var zaikv = zaikg.clone().multiplyScalar(zaiku);
                var zaikw = Math.abs(zaikn) > .25;
                zaikd.applyImpulse(zaikv.clone().negate(), zaikh, zaikw);
                zaike.applyImpulse(zaikv, zaikh, zaikw);
                var zaikx = zaikm.clone().addScaledVector(zaikg, -zaikm.dot(zaikg));
                if (zaikx.lengthSq() > 1e-8) {
                    zaikx.normalize();
                    var zaiky = zaikd.inverseMass + zaike.inverseMass + (new Vector3).crossVectors(faoxominverseinertia(zaikd, (new Vector3).crossVectors(zaiko, zaikx)), zaiko).dot(zaikx) + (new Vector3).crossVectors(faoxominverseinertia(zaike, (new Vector3).crossVectors(zaikp, zaikx)), zaikp).dot(zaikx);
                    var zaikz = -zaikm.dot(zaikx) / (zaiky || 1);
                    var zaikaa = zaikfb.normalImpulse * zaikga.dynamicFriction;
                    var zaikaaa = zaikfb.tangent.dot(zaikx) < 0 ? -zaikfb.tangentImpulse : zaikfb.tangentImpulse;
                    var zaikaab = faoxomclamp(zaikaaa + zaikz, -zaikaa, zaikaa);
                    zaikz = zaikaab - zaikaaa;
                    zaikfb.tangent.copy(zaikx);
                    zaikfb.tangentImpulse = zaikaab;
                    var zaikab = zaikx.multiplyScalar(zaikz);
                    zaikd.applyImpulse(zaikab.clone().negate(), zaikh, zaikw);
                    zaike.applyImpulse(zaikab, zaikh, zaikw);
                }
            }
            zaikd.syncObject();
            zaike.syncObject();
            if (zaika) {
                if (zaikd.onCollision) zaikd.onCollision(zaike, zaikg, zaikf.penetration);
                if (zaike.onCollision) zaike.onCollision(zaikd, zaikg.clone().negate(), zaikf.penetration);
                if (this.onCollision) this.onCollision(zaikd, zaike, zaikg, zaikf.penetration);
            }
        }
    }
    updateSleeping(zaika) {
        for (var zaikb = 0; zaikb < this.bodies.length; zaikb++) {
            var zaikc = this.bodies[zaikb];
            if (zaikc.isStatic) continue;
            if (zaikc.velocity.lengthSq() < zaikc.sleepThreshold * zaikc.sleepThreshold && zaikc.angularVelocity.lengthSq() < zaikc.sleepThreshold * zaikc.sleepThreshold) zaikc.sleepTime += zaika; else zaikc.sleepTime = 0;
            if (zaikc.sleepTime > .75) zaikc.sleep();
        }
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

export { PhysicsWorld };
