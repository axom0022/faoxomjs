var faoxomdeviceclock = function() {
    return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
};

var faoxomdeviceframe = function() {
    return new Promise(function(resolve) {
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(resolve); else setTimeout(resolve, 0);
    });
};

class HardwareTierProfiler {
    constructor(options) {
        options = options || {};
        this.frames = Math.max(3, Number(options.frames || 3) | 0);
        this.lowthreshold = Number(options.lowThreshold || 18);
        this.highthreshold = Number(options.highThreshold || 48);
        this.samples = new Float64Array(this.frames);
        this.result = null;
        this.stats = { profiles: 0, webgl: 0, webgpu: 0, fallback: 0 };
    }
    webgl(renderer) {
        var gl = renderer && (renderer.gl || renderer.context);
        if (!gl || !gl.getParameter) return null;
        var extension = gl.getExtension && gl.getExtension("WEBGL_debug_renderer_info");
        var vendor = extension ? gl.getParameter(extension.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
        var name = extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        return {
            backend: renderer.isWebGL2 ? "webgl2" : "webgl",
            vendor: String(vendor || ""),
            renderer: String(name || ""),
            maxtexturesize: Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0),
            maxcubesize: Number(gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE) || 0),
            maxrenderbuffersize: Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 0),
            maxtextureunits: Number(gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) || 0),
            maxvertextextureunits: Number(gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) || 0),
            maxattributes: Number(gl.getParameter(gl.MAX_VERTEX_ATTRIBS) || 0),
            maxdrawbuffers: renderer.isWebGL2 ? Number(gl.getParameter(gl.MAX_DRAW_BUFFERS) || 0) : 1
        };
    }
    webgpu(renderer) {
        var adapter = renderer && renderer.adapter;
        var device = renderer && renderer.device;
        if (!adapter && !device) return null;
        var limits = adapter && adapter.limits || device && device.limits || {};
        var info = adapter && adapter.info || {};
        return {
            backend: "webgpu",
            vendor: String(info.vendor || ""),
            renderer: String(info.description || info.architecture || ""),
            maxtexturesize: Number(limits.maxTextureDimension2D || 0),
            maxcubesize: Number(limits.maxTextureDimension2D || 0),
            maxrenderbuffersize: Number(limits.maxTextureDimension2D || 0),
            maxtextureunits: Number(limits.maxSampledTexturesPerShaderStage || 0),
            maxvertextextureunits: Number(limits.maxSampledTexturesPerShaderStage || 0),
            maxattributes: Number(limits.maxVertexAttributes || 0),
            maxdrawbuffers: Number(limits.maxColorAttachments || 0)
        };
    }
    async benchmark(renderer, callback) {
        for (var index = 0; index < this.frames; index++) {
            await faoxomdeviceframe();
            var start = faoxomdeviceclock();
            if (callback) await callback(renderer, index); else {
                var gl = renderer && (renderer.gl || renderer.context);
                if (gl && gl.clear) {
                    for (var clearindex = 0; clearindex < 32; clearindex++) gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
                    if (gl.finish) gl.finish();
                } else {
                    var value = 0;
                    for (var computeindex = 0; computeindex < 50000; computeindex++) value += Math.sqrt(computeindex + value % 7);
                    this.fallbackvalue = value;
                }
            }
            this.samples[index] = Math.max(.001, faoxomdeviceclock() - start);
        }
        var total = 0;
        for (var sampleindex = 0; sampleindex < this.frames; sampleindex++) total += this.samples[sampleindex];
        return total / this.frames;
    }
    score(capabilities, benchmarkms) {
        var score = 0;
        score += Math.min(20, capabilities.maxtexturesize / 1024);
        score += Math.min(12, capabilities.maxtextureunits / 2);
        score += Math.min(8, capabilities.maxdrawbuffers * 2);
        score += Math.min(8, capabilities.maxattributes / 2);
        score += Math.max(0, 32 - benchmarkms * 4);
        if (capabilities.backend === "webgpu") score += 12;
        return score;
    }
    async profile(renderer, callback) {
        var capabilities = this.webgpu(renderer) || this.webgl(renderer);
        if (!capabilities) {
            capabilities = { backend: "fallback", vendor: "", renderer: "", maxtexturesize: 0, maxcubesize: 0, maxrenderbuffersize: 0, maxtextureunits: 0, maxvertextextureunits: 0, maxattributes: 0, maxdrawbuffers: 0 };
            this.stats.fallback++;
        } else if (capabilities.backend === "webgpu") this.stats.webgpu++; else this.stats.webgl++;
        var benchmarkms = await this.benchmark(renderer, callback);
        var score = this.score(capabilities, benchmarkms);
        var tier = score < this.lowthreshold ? "low" : score >= this.highthreshold ? "high" : "mid";
        this.result = { tier: tier, score: score, benchmarkMs: benchmarkms, samples: Array.from(this.samples), capabilities: capabilities };
        this.stats.profiles++;
        return this.result;
    }
    report() {
        return { result: this.result, stats: Object.assign({}, this.stats) };
    }
}

