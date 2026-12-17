class PhysicsIslandBuilder {
    constructor() { this.parent = new Int32Array(0); this.rank = new Uint8Array(0); }
    ensure(size) { if (this.parent.length >= size) return; this.parent = new Int32Array(size); this.rank = new Uint8Array(size); }
    find(index) { var parent = this.parent[index]; while (parent !== index) { this.parent[index] = this.parent[parent]; index = parent; parent = this.parent[index]; } return index; }
    union(a, b) { var rootA = this.find(a), rootB = this.find(b); if (rootA === rootB) return; if (this.rank[rootA] < this.rank[rootB]) this.parent[rootA] = rootB; else { this.parent[rootB] = rootA; if (this.rank[rootA] === this.rank[rootB]) this.rank[rootA]++; } }
    build(bodies, pairs, constraints) {
        var count = bodies.length, indexByBody = new Map, islands = new Map; this.ensure(count);
        for (var index = 0; index < count; index++) { this.parent[index] = index; this.rank[index] = 0; indexByBody.set(bodies[index], index); }
        for (var pairIndex = 0; pairIndex < pairs.length; pairIndex++) { var a = indexByBody.get(pairs[pairIndex][0]), b = indexByBody.get(pairs[pairIndex][1]); if (a !== undefined && b !== undefined && !(bodies[a].isStatic && bodies[b].isStatic)) this.union(a, b); }
        constraints = constraints || [];
        for (var constraintIndex = 0; constraintIndex < constraints.length; constraintIndex++) { var constraint = constraints[constraintIndex], bodyA = constraint.bodyA || constraint.a, bodyB = constraint.bodyB || constraint.b, ca = indexByBody.get(bodyA), cb = indexByBody.get(bodyB); if (ca !== undefined && cb !== undefined) this.union(ca, cb); }
        for (var bodyIndex = 0; bodyIndex < count; bodyIndex++) { if (bodies[bodyIndex].isStatic) continue; var root = this.find(bodyIndex), island = islands.get(root); if (!island) { island = { id: root, bodies: [], pairs: [], constraints: [], sleeping: true }; islands.set(root, island); } island.bodies.push(bodies[bodyIndex]); if (!bodies[bodyIndex].sleeping) island.sleeping = false; }
        for (var p = 0; p < pairs.length; p++) { var pa = indexByBody.get(pairs[p][0]), pb = indexByBody.get(pairs[p][1]), dynamic = pa !== undefined && !bodies[pa].isStatic ? pa : pb; if (dynamic !== undefined) { var pairIsland = islands.get(this.find(dynamic)); if (pairIsland) pairIsland.pairs.push(pairs[p]); } }
        for (var c = 0; c < constraints.length; c++) { var constraintBodyA = constraints[c].bodyA || constraints[c].a, constraintBodyB = constraints[c].bodyB || constraints[c].b, sourceIndex = indexByBody.get(constraintBodyA); if (sourceIndex === undefined || bodies[sourceIndex].isStatic) sourceIndex = indexByBody.get(constraintBodyB); if (sourceIndex !== undefined) { var constraintIsland = islands.get(this.find(sourceIndex)); if (constraintIsland) constraintIsland.constraints.push(constraints[c]); } }
        return Array.from(islands.values()).sort(function(a, b) { return a.id - b.id; });
    }
}

export { PhysicsIslandBuilder };
