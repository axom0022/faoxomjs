export class FixedStepScheduler {
    constructor(options?: { step?: number; maximumSubsteps?: number; maximumDelta?: number });
    step: number;
    maximumSubsteps: number;
    accumulator: number;
    time: number;
    frame: number;
    droppedTime: number;
    add(system: any, priority?: number): this;
    remove(system: any): this;
    update(delta: number, context?: any): { frame: number; time: number; substeps: number; alpha: number; droppedTime: number };
    reset(): this;
}
