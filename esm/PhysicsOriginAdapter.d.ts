export class PhysicsOriginAdapter {
    constructor(world: any, options?: { scale?: number });
    shiftOrigin(shift: { x: number; y: number; z: number }): { x: number; y: number; z: number };
    report(): { shifts: number; scale: number };
}
