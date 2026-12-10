import { Color, Vector3 } from "../math/index.js";
import { PhysicalMaterial } from "./PhysicalMaterial.js";

const OPENPBR_VERSION = "1.0";
const clamp01 = value => Math.max(0, Math.min(1, Number.isFinite(Number(value)) ? Number(value) : 0));
const copyColor = (target, value) => {
    if (value === undefined) return target;
    if (value && Number.isFinite(value.r) && Number.isFinite(value.g) && Number.isFinite(value.b)) return target.copy(value);
    if (Array.isArray(value) || ArrayBuffer.isView(value)) return target.setRGB(Number(value[0]), Number(value[1]), Number(value[2]), "srgb-linear");
    return target.set(value);
};

class OpenPBRMaterial extends PhysicalMaterial {
    constructor(parameters = {}) {
        super();
        this.type = "OpenPBRMaterial";
        this.isOpenPBRMaterial = true;
        this.openPBRVersion = OPENPBR_VERSION;
        this.baseWeight = 1;
        this.diffuseRoughness = 0;
        this.coatWeight = 0;
        this.coatColor = new Color(1, 1, 1);
        this.coatIOR = 1.5;
        this.coatDarkening = 1;
        this.fuzzWeight = 0;
        this.fuzzColor = new Color(1, 1, 1);
        this.fuzzRoughness = .5;
        this.transmissionColor = new Color(1, 1, 1);
        this.transmissionScatterColor = new Color(0, 0, 0);
        this.transmissionScatterAnisotropy = 0;
        this.subsurfaceRadiusScale = 1;
        this.subsurfaceAnisotropy = 0;
        this.thinFilmWeight = 0;
        this.thinFilmThickness = 0;
        this.thinFilmIOR = 1.5;
        this.emissionLuminance = 0;
        this.openPBRTextures = Object.create(null);
        this.openPBRExtras = Object.create(null);
        this.setOpenPBR(parameters);
    }
    setOpenPBR(parameters = {}) {
        const version = String(parameters.version || parameters.openPBRVersion || OPENPBR_VERSION);
        if (version !== OPENPBR_VERSION) throw new RangeError("Unsupported OpenPBR version " + version + "; supported: " + OPENPBR_VERSION);
        this.openPBRVersion = version;
        copyColor(this.color, parameters.base_color ?? parameters.baseColor ?? parameters.color);
        this.baseWeight = clamp01(parameters.base_weight ?? parameters.baseWeight ?? this.baseWeight);
        this.metalness = this.metallic = clamp01(parameters.base_metalness ?? parameters.metalness ?? this.metalness);
        this.diffuseRoughness = clamp01(parameters.base_diffuse_roughness ?? parameters.diffuseRoughness ?? this.diffuseRoughness);
        this.roughness = clamp01(parameters.specular_roughness ?? parameters.roughness ?? this.roughness);
        this.specularIntensity = clamp01(parameters.specular_weight ?? parameters.specularWeight ?? this.specularIntensity);
        copyColor(this.specularColor, parameters.specular_color ?? parameters.specularColor);
        this.ior = Math.max(1, Number(parameters.specular_ior ?? parameters.ior ?? this.ior));
        this.coatWeight = clamp01(parameters.coat_weight ?? parameters.coatWeight ?? this.coatWeight);
        this.clearcoat = this.coatWeight;
        copyColor(this.coatColor, parameters.coat_color ?? parameters.coatColor);
        this.clearcoatRoughness = clamp01(parameters.coat_roughness ?? parameters.coatRoughness ?? this.clearcoatRoughness);
        this.coatIOR = Math.max(1, Number(parameters.coat_ior ?? parameters.coatIOR ?? this.coatIOR));
        this.coatDarkening = clamp01(parameters.coat_darkening ?? parameters.coatDarkening ?? this.coatDarkening);
        this.fuzzWeight = clamp01(parameters.fuzz_weight ?? parameters.fuzzWeight ?? this.fuzzWeight);
        this.sheen = this.fuzzWeight;
        copyColor(this.fuzzColor, parameters.fuzz_color ?? parameters.fuzzColor);
        this.sheenColor.copy(this.fuzzColor);
        this.fuzzRoughness = clamp01(parameters.fuzz_roughness ?? parameters.fuzzRoughness ?? this.fuzzRoughness);
        this.sheenRoughness = this.fuzzRoughness;
        this.transmission = clamp01(parameters.transmission_weight ?? parameters.transmissionWeight ?? this.transmission);
        this.diffuseTransmission = clamp01(parameters.diffuse_transmission_weight ?? parameters.diffuseTransmissionWeight ?? this.diffuseTransmission);
        copyColor(this.diffuseTransmissionColor, parameters.diffuse_transmission_color ?? parameters.diffuseTransmissionColor);
        copyColor(this.transmissionColor, parameters.transmission_color ?? parameters.transmissionColor);
        this.attenuationDistance = Math.max(0, Number(parameters.transmission_depth ?? parameters.transmissionDepth ?? this.attenuationDistance));
        copyColor(this.transmissionScatterColor, parameters.transmission_scatter ?? parameters.transmissionScatterColor);
        this.attenuationColor.copy(this.transmissionScatterColor);
        this.transmissionScatterAnisotropy = Math.max(-1, Math.min(1, Number(parameters.transmission_scatter_anisotropy ?? parameters.transmissionScatterAnisotropy ?? this.transmissionScatterAnisotropy)));
        this.subsurface = clamp01(parameters.subsurface_weight ?? parameters.subsurfaceWeight ?? this.subsurface);
        copyColor(this.subsurfaceColor, parameters.subsurface_color ?? parameters.subsurfaceColor);
        const radius = parameters.subsurface_radius ?? parameters.subsurfaceRadius;
        if (radius) this.subsurfaceRadius = radius.clone ? radius.clone() : new Vector3(Number(radius[0]), Number(radius[1]), Number(radius[2]));
        this.subsurfaceRadiusScale = Math.max(0, Number(parameters.subsurface_radius_scale ?? parameters.subsurfaceRadiusScale ?? this.subsurfaceRadiusScale));
        this.subsurfaceAnisotropy = Math.max(-1, Math.min(1, Number(parameters.subsurface_scatter_anisotropy ?? parameters.subsurfaceAnisotropy ?? this.subsurfaceAnisotropy)));
        this.thinFilmWeight = clamp01(parameters.thin_film_weight ?? parameters.thinFilmWeight ?? this.thinFilmWeight);
        this.iridescence = this.thinFilmWeight;
        this.thinFilmThickness = Math.max(0, Number(parameters.thin_film_thickness ?? parameters.thinFilmThickness ?? this.thinFilmThickness));
        this.iridescenceThicknessRange = [this.thinFilmThickness, this.thinFilmThickness];
        this.thinFilmIOR = Math.max(1, Number(parameters.thin_film_ior ?? parameters.thinFilmIOR ?? this.thinFilmIOR));
        this.iridescenceIOR = this.thinFilmIOR;
        copyColor(this.emissive, parameters.emission_color ?? parameters.emissionColor);
        this.emissionLuminance = Math.max(0, Number(parameters.emission_luminance ?? parameters.emissionLuminance ?? this.emissionLuminance));
        this.emissiveStrength = this.emissionLuminance;
        const textures = parameters.textures || parameters.openPBRTextures;
        if (textures) for (const [name, texture] of Object.entries(textures)) this.setOpenPBRTexture(name, texture);
        this.openPBRExtras = { ...(parameters.extras || parameters.openPBRExtras || {}) };
        this.needsUpdate = true;
        return this;
    }
    setOpenPBRTexture(channel, texture) {
        this.openPBRTextures[channel] = texture || null;
        const aliases = { base_color: "diffuseMap", base_metalness: "metalnessMap", specular_roughness: "roughnessMap", emission_color: "emissiveMap", coat_normal: "clearcoatNormalMap", transmission_weight: "transmissionMap", transmission_depth: "thicknessMap" };
        if (aliases[channel]) this[aliases[channel]] = texture || null;
        this.needsUpdate = true;
        return this;
    }
    toOpenPBR() {
        return { version: this.openPBRVersion, base_color: this.color.toArray(), base_weight: this.baseWeight, base_metalness: this.metalness, base_diffuse_roughness: this.diffuseRoughness, specular_weight: this.specularIntensity, specular_color: this.specularColor.toArray(), specular_roughness: this.roughness, specular_ior: this.ior, coat_weight: this.coatWeight, coat_color: this.coatColor.toArray(), coat_roughness: this.clearcoatRoughness, coat_ior: this.coatIOR, coat_darkening: this.coatDarkening, fuzz_weight: this.fuzzWeight, fuzz_color: this.fuzzColor.toArray(), fuzz_roughness: this.fuzzRoughness, transmission_weight: this.transmission, diffuse_transmission_weight: this.diffuseTransmission, diffuse_transmission_color: this.diffuseTransmissionColor.toArray(), transmission_color: this.transmissionColor.toArray(), transmission_depth: this.attenuationDistance, transmission_scatter: this.transmissionScatterColor.toArray(), transmission_scatter_anisotropy: this.transmissionScatterAnisotropy, subsurface_weight: this.subsurface, subsurface_color: this.subsurfaceColor.toArray(), subsurface_radius: this.subsurfaceRadius.toArray(), subsurface_radius_scale: this.subsurfaceRadiusScale, subsurface_scatter_anisotropy: this.subsurfaceAnisotropy, thin_film_weight: this.thinFilmWeight, thin_film_thickness: this.thinFilmThickness, thin_film_ior: this.thinFilmIOR, emission_color: this.emissive.toArray(), emission_luminance: this.emissionLuminance, textures: { ...this.openPBRTextures }, extras: { ...this.openPBRExtras } };
    }
}

export { OPENPBR_VERSION, OpenPBRMaterial };
