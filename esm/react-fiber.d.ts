export interface FaoxomFiberState {
  engine: any;
  renderer: any;
  scene: any;
  camera: any;
  clock?: number;
  size?: { width: number; height: number };
}
export interface FaoxomObjectProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  visible?: boolean;
  name?: string;
  castShadow?: boolean;
  receiveShadow?: boolean;
  userData?: any;
  objectRef?: any;
  dispose?: boolean;
  children?: any;
  onPointerDown?: (event: FaoxomPointerEvent) => void;
  onPointerDownCapture?: (event: FaoxomPointerEvent) => void;
  onPointerUp?: (event: FaoxomPointerEvent) => void;
  onPointerMove?: (event: FaoxomPointerEvent) => void;
  onPointerEnter?: (event: FaoxomPointerEvent) => void;
  onPointerLeave?: (event: FaoxomPointerEvent) => void;
  onClick?: (event: FaoxomPointerEvent) => void;
  onClickCapture?: (event: FaoxomPointerEvent) => void;
  onDoubleClick?: (event: FaoxomPointerEvent) => void;
  onWheel?: (event: FaoxomPointerEvent) => void;
  onContextMenu?: (event: FaoxomPointerEvent) => void;
}
export interface FaoxomPointerEvent { type: string; target: any; currentTarget: any; nativeEvent: any; stopped: boolean; stopPropagation(): void; setPointerCapture(pointerId: number): void; releasePointerCapture(pointerId: number): void; }
export function FaoxomCanvas(props: { options?: any; autoStart?: boolean; onCreated?: (engine: any) => void; className?: string; style?: any; width?: number; height?: number; role?: string; "aria-label"?: string; children?: any }): any;
export { FaoxomCanvas as Canvas };
export function Group(props: FaoxomObjectProps): any;
export function Mesh(props: FaoxomObjectProps & { geometry?: any; material?: any; color?: any }): any;
export function PerspectiveCamera(props: FaoxomObjectProps & { fov?: number; aspect?: number; near?: number; far?: number; makeDefault?: boolean }): any;
export function AmbientLight(props: FaoxomObjectProps & { color?: any; intensity?: number }): any;
export function DirectionalLight(props: FaoxomObjectProps & { color?: any; intensity?: number }): any;
export function PointLight(props: FaoxomObjectProps & { color?: any; intensity?: number }): any;
export function useThree(): FaoxomFiberState;
export function useFaoxom(): any;
export function Portal(props: { target: any; children?: any }): any;
export function preloadAsset(loader: { load(url: string, type?: string, options?: any): Promise<any> }, url: string, type?: string, options?: any): Promise<any>;
export function clearAssetCache(url?: string, type?: string): void;
export function useAsset(loader: { load(url: string, type?: string, options?: any): Promise<any> }, url: string, type?: string, options?: any): any;
export function dispatchFiberEvent(object: any, type: string, nativeEvent?: any): boolean;
export function useFrame(callback: (state: FaoxomFiberState, delta: number) => void, priority?: number): void;
export const FaoxomFiberContext: any;
