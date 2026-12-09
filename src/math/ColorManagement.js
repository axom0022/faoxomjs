import { faoxomsrgbtolinear } from "./faoxomsrgbtolinear.js";

const ColorManagement = {
    enabled: true,
    workingColorSpace: "srgb-linear",
    defaultInputColorSpace: "srgb",
    toWorking(value, colorSpace = this.defaultInputColorSpace) {
        if (!this.enabled || colorSpace === "srgb-linear" || colorSpace === "linear") return value;
        if (colorSpace === "srgb") return faoxomsrgbtolinear(value);
        throw new Error("Unsupported input color space: " + colorSpace);
    }
};

export { ColorManagement };
