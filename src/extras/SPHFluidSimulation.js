import { Vector3 } from "../math/index.js";

class SPHFluidSimulation {
    constructor(zaiva) {
        var options=typeof zaiva==="object"&&zaiva?zaiva:{};
        this.maxParticles = Math.max(1,Math.min(4096,Number(options.maxParticles===undefined?zaiva:options.maxParticles)||512));
        this.seed=(Number(options.seed)||1)>>>0;
        this.randomState=this.seed||1;
        this.stats={steps:0,neighborTests:0};
        this.particles = [];
        this.h = .4;
        this.h2 = this.h * this.h;
        this.restDensity = 1e3;
        this.stiffness = 200;
        this.viscosity = .1;
        this.gravity = new Vector3(0, -9.81, 0);
        this._initParticles();
    }
    _random() { this.randomState=(Math.imul(this.randomState,1664525)+1013904223)>>>0;return this.randomState/4294967296; }
    _initParticles() {
        this.particles = [];
        for (var zaiva = 0; zaiva < this.maxParticles; zaiva++) {
            var zaivb = (this._random() - .5) * 1.5;
            var zaivc = this._random() * 2 + .5;
            var zaivd = (this._random() - .5) * 1.5;
            this.particles.push({
                pos: new Vector3(zaivb, zaivc, zaivd),
                vel: new Vector3,
                force: new Vector3,
                density: 0,
                pressure: 0
            });
        }
    }
    update(zaiva) {
        zaiva = Math.min(zaiva || .016, .033);
        var zaivb = 315 / (64 * Math.PI * Math.pow(this.h, 9));
        var zaivc = -45 / (Math.PI * Math.pow(this.h, 6));
        for (var zaivd = 0; zaivd < this.particles.length; zaivd++) {
            var zaive = this.particles[zaivd];
            zaive.density = 0;
            for (var zaivf = 0; zaivf < this.particles.length; zaivf++) {
                this.stats.neighborTests++;
                var zaivg = this.particles[zaivf];
                var zaivh = zaive.pos.distanceToSquared(zaivg.pos);
                if (zaivh < this.h2) zaive.density += zaivb * Math.pow(this.h2 - zaivh, 3);
            }
            zaive.density = Math.max(zaive.density, this.restDensity * .1);
            zaive.pressure = this.stiffness * (zaive.density - this.restDensity);
        }
        for (var zaivi = 0; zaivi < this.particles.length; zaivi++) {
            var zaivj = this.particles[zaivi];
            zaivj.force.copy(this.gravity.clone().multiplyScalar(zaivj.density));
            for (var zaivk = 0; zaivk < this.particles.length; zaivk++) {
                if (zaivi === zaivk) continue;
                var zaivl = this.particles[zaivk];
                var zaivm = zaivj.pos.clone().sub(zaivl.pos);
                var zaivn = zaivm.length();
                if (zaivn > 0 && zaivn < this.h) {
                    var zaivo = (zaivj.pressure + zaivl.pressure) / (2 * zaivl.density);
                    var zaivp = zaivm.normalize().multiplyScalar(zaivc * Math.pow(this.h - zaivn, 2));
                    zaivj.force.sub(zaivp.multiplyScalar(zaivo));
                }
            }
            var zaivq = zaivj.force.clone().multiplyScalar(1 / zaivj.density);
            zaivj.vel.add(zaivq.multiplyScalar(zaiva));
            zaivj.pos.add(zaivj.vel.clone().multiplyScalar(zaiva));
            if (zaivj.pos.y < 0) {
                zaivj.pos.y = 0;
                zaivj.vel.y *= -.5;
            }
        }
        this.stats.steps++;
    }
    snapshot() { return {version:1,randomState:this.randomState,particles:this.particles.map(function(particle){return{pos:particle.pos.toArray(),vel:particle.vel.toArray(),force:particle.force.toArray(),density:particle.density,pressure:particle.pressure};})}; }
    restore(state) { if(!state||state.version!==1||state.particles.length!==this.particles.length)throw new Error("Unsupported SPH fluid snapshot");this.randomState=state.randomState>>>0;for(var index=0;index<this.particles.length;index++){var particle=this.particles[index],value=state.particles[index];particle.pos.fromArray(value.pos);particle.vel.fromArray(value.vel);particle.force.fromArray(value.force);particle.density=value.density;particle.pressure=value.pressure;}return this; }
    report() { return {particles:this.particles.length,smoothingRadius:this.h,seed:this.seed,stats:Object.assign({},this.stats)}; }
}

export { SPHFluidSimulation };
