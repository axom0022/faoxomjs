import { WebGLRenderer } from "./WebGLRenderer.js";
import { WebGPURenderer } from "./WebGPURenderer.js";

const DEFAULT_FEATURE_TIERS = Object.freeze({
    cpu: Object.freeze({ compute: false, indirect: false, hiz: false, temporal: false, compressedTextures: false, dynamicResolution: false }),
    low: Object.freeze({ compute: false, indirect: false, hiz: false, temporal: false, compressedTextures: true, dynamicResolution: true }),
    mid: Object.freeze({ compute: true, indirect: true, hiz: true, temporal: true, compressedTextures: true, dynamicResolution: true }),
    high: Object.freeze({ compute: true, indirect: true, hiz: true, temporal: true, compressedTextures: true, dynamicResolution: true, rayQueries: true })
});

class CPURendererFallback {
    constructor(options) { this.canvas = options && options.canvas || null; this.backend = "cpu"; this.initialized = true; this.commands = []; this.info = { render: { calls: 0, triangles: 0, frame: 0 } }; }
    render(scene, camera) { this.commands.push({ scene: scene, camera: camera }); this.info.render.frame++; return this; }
    resize(width, height) { this.width = width; this.height = height; return this; }
    dispose() { this.commands.length = 0; }
}

class BackendFeatureFactory {
    constructor(options) {
        options = options || {};
        this.policy = options.policy || [];
        this.featureTiers = Object.assign({}, DEFAULT_FEATURE_TIERS, options.featureTiers);
        this.webgpu = options.WebGPURenderer || WebGPURenderer;
        this.webgl = options.WebGLRenderer || WebGLRenderer;
        this.cpu = options.CPURenderer || CPURendererFallback;
        this.attempts = [];
    }
    driverAction(info) {
        var text = ((info.vendor || "") + " " + (info.renderer || "") + " " + (info.userAgent || "")).toLowerCase();
        for (var index = 0; index < this.policy.length; index++) {
            var rule = this.policy[index], matches = rule.match instanceof RegExp ? rule.match.test(text) : text.indexOf(String(rule.match || "").toLowerCase()) !== -1;
            if (matches) return { action: rule.action || "degrade", tier: rule.tier, disable: (rule.disable || []).slice(), reason: rule.reason || "driver-policy" };
        }
        return { action: "allow", disable: [] };
    }
    webglInfo(renderer) {
        var gl = renderer && renderer.gl, extension = gl && gl.getExtension && gl.getExtension("WEBGL_debug_renderer_info");
        return { vendor: gl && gl.getParameter ? String(gl.getParameter(extension ? extension.UNMASKED_VENDOR_WEBGL : gl.VENDOR) || "") : "", renderer: gl && gl.getParameter ? String(gl.getParameter(extension ? extension.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || "") : "", userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "" };
    }
    profile(backend, renderer, action) {
        var tier = action.tier || (backend === "webgpu" ? "high" : backend === "webgl2" ? "mid" : backend === "webgl" ? "low" : "cpu");
        var features = Object.assign({}, this.featureTiers[tier] || this.featureTiers.cpu);
        for (var index = 0; index < action.disable.length; index++) features[action.disable[index]] = false;
        return { backend: backend, tier: tier, features: features, policy: action, renderer: renderer };
    }
    async create(options) {
        options = options || {}; this.attempts.length = 0;
        var order = options.order || [ "webgpu", "webgl2", "webgl", "cpu" ], lastError = null;
        for (var index = 0; index < order.length; index++) {
            var backend = order[index];
            try {
                var renderer, action;
                if (backend === "webgpu") {
                    if (typeof navigator === "undefined" || !navigator.gpu) throw new Error("WebGPU unavailable");
                    renderer = new this.webgpu(options); await renderer.init();
                    var adapterInfo = renderer.adapter && renderer.adapter.info || {};
                    action = this.driverAction({ vendor: adapterInfo.vendor, renderer: adapterInfo.description || adapterInfo.architecture, userAgent: navigator.userAgent });
                } else if (backend === "webgl2" || backend === "webgl") {
                    renderer = new this.webgl(Object.assign({}, options, { forceWebGL1: backend === "webgl" }));
                    if (!renderer.gl || backend === "webgl2" && !renderer.isWebGL2) { if (renderer.dispose) renderer.dispose(); throw new Error(backend + " unavailable"); }
                    action = this.driverAction(this.webglInfo(renderer));
                } else renderer = new this.cpu(options), action = this.driverAction({});
                if (action.action === "deny") { if (renderer.dispose) renderer.dispose(); throw new Error(action.reason || "backend denied by driver policy"); }
                var result = this.profile(backend, renderer, action); this.attempts.push({ backend: backend, ok: true }); return result;
            } catch (error) { lastError = error; this.attempts.push({ backend: backend, ok: false, error: String(error && error.message || error) }); }
        }
        throw lastError || new Error("No rendering backend is available");
    }
    report() { return { attempts: this.attempts.slice(), policyRules: this.policy.length }; }
}

export { BackendFeatureFactory, CPURendererFallback, DEFAULT_FEATURE_TIERS };
