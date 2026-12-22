function saturate(value) { return Math.max(0, Math.min(1, Number(value) || 0)); }

class PhysicalLightingModel {
    static multiBounceAO(visibility, albedo, target) {
        visibility = saturate(visibility); target = target || [ 0, 0, 0 ];
        for (var index = 0; index < 3; index++) {
            var color = saturate(albedo[index] === undefined ? albedo[index === 0 ? "r" : index === 1 ? "g" : "b"] : albedo[index]);
            var a = 2.0404 * color - .3324, b = -4.7951 * color + .6417, c = 2.7552 * color + .6903;
            target[index] = Math.max(visibility, ((visibility * a + b) * visibility + c) * visibility);
        }
        return target;
    }
    static specularOcclusion(normalView, visibility, roughness) { return saturate(Math.pow(Math.max(0, Number(normalView) || 0) + saturate(visibility), Math.pow(2, -16 * saturate(roughness) - 1)) - 1 + saturate(visibility)); }
    static energyCompensation(fresnel, roughness, target) {
        target = target || [ 0, 0, 0 ]; var loss = .04 + .96 * saturate(roughness) * saturate(roughness);
        for (var index = 0; index < 3; index++) { var value = saturate(fresnel[index] === undefined ? fresnel[index === 0 ? "r" : index === 1 ? "g" : "b"] : fresnel[index]); target[index] = 1 + value * (1 / Math.max(.04, 1 - loss * value) - 1); }
        return target;
    }
    static wgsl() { return "fn multiBounceAO(visibility: f32, albedo: vec3<f32>) -> vec3<f32> { let a = 2.0404 * albedo - vec3<f32>(0.3324); let b = -4.7951 * albedo + vec3<f32>(0.6417); let c = 2.7552 * albedo + vec3<f32>(0.6903); return max(vec3<f32>(visibility), ((visibility * a + b) * visibility + c) * visibility); } fn specularOcclusion(normalView: f32, visibility: f32, roughness: f32) -> f32 { return clamp(pow(max(normalView + visibility, 0.0), exp2(-16.0 * roughness - 1.0)) - 1.0 + visibility, 0.0, 1.0); } fn energyCompensation(fresnel: vec3<f32>, roughness: f32) -> vec3<f32> { let loss = 0.04 + 0.96 * roughness * roughness; return vec3<f32>(1.0) + fresnel * (vec3<f32>(1.0) / max(vec3<f32>(0.04), vec3<f32>(1.0) - loss * fresnel) - vec3<f32>(1.0)); }"; }
    static glsl() { return "vec3 multiBounceAO(float visibility, vec3 albedo) { vec3 a = 2.0404 * albedo - 0.3324; vec3 b = -4.7951 * albedo + 0.6417; vec3 c = 2.7552 * albedo + 0.6903; return max(vec3(visibility), ((visibility * a + b) * visibility + c) * visibility); } float specularOcclusion(float normalView, float visibility, float roughness) { return clamp(pow(max(normalView + visibility, 0.0), exp2(-16.0 * roughness - 1.0)) - 1.0 + visibility, 0.0, 1.0); } vec3 energyCompensation(vec3 fresnel, float roughness) { float loss = 0.04 + 0.96 * roughness * roughness; return vec3(1.0) + fresnel * (vec3(1.0) / max(vec3(0.04), vec3(1.0) - loss * fresnel) - vec3(1.0)); }"; }
}

export { PhysicalLightingModel };
