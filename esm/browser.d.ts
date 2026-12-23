export * from "./index.js";
export { BasicMaterial as MeshBasicMaterial } from "./materials.js";
declare const FaoxomJs: typeof import("./index.js") & {
  MeshBasicMaterial: typeof import("./materials.js").BasicMaterial;
};
export default FaoxomJs;
