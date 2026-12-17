import { Vector3 } from "../math/index.js";

class ContactPointState {
    constructor(contact) {
        this.point = contact.point.clone();
        this.normal = contact.normal.clone();
        this.penetration = contact.penetration;
        this.normalImpulse = 0;
        this.tangentImpulse = 0;
        this.tangent = new Vector3;
        this.age = 0;
    }
    refresh(contact) {
        this.point.copy(contact.point);
        this.normal.copy(contact.normal);
        this.penetration = contact.penetration;
        this.age++;
        return this;
    }
}

class PersistentContactManifold {
    constructor(bodyA, bodyB) {
        this.bodyA = bodyA;
        this.bodyB = bodyB;
        this.points = [];
        this.touched = true;
        this.age = 0;
        this.untouchedFrames = 0;
    }
    update(contact, matchDistance) {
        this.touched = true;
        this.untouchedFrames = 0;
        this.age++;
        var best = null, bestDistance = matchDistance * matchDistance;
        for (var index = 0; index < this.points.length; index++) {
            var distance = this.points[index].point.distanceToSquared(contact.point);
            if (distance <= bestDistance) { bestDistance = distance; best = this.points[index]; }
        }
        if (best) return best.refresh(contact);
        var point = new ContactPointState(contact);
        if (this.points.length < 4) this.points.push(point); else {
            var replace = 0;
            for (var candidate = 1; candidate < this.points.length; candidate++) if (this.points[candidate].penetration < this.points[replace].penetration) replace = candidate;
            this.points[replace] = point;
        }
        return point;
    }
    prune() {
        this.points = this.points.filter(function(point) { return point.penetration >= -1e-3; });
        return this.points.length > 0;
    }
}

class ContactManifoldCache {
    constructor(options) {
        options = options || {};
        this.matchDistance = options.matchDistance === undefined ? .05 : options.matchDistance;
        this.maxUntouchedFrames = options.maxUntouchedFrames === undefined ? 2 : options.maxUntouchedFrames;
        this.warmStartFactor = options.warmStartFactor === undefined ? .85 : options.warmStartFactor;
        this.manifolds = new Map;
        this.frame = 0;
    }
    key(bodyA, bodyB) { return bodyA.id < bodyB.id ? bodyA.id + ":" + bodyB.id : bodyB.id + ":" + bodyA.id; }
    beginFrame() { this.frame++; this.manifolds.forEach(function(manifold) { manifold.touched = false; }); return this; }
    touch(bodyA, bodyB) {
        var manifold = this.manifolds.get(this.key(bodyA, bodyB));
        if (manifold) { manifold.touched = true; manifold.untouchedFrames = 0; }
        return manifold || null;
    }
    update(bodyA, bodyB, contact) {
        var key = this.key(bodyA, bodyB), manifold = this.manifolds.get(key);
        if (!manifold) { manifold = new PersistentContactManifold(bodyA, bodyB); this.manifolds.set(key, manifold); }
        var point = manifold.update(contact, this.matchDistance);
        return { key: key, manifold: manifold, point: point };
    }
    endFrame() {
        var remove = [], limit = this.maxUntouchedFrames;
        this.manifolds.forEach(function(manifold, key) { if (!manifold.touched) manifold.untouchedFrames++; if (manifold.untouchedFrames > limit || !manifold.prune()) remove.push(key); });
        for (var index = 0; index < remove.length; index++) this.manifolds.delete(remove[index]);
        return this;
    }
    removeBody(body) {
        var remove = [];
        this.manifolds.forEach(function(manifold, key) { if (manifold.bodyA === body || manifold.bodyB === body) remove.push(key); });
        for (var index = 0; index < remove.length; index++) this.manifolds.delete(remove[index]);
        return this;
    }
    clear() { this.manifolds.clear(); return this; }
    get size() { return this.manifolds.size; }
}

export { ContactManifoldCache, ContactPointState, PersistentContactManifold };
