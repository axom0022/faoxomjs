# FaoxomJS v9 spectral path tracing

`SpectralPathTracingProvider` extends the bundled browser path tracer with wavelength-domain transport rather than applying an RGB post-process.

## Transport

- configurable wavelength range and sample count;
- one deterministic hero wavelength per path;
- RGB-to-reflectance and RGB-to-emission spectral approximations;
- explicit application-provided reflectance and emission spectra;
- wavelength-dependent dielectric IOR for dispersion;
- thin-film interference modulation from thickness, IOR, wavelength, and incident angle;
- wavelength-domain throughput, emissive transport, environment evaluation, Russian roulette, and material scattering;
- analytic CIE-style observer functions and conversion through XYZ to linear RGB;
- integration with the same progressive `BrowserPathTracedPhotoMode` controller.

The implementation supports Lambertian, rough metallic, dielectric, emissive, dispersive, and thin-film material behavior. It uses the existing triangle BVH and sphere traversal.

## Certification boundary

This is genuine wavelength-domain Monte Carlo transport, but it is a deterministic CPU reference/fallback implementation. The RGB spectral upsampling functions are practical approximations, not measured material data. Scientific colorimetry, fluorescence, polarization, volumetric wavelength interactions, measured conductor data, multiple importance sampling, and WebGPU acceleration remain separate extensions.
