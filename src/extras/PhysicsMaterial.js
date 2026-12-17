import { faoxomclamp, faoxomvalue } from "../math/index.js";

const PHYSICS_COMBINE_MODES = Object.freeze([ "average", "minimum", "maximum", "multiply" ]);

function combinePhysicsValue(a, b, mode) {
    if (mode === "minimum") return Math.min(a, b);
    if (mode === "maximum") return Math.max(a, b);
    if (mode === "multiply") return a * b;
    return (a + b) * .5;
}

class PhysicsMaterial {
    constructor(options) {
        options = options || {};
        this.name = options.name || "physics-material";
        this.density = Math.max(0, faoxomvalue(options.density, 1));
        this.friction = Math.max(0, faoxomvalue(options.friction, .5));
        this.staticFriction = Math.max(0, faoxomvalue(options.staticFriction, this.friction));
        this.dynamicFriction = Math.max(0, faoxomvalue(options.dynamicFriction, this.friction));
        this.restitution = faoxomclamp(faoxomvalue(options.restitution, .2), 0, 1);
        this.rollingFriction = Math.max(0, faoxomvalue(options.rollingFriction, 0));
        this.spinningFriction = Math.max(0, faoxomvalue(options.spinningFriction, 0));
        this.adhesion = Math.max(0, faoxomvalue(options.adhesion, 0));
        this.softness = Math.max(0, faoxomvalue(options.softness, 0));
        this.contactDamping = Math.max(0, faoxomvalue(options.contactDamping, 0));
        this.surfaceVelocity = options.surfaceVelocity && options.surfaceVelocity.clone ? options.surfaceVelocity.clone() : null;
        this.frictionCombine = PHYSICS_COMBINE_MODES.includes(options.frictionCombine) ? options.frictionCombine : "multiply";
        this.restitutionCombine = PHYSICS_COMBINE_MODES.includes(options.restitutionCombine) ? options.restitutionCombine : "minimum";
    }
    combine(other) {
        other = other || this;
        return {
            staticFriction: combinePhysicsValue(this.staticFriction, other.staticFriction, this.frictionCombine),
            dynamicFriction: combinePhysicsValue(this.dynamicFriction, other.dynamicFriction, this.frictionCombine),
            restitution: combinePhysicsValue(this.restitution, other.restitution, this.restitutionCombine),
            rollingFriction: combinePhysicsValue(this.rollingFriction, other.rollingFriction, "maximum"),
            spinningFriction: combinePhysicsValue(this.spinningFriction, other.spinningFriction, "maximum"),
            adhesion: combinePhysicsValue(this.adhesion, other.adhesion, "maximum"),
            softness: combinePhysicsValue(this.softness, other.softness, "average"),
            contactDamping: combinePhysicsValue(this.contactDamping, other.contactDamping, "average")
        };
    }
}

class PhysicsMaterialLibrary {
    constructor() { this.materials = new Map; }
    add(name, material) { material = material instanceof PhysicsMaterial ? material : new PhysicsMaterial(Object.assign({}, material || {}, { name: name })); this.materials.set(name, material); return material; }
    get(name) { return this.materials.get(name) || null; }
    has(name) { return this.materials.has(name); }
    remove(name) { return this.materials.delete(name); }
    clear() { this.materials.clear(); return this; }
}

export { PHYSICS_COMBINE_MODES, PhysicsMaterial, PhysicsMaterialLibrary, combinePhysicsValue };
