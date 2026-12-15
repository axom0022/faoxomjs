import * as esm from "./esm/index.js";

export * from "./esm/index.js";

declare const FXOMJS: typeof esm;
export { FXOMJS };
export default FXOMJS;
