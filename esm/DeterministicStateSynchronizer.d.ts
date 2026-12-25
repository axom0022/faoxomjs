export class DeterministicStateSynchronizer {
  constructor(options?: { archive?: any; maximumBytes?: number; maximumSnapshots?: number; maximumPacketBytes?: number; allowStale?: boolean });
  register(name: string, capture: () => any, restore?: (value: any, snapshot: any) => void): this;
  unregister(name: string): boolean;
  capture(tick: number, metadata?: any): any;
  packet(base?: string | any, snapshot?: any): Uint8Array;
  receive(packet: Uint8Array | ArrayBuffer, peer?: any): { applied: boolean; requestFull?: boolean; stale?: boolean; id?: string; tick?: number; metadata?: any; sections?: any; peer?: any };
  restore(snapshot: string | any): any;
  verify(snapshot: string | any, remoteId: string): { local: string; remote: string; matches: boolean };
  report(): any;
  dispose(): this;
}
