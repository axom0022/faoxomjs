import { faoxomgpureadbuffer } from "../core/index.js";


function faoxomparticlecomputeshader(flowEnabled) {
    var flowBindings = flowEnabled ? `
            struct FlowParams { bounds: vec4<f32>, control: vec4<f32>, dimensions: vec4<f32> };
            @group(0) @binding(2) var flowTexture : texture_2d<f32>;
            @group(0) @binding(3) var<uniform> flowParams : FlowParams;
            fn sampleFlow(position: vec3<f32>) -> vec3<f32> {
                var coordinate = select(position.xz, position.xy, flowParams.control.y > 0.5);
                var uv = (coordinate - flowParams.bounds.xy) / max(flowParams.bounds.zw - flowParams.bounds.xy, vec2<f32>(0.000001));
                if (flowParams.control.z > 0.5) { uv = fract(uv); } else { uv = clamp(uv, vec2<f32>(0.0), vec2<f32>(1.0)); }
                let grid = uv * (flowParams.dimensions.xy - vec2<f32>(1.0));
                let p0 = vec2<i32>(floor(grid));
                let p1 = min(p0 + vec2<i32>(1), vec2<i32>(flowParams.dimensions.xy) - vec2<i32>(1));
                let f = fract(grid);
                let a = mix(textureLoad(flowTexture, p0, 0), textureLoad(flowTexture, vec2<i32>(p1.x, p0.y), 0), f.x);
                let b = mix(textureLoad(flowTexture, vec2<i32>(p0.x, p1.y), 0), textureLoad(flowTexture, p1, 0), f.x);
                let value = mix(a, b, f.y).xyz * flowParams.control.x;
                return select(vec3<f32>(value.x, value.z, value.y), value, flowParams.control.y > 0.5);
            }` : "";
    var flowStep = flowEnabled ? `
                let flow = sampleFlow(p.pos);
                if (flowParams.control.w < 0.5) { p.vel = p.vel + flow * params.deltaTime; }
                else if (flowParams.control.w < 1.5) { p.vel = flow; }
                else { p.vel = mix(p.vel, flow, clamp(params.deltaTime, 0.0, 1.0)); }` : "";
    return `
            struct Particle { pos: vec3<f32>, life: f32, vel: vec3<f32>, size: f32 };
            struct Params { deltaTime: f32, maxParticles: f32, respawnLife: f32, gravity: f32 };
            @group(0) @binding(0) var<storage, read_write> particles : array<Particle>;
            @group(0) @binding(1) var<uniform> params : Params;${flowBindings}
            @compute @workgroup_size(64)
            fn main(@builtin(global_invocation_id) id : vec3<u32>) {
                let idx = id.x;
                if (idx >= u32(params.maxParticles)) { return; }
                var p = particles[idx];${flowStep}
                p.vel.y = p.vel.y - params.gravity * params.deltaTime;
                p.pos = p.pos + p.vel * params.deltaTime;
                p.life = p.life - params.deltaTime;
                if (p.life <= 0.0) { p.life = params.respawnLife; p.pos = vec3<f32>(0.0); }
                particles[idx] = p;
            }`;
}

