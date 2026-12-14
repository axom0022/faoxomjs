# Spectral polarization transport

`StokesVector` represents intensity and linear/circular polarization while enforcing the physical bound that polarized magnitude cannot exceed total intensity. It reports total and linear degree of polarization and polarization angle.

`MuellerMatrix` composes and applies optical transformations. Implemented elements include reference-frame rotation, oriented linear polarizers, and dielectric Fresnel reflection derived from s/p amplitude coefficients, including total internal reflection handling.

`PolarizationSpectrum` carries an independent Stokes state per wavelength and applies wavelength-dependent Mueller operators with reference-frame rotations. This composes with the spectral path tracer without reducing polarization to RGB approximations.

The exported WGSL library provides Stokes rotation, Mueller application, and dielectric reflection matrices for WebGPU path stages. Physical validation includes Brewster-angle polarization and invariant intensity/degree under basis rotation.
