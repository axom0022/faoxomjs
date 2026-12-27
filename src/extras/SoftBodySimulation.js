import { Vector3 } from "../math/index.js";

class SoftBodySimulation {
    constructor(zajaa, zajab) {
        this.particles = (zajaa || []).map(function(zajaa) {
            return {
                pos: zajaa.clone(),
                oldPos: zajaa.clone(),
                vel: new Vector3,
                invMass: 1
            };
        });
        this.tetrahedra = zajab || [];
        this.compliance = .01;
    }
    update(zajaa) {
        zajaa = Math.min(zajaa || .016, .033);
        for (var zajab = 0; zajab < this.particles.length; zajab++) {
            var zajac = this.particles[zajab];
            var zajad = zajac.pos.clone();
            var zajae = zajac.pos.clone().sub(zajac.oldPos).multiplyScalar(.99);
            zajac.pos.add(zajae).add(new Vector3(0, -9.81 * zajaa * zajaa, 0));
            zajac.oldPos.copy(zajad);
        }
    }
    snapshot() { return {version:1,particles:this.particles.map(function(particle){return{pos:particle.pos.toArray(),oldPos:particle.oldPos.toArray(),vel:particle.vel.toArray(),invMass:particle.invMass};})}; }
    restore(state) { if(!state||state.version!==1||state.particles.length!==this.particles.length)throw new Error("Unsupported soft-body snapshot");for(var index=0;index<this.particles.length;index++){var particle=this.particles[index],value=state.particles[index];particle.pos.fromArray(value.pos);particle.oldPos.fromArray(value.oldPos);particle.vel.fromArray(value.vel);particle.invMass=value.invMass;}return this; }
    report() { return {particles:this.particles.length,tetrahedra:this.tetrahedra.length,compliance:this.compliance}; }
}

export { SoftBodySimulation };
