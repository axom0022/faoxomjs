class IndirectLightingContext {
    constructor(options) { options = options || {}; this.diffuse = options.diffuse || null; this.specular = options.specular || null; this.fallback = options.fallback || [ 0, 0, 0 ]; this.version = 0; }
    setDiffuse(provider) { this.diffuse = provider; this.version++; return this; }
    setSpecular(provider) { this.specular = provider; this.version++; return this; }
    evaluateDiffuse(state, target) { return this._evaluate(this.diffuse, state, target); }
    evaluateSpecular(state, target) { return this._evaluate(this.specular, state, target); }
    _evaluate(provider, state, target) {
        target = target || [ 0, 0, 0 ]; var value = typeof provider === "function" ? provider(state) : provider && typeof provider.evaluate === "function" ? provider.evaluate(state) : provider || this.fallback;
        target[0] = Number(value[0] === undefined ? value.r : value[0]) || 0; target[1] = Number(value[1] === undefined ? value.g : value[1]) || 0; target[2] = Number(value[2] === undefined ? value.b : value[2]) || 0; return target;
    }
    static wgslBindings(group, diffuseBinding, specularBinding) { group = group === undefined ? 3 : group; diffuseBinding = diffuseBinding === undefined ? 0 : diffuseBinding; specularBinding = specularBinding === undefined ? 1 : specularBinding; return "@group(" + group + ") @binding(" + diffuseBinding + ") var indirectDiffuseTexture: texture_cube<f32>; @group(" + group + ") @binding(" + specularBinding + ") var indirectSpecularTexture: texture_cube<f32>;"; }
}

export { IndirectLightingContext };
