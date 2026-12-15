# WebGPU wavefront polarization transport

`WebGPUPolarizationTransport` attaches a polarization event stage directly to `WebGPUWavefrontPipeline`. Every active path carries a 32-byte Stokes/basis record with intensity, linear and circular polarization, reference angle, and wavelength.

Event records describe surface normal, incident direction, incident/transmitted IOR, dispersion, optical reference frame, transmission, and event type. Implemented GPU events include dielectric reflection, oriented linear polarizers, diffuse depolarization, and phase retarders.

Dielectric transport evaluates wavelength-dependent s/p Fresnel amplitudes. Total internal reflection applies relative s/p phase retardance, preserving conversion between linear and circular polarization. Input and output Stokes states rotate through the event reference frame and are projected back into the physically valid polarization cone.

The stage consumes one wavefront queue, transforms only active path records, and appends survivors to the configured output queue. No polarization state requires CPU readback between bounces.
