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
}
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
export function useFrame(callback: (state: FaoxomFiberState, delta: number) => void): void;
export const FaoxomFiberContext: any;