class GPUParticleComputeSystem {
    constructor(zahpa, zahpb) {
        this.device = zahpa;
        this.maxParticles = zahpb || 65536;
        this.particleBuffer = null;
        this.paramsBuffer = null;
        this.pipeline = null;
        this.bindGroup = null;
        this.particleCount = 0;
        this.stride = 8;
        this._paramsData = new Float32Array(4);
        this.flowMap = null;
        this.flowMode = "acceleration";
        this.flowTexture = null;
        this.flowParamsBuffer = null;
        this._flowParamsData = new Float32Array(12);
        this.computeShader = faoxomparticlecomputeshader(false);
    }
    setFlowMap(zahpa, zahpb) {
        this.flowMap = zahpa || null;
        this.flowMode = zahpb && zahpb.mode || "acceleration";
        this.computeShader = faoxomparticlecomputeshader(!!this.flowMap);
        this.pipeline = null;
        this.bindGroup = null;
        if (this.flowTexture && this.flowTexture.destroy) this.flowTexture.destroy();
        if (this.flowParamsBuffer && this.flowParamsBuffer.destroy) this.flowParamsBuffer.destroy();
        this.flowTexture = null;
        this.flowParamsBuffer = null;
        if (this.flowMap) {
            var zahpc = this.flowMap.width * this.flowMap.height;
            this._flowTextureData = new Float32Array(zahpc * 4);
            for (var zahpd = 0; zahpd < zahpc; zahpd++) {
                for (var zahpe = 0; zahpe < 2; zahpe++) {
                    var zahpf = this.flowMap.data[zahpd * this.flowMap.channels + zahpe] || 0;
                    this._flowTextureData[zahpd * 4 + zahpe] = this.flowMap.encoding === "unorm" ? zahpf / 255 * 2 - 1 : zahpf;
                }
                if (this.flowMap.verticalChannel >= 0 && this.flowMap.verticalChannel < this.flowMap.channels) {
                    var zahpg = this.flowMap.data[zahpd * this.flowMap.channels + this.flowMap.verticalChannel] || 0;
                    this._flowTextureData[zahpd * 4 + 2] = this.flowMap.encoding === "unorm" ? zahpg / 255 * 2 - 1 : zahpg;
                }
            }
        }
        return this;
    }
    init() {
        if (!this.device || !this.device.createBuffer) return this;
        var zahpusage = globalThis.GPUBufferUsage || { COPY_SRC: 4, COPY_DST: 8, UNIFORM: 64, STORAGE: 128 };
        var zahptusage = globalThis.GPUTextureUsage || { COPY_DST: 2, TEXTURE_BINDING: 4 };
        if (!this.particleBuffer) this.particleBuffer = this.device.createBuffer({
            size: this.maxParticles * this.stride * 4 + 15 & ~15,
            usage: zahpusage.STORAGE | zahpusage.COPY_DST | zahpusage.COPY_SRC
        });
        if (!this.paramsBuffer) this.paramsBuffer = this.device.createBuffer({
            size: 16,
            usage: zahpusage.UNIFORM | zahpusage.COPY_DST
        });
        if (this.flowMap) {
            this.flowTexture = this.device.createTexture({ size: { width: this.flowMap.width, height: this.flowMap.height, depthOrArrayLayers: 1 }, format: "rgba32float", usage: zahptusage.COPY_DST | zahptusage.TEXTURE_BINDING });
            var zahprow = this.flowMap.width * 16;
            var zahppadded = Math.ceil(zahprow / 256) * 256;
            var zahpbytes = new Uint8Array(zahppadded * this.flowMap.height);
            var zahpsource = new Uint8Array(this._flowTextureData.buffer);
            for (var zahpy = 0; zahpy < this.flowMap.height; zahpy++) zahpbytes.set(zahpsource.subarray(zahpy * zahprow, (zahpy + 1) * zahprow), zahpy * zahppadded);
            this.device.queue.writeTexture({ texture: this.flowTexture }, zahpbytes, { bytesPerRow: zahppadded, rowsPerImage: this.flowMap.height }, { width: this.flowMap.width, height: this.flowMap.height, depthOrArrayLayers: 1 });
            this.flowParamsBuffer = this.device.createBuffer({ size: 48, usage: zahpusage.UNIFORM | zahpusage.COPY_DST });
        }
        var zahpa = this.device.createShaderModule({
            code: this.computeShader
        });
        this.pipeline = this.device.createComputePipeline({
            layout: "auto",
            compute: {
                module: zahpa,
                entryPoint: "main"
            }
        });
        var zahpentries = [ {
            binding: 0,
            resource: { buffer: this.particleBuffer }
        }, {
            binding: 1,
            resource: { buffer: this.paramsBuffer }
        } ];
        if (this.flowMap) {
            zahpentries.push({ binding: 2, resource: this.flowTexture.createView() });
            zahpentries.push({ binding: 3, resource: { buffer: this.flowParamsBuffer } });
        }
        this.bindGroup = this.device.createBindGroup({ layout: this.pipeline.getBindGroupLayout(0), entries: zahpentries });
        return this;
    }
    seed(zahpa, zahpb) {
        if (!this.pipeline) this.init();
        zahpa = Math.min(zahpa || this.maxParticles, this.maxParticles);
        var zahpc = new Float32Array(zahpa * this.stride);
        for (var zahpd = 0; zahpd < zahpa; zahpd++) {
            var zahpe = zahpb && zahpb[zahpd];
            if (zahpe) {
                zahpc[zahpd * 8] = zahpe.position ? zahpe.position[0] : zahpe[0] || 0;
                zahpc[zahpd * 8 + 1] = zahpe.position ? zahpe.position[1] : zahpe[1] || 0;
                zahpc[zahpd * 8 + 2] = zahpe.position ? zahpe.position[2] : zahpe[2] || 0;
                zahpc[zahpd * 8 + 3] = zahpe.life !== undefined ? zahpe.life : zahpe[3] !== undefined ? zahpe[3] : 1;
                zahpc[zahpd * 8 + 4] = zahpe.velocity ? zahpe.velocity[0] : zahpe[4] || 0;
                zahpc[zahpd * 8 + 5] = zahpe.velocity ? zahpe.velocity[1] : zahpe[5] || 0;
                zahpc[zahpd * 8 + 6] = zahpe.velocity ? zahpe.velocity[2] : zahpe[6] || 0;
                zahpc[zahpd * 8 + 7] = zahpe.size !== undefined ? zahpe.size : zahpe[7] !== undefined ? zahpe[7] : 1;
            } else {
                zahpc[zahpd * 8 + 3] = 1;
                zahpc[zahpd * 8 + 7] = 1;
            }
        }
        this.device.queue.writeBuffer(this.particleBuffer, 0, zahpc);
        this.particleCount = zahpa;
        return this;
    }
    update(zahpa, zahpb) {
        if (!this.pipeline) this.init();
        zahpb = zahpb || {};
        var zahpc = zahpb.gravity === undefined ? 0 : zahpb.gravity;
        var zahpd = zahpb.respawnLife === undefined ? 2 : zahpb.respawnLife;
        this._paramsData[0] = zahpa;
        this._paramsData[1] = this.particleCount || this.maxParticles;
        this._paramsData[2] = zahpd;
        this._paramsData[3] = zahpc;
        this.device.queue.writeBuffer(this.paramsBuffer, 0, this._paramsData);
        if (this.flowMap) {
            var zahpflow = this._flowParamsData;
            zahpflow[0] = this.flowMap.boundsMin.x; zahpflow[1] = this.flowMap.boundsMin.y; zahpflow[2] = this.flowMap.boundsMax.x; zahpflow[3] = this.flowMap.boundsMax.y;
            zahpflow[4] = this.flowMap.strength; zahpflow[5] = this.flowMap.axis === "xy" ? 1 : 0; zahpflow[6] = this.flowMap.wrap === "repeat" ? 1 : 0; zahpflow[7] = this.flowMode === "velocity" ? 1 : this.flowMode === "blend" ? 2 : 0;
            zahpflow[8] = this.flowMap.width; zahpflow[9] = this.flowMap.height; zahpflow[10] = 0; zahpflow[11] = 0;
            this.device.queue.writeBuffer(this.flowParamsBuffer, 0, zahpflow);
        }
        var zahpe = this.device.createCommandEncoder();
        var zahpf = zahpe.beginComputePass();
        zahpf.setPipeline(this.pipeline);
        zahpf.setBindGroup(0, this.bindGroup);
        zahpf.dispatchWorkgroups(Math.max(1, Math.ceil((this.particleCount || this.maxParticles) / 64)));
        zahpf.end();
        this.device.queue.submit([ zahpe.finish() ]);
        return this;
    }
    dispose() {
        if (this.particleBuffer && this.particleBuffer.destroy) this.particleBuffer.destroy();
        if (this.paramsBuffer && this.paramsBuffer.destroy) this.paramsBuffer.destroy();
        if (this.flowParamsBuffer && this.flowParamsBuffer.destroy) this.flowParamsBuffer.destroy();
        if (this.flowTexture && this.flowTexture.destroy) this.flowTexture.destroy();
        this.particleBuffer = this.paramsBuffer = this.flowParamsBuffer = this.flowTexture = null;
        this.pipeline = this.bindGroup = null;
        return this;
    }
    readParticles() {
        return faoxomgpureadbuffer(this.device, this.particleBuffer, (this.particleCount || this.maxParticles) * this.stride * 4);
    }
    getPositions() {
        return this.readParticles().then(function(zahpa) {
            return new Float32Array(zahpa);
        });
    }
    applyToAttribute(zahpa) {
        return this.readParticles().then(function(zahpb) {
            var zahpc = new Float32Array(zahpb);
            var zahpd = zahpa.array;
            var zahpe = Math.min(zahpd.length / 3, zahpc.length / 8);
            for (var zahpf = 0; zahpf < zahpe; zahpf++) {
                zahpd[zahpf * 3] = zahpc[zahpf * 8];
                zahpd[zahpf * 3 + 1] = zahpc[zahpf * 8 + 1];
                zahpd[zahpf * 3 + 2] = zahpc[zahpf * 8 + 2];
            }
            zahpa.needsUpdate = true;
            return zahpa;
        });
    }
}

export { GPUParticleComputeSystem };
