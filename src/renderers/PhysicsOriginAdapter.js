class PhysicsOriginAdapter {
    constructor(world, options) { options = options || {}; if (!world) throw new Error("PhysicsOriginAdapter requires a physics world"); this.world = world; this.scale = Number(options.scale === undefined ? 1 : options.scale); this.shifts = 0; }
    shiftOrigin(shift) {
        var scaled = { x: shift.x * this.scale, y: shift.y * this.scale, z: shift.z * this.scale };
        if (typeof this.world.shiftOrigin === "function") this.world.shiftOrigin(scaled); else if (typeof this.world.applyOriginShift === "function") this.world.applyOriginShift(scaled); else if (typeof this.world.translateBodies === "function") this.world.translateBodies({ x: -scaled.x, y: -scaled.y, z: -scaled.z }); else throw new Error("Physics world does not support origin shifting");
        this.shifts++; return scaled;
    }
    report() { return { shifts: this.shifts, scale: this.scale }; }
}

export { PhysicsOriginAdapter };