class DynamicResolutionScaler {
    constructor(renderer, options) {
        options = options || {};
        this.renderer = renderer || null;
        this.targetfps = Math.max(1, Number(options.targetFps || 60));
        this.targetms = 1000 / this.targetfps;
        this.minimum = Math.max(.1, Number(options.minimum === undefined ? .6 : options.minimum));
        this.maximum = Math.max(this.minimum, Number(options.maximum === undefined ? 1 : options.maximum));
        this.scale = Math.max(this.minimum, Math.min(this.maximum, Number(options.scale === undefined ? this.maximum : options.scale)));
        this.kp = Number(options.kp === undefined ? .035 : options.kp);
        this.ki = Number(options.ki === undefined ? .004 : options.ki);
        this.kd = Number(options.kd === undefined ? .012 : options.kd);
        this.alpha = Math.max(.001, Math.min(1, Number(options.alpha === undefined ? .15 : options.alpha)));
        this.deadband = Math.max(0, Number(options.deadband === undefined ? .03 : options.deadband));
        this.maximumstep = Math.max(.001, Number(options.maximumStep === undefined ? .04 : options.maximumStep));
        this.integrallimit = Math.max(.01, Number(options.integralLimit === undefined ? 4 : options.integralLimit));
        this.interval = Math.max(1, Number(options.interval || 4) | 0);
        this.enabled = options.enabled !== false;
        this.baselinepixelratio = renderer && Number(renderer.pixelRatio || 1) || 1;
        this.frame = 0;
        this.ema = 0;
        this.integral = 0;
        this.previouserror = 0;
        this.onchange = typeof options.onChange === "function" ? options.onChange : null;
        this.stats = { frames: 0, changes: 0, increases: 0, decreases: 0, frameMs: 0, error: 0 };
        this.apply("initial");
    }
    apply(reason) {
        var renderer = this.renderer;
        if (renderer) {
            if (typeof renderer.setResolutionScale === "function") renderer.setResolutionScale(this.scale, reason);
            else if (typeof renderer.setPixelRatio === "function") renderer.setPixelRatio(this.baselinepixelratio * this.scale);
            else renderer.resolutionScale = this.scale;
        }
        if (this.onchange) this.onchange(this.scale, reason, this);
        return this;
    }
    sample(framems, gpums) {
        if (!this.enabled) return this.scale;
        framems = Number(framems);
        gpums = Number(gpums || 0);
        if (!Number.isFinite(framems) || framems <= 0) return this.scale;
        var measured = Math.max(framems, gpums);
        this.ema = this.ema ? this.ema + (measured - this.ema) * this.alpha : measured;
        this.frame++;
        this.stats.frames++;
        this.stats.frameMs = this.ema;
        if (this.frame % this.interval !== 0) return this.scale;
        var error = (this.targetms - this.ema) / this.targetms;
        this.stats.error = error;
        if (Math.abs(error) <= this.deadband) { this.previouserror = error; return this.scale; }
        this.integral = Math.max(-this.integrallimit, Math.min(this.integrallimit, this.integral + error));
        var derivative = error - this.previouserror;
        this.previouserror = error;
        var adjustment = this.kp * error + this.ki * this.integral + this.kd * derivative;
        adjustment = Math.max(-this.maximumstep, Math.min(this.maximumstep, adjustment));
        var previous = this.scale;
        this.scale = Math.max(this.minimum, Math.min(this.maximum, this.scale + adjustment));
        if (Math.abs(this.scale - previous) >= .001) {
            this.stats.changes++;
            if (this.scale > previous) this.stats.increases++; else this.stats.decreases++;
            this.apply(this.scale > previous ? "headroom" : "pressure");
        }
        return this.scale;
    }
    setScale(scale, reason) {
        var previous = this.scale;
        this.scale = Math.max(this.minimum, Math.min(this.maximum, Number(scale)));
        if (this.scale !== previous) this.apply(reason || "manual");
        return this;
    }
    setEnabled(enabled) {
        this.enabled = enabled !== false;
        return this;
    }
    reset() {
        this.ema = 0; this.integral = 0; this.previouserror = 0; this.frame = 0;
        return this;
    }
    report() {
        return { enabled: this.enabled, targetFps: this.targetfps, targetMs: this.targetms, minimum: this.minimum, maximum: this.maximum, scale: this.scale, stats: Object.assign({}, this.stats) };
    }
}

export { DynamicResolutionScaler, HardwareTierProfiler };
