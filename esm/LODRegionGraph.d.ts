export interface LODRegionSelection<T = unknown> { regionId: unknown; previous: unknown; current: unknown; progress: number; payload: T; projectedPixels: number }
export class LODRegionGraph<T = unknown> {
  transitionFrames: number;
  constructor(options?: { transitionFrames?: number });
  addNode(id: unknown, options?: { minimumPixels?: number; payload?: T; children?: unknown[] }): this;
  connect(parentId: unknown, childId: unknown): this;
  setRegion(regionId: unknown, rootId: unknown): this;
  validate(): true;
  select(regionId: unknown, projectedPixels: number, frame?: number): LODRegionSelection<T>;
  serialize(): any;
  restore(state: any): this;
}
