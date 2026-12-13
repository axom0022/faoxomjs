# v9 diffuse transmission

`PhysicalMaterial.diffuseTransmission` is independent from specular `transmission`. It controls Lambertian light transported through the opposite material hemisphere and is tinted by `diffuseTransmissionColor`. An optional `diffuseTransmissionMap` multiplies the scalar amount from its red channel.

The WebGL physical shader:

- removes the transmitted fraction from the front-facing diffuse lobe for energy conservation;
- evaluates direct illumination against the back-facing normal;
- samples environment irradiance in the opposite-normal direction;
- keeps specular refraction, IOR, dispersion, thickness, and attenuation on the existing specular-transmission path.

The WebGPU physical shader now packs diffuse transmission and its RGB tint into the model uniform, removes transmitted energy from the front Lambertian lobe, and evaluates the colored back-hemisphere direct-light lobe. Dedicated WebGPU transmission-map sampling remains a separate texture-layout extension.

`evalDiffuseTransmission()` exposes the CPU scalar model for tests and offline material evaluation. Thickness attenuation uses the configured attenuation distance.

A dedicated map uses an available material texture unit among the standard seven material slots. If every slot is occupied, the scalar/color diffuse-transmission path remains active and the dedicated map is disabled for that draw. This preserves WebGL implementations limited to sixteen combined texture units, where the remaining units are reserved for environment, shadows, and area-light lookup textures.
