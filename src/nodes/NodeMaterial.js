import { Material } from "../materials/index.js";

import { compileNodeMaterial } from "./faoxomtslcodegen.js";

const MATERIAL_SURFACE_KEYS = [ "baseColor", "roughness", "metalness", "normal", "emission", "opacity", "transmission", "ior", "subsurface", "clearcoat", "sheen", "anisotropy" ];
const MATERIAL_COLOR_SPACES = new Set([ "linear-srgb", "srgb", "acescg", "xyz-d65", "display-p3", "rec2020" ]);
function materialFinite(value) { return typeof value === "number" ? Number.isFinite(value) : Array.isArray(value) || ArrayBuffer.isView(value) ? Array.from(value).every(Number.isFinite) : typeof value === "string" || value === null; }
function materialClone(value) { if (value === undefined) return undefined; return JSON.parse(JSON.stringify(value)); }

class MaterialGraphContract {
    constructor(options) { options = options || {}; this.surface = Object.assign({}, options.surface); this.volume = Object.assign({}, options.volume); this.hair = Object.assign({}, options.hair); this.aovs = Object.assign({}, options.aovs); this.spectral = options.spectral ? materialClone(options.spectral) : null; this.colorManagement = Object.assign({ inputSpace: "srgb", workingSpace: "acescg", outputSpace: "srgb", view: "standard" }, options.colorManagement); this.metadata = Object.assign({}, options.metadata); var report = this.validate(); if (!report.valid && options.strict !== false) throw new Error("Invalid material graph contract: " + report.errors.join("; ")); }
    validate() { var errors = [], warnings = [], unknown = Object.keys(this.surface).filter(key => !MATERIAL_SURFACE_KEYS.includes(key)); if (unknown.length) errors.push("Unknown surface outputs: " + unknown.join(", ")); for (var section of [ [ "surface", this.surface ], [ "volume", this.volume ], [ "hair", this.hair ] ]) for (var entry of Object.entries(section[1])) if (!materialFinite(entry[1])) errors.push(section[0] + " output " + entry[0] + " must be finite, textual, or null"); var aovNames = Object.keys(this.aovs); for (var name of aovNames) { if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name)) errors.push("Invalid AOV name " + name); if (!materialFinite(this.aovs[name])) errors.push("AOV " + name + " must be finite, textual, or null"); } if (this.spectral) { var wavelengths = this.spectral.wavelengths, values = this.spectral.values; if (!Array.isArray(wavelengths) || !Array.isArray(values) || wavelengths.length < 2 || wavelengths.length !== values.length) errors.push("Spectral contract requires equally sized wavelength and value arrays"); else { for (var index = 0; index < wavelengths.length; index++) { if (!Number.isFinite(wavelengths[index]) || !Number.isFinite(values[index])) errors.push("Spectral samples must be finite"); if (index && wavelengths[index] <= wavelengths[index - 1]) errors.push("Spectral wavelengths must be strictly increasing"); } if (wavelengths[0] < 360 || wavelengths[wavelengths.length - 1] > 830) warnings.push("Spectral samples extend beyond the certified visible range"); } } for (var key of [ "inputSpace", "workingSpace", "outputSpace" ]) if (!MATERIAL_COLOR_SPACES.has(this.colorManagement[key])) errors.push("Unsupported color space " + this.colorManagement[key]); return { valid: !errors.length, errors, warnings, surfaceOutputs: Object.keys(this.surface).sort(), volumeOutputs: Object.keys(this.volume).sort(), hairOutputs: Object.keys(this.hair).sort(), aovs: aovNames.sort(), spectralSamples: this.spectral && Array.isArray(this.spectral.wavelengths) ? this.spectral.wavelengths.length : 0, colorManagement: Object.assign({}, this.colorManagement) }; }
    toJSON() { return { format: "faoxom-material-graph-contract-1", surface: materialClone(this.surface), volume: materialClone(this.volume), hair: materialClone(this.hair), aovs: materialClone(this.aovs), spectral: materialClone(this.spectral), colorManagement: materialClone(this.colorManagement), metadata: materialClone(this.metadata) }; }
    static fromJSON(data) { if (!data || data.format !== "faoxom-material-graph-contract-1") throw new Error("Unsupported material graph contract"); return new MaterialGraphContract(data); }
}

class NodeMaterial extends Material {
    constructor(options) {
        super(options);
        this.type = "NodeMaterial";
        options = options || {};
        this.colorNode = options.colorNode || null;
        this.roughnessNode = options.roughnessNode || null;
        this.metalnessNode = options.metalnessNode || null;
        this.normalNode = options.normalNode || null;
        this.emissiveNode = options.emissiveNode || null;
        this.opacityNode = options.opacityNode || null;
        this.positionNode = options.positionNode || null;
        this.backend = options.backend || "glsl";
        this.contract = options.contract instanceof MaterialGraphContract ? options.contract : new MaterialGraphContract(options.contract || { strict: false });
        this.shaderCache = new Map;
    }
    compileShader(options) {
        options = typeof options === "string" ? { backend: options } : options || {};
        var backend = options.backend || this.backend, cacheable = options.cache === true && !options.scope, key = backend + ":" + (options.variant || "default");
        if (cacheable && this.shaderCache.has(key)) return this.shaderCache.get(key);
        var compiled = compileNodeMaterial(this, backend, options);
        compiled.contract = this.contract.validate();
        if (cacheable) this.shaderCache.set(key, compiled);
        return compiled;
    }
    invalidateShaders() { this.shaderCache.clear(); return this; }
    compileGlsl(options) { options = options || {}; options.backend = "glsl"; return this.compileShader(options); }
    compileWgsl(options) { options = options || {}; options.backend = "wgsl"; return this.compileShader(options); }
    backendShaders(out) { out = out || {}; out.glsl = this.compileGlsl(); out.wgsl = this.compileWgsl(); return out; }
}

export { MaterialGraphContract, NodeMaterial };
