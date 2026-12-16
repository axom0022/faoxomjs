import * as Engine from "./index.js";

const FXOMJS = Object.assign({}, Engine);

if (typeof globalThis !== "undefined") globalThis.FXOMJS = FXOMJS;

export { FXOMJS };

export default FXOMJS;
