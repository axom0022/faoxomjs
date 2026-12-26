import { LiveSceneCollaboration } from "./LiveSceneCollaboration.js";
export interface CollaborationTransport { send(packet: any): void; subscribe(listener: (packet: any) => void): (() => void); close?(): void; }
export class CollaborationTransportHub {
  constructor(collaboration: LiveSceneCollaboration, options?: { room?: string; maximumSeen?: number; enabled?: boolean });
  static broadcast(name: string): CollaborationTransport;
  static dataChannel(channel: any): CollaborationTransport;
  attach(transport: CollaborationTransport): this;
  detach(): this;
  send(type: string, payload: any): false | any;
  operation(type: string, id: string | number, path?: string, value?: any): any;
  operations(operations: any[]): number;
  updatePresence(presence?: any): any;
  sendSnapshot(): any;
  receive(packet: any): boolean;
  subscribe(listener: (packet: any) => void): () => void;
  prunePresence(maximumAge?: number, now?: number): number;
  report(): any;
  dispose(): this;
}
