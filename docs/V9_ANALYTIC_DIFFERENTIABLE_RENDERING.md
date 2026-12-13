# FaoxomJS v9 analytic differentiable rendering

`AnalyticPBRGradientProvider` adds forward-mode analytic derivatives for a bounded direct-light physical material model. It propagates derivatives through normalized light/view directions, half vectors, Lambert diffuse response, roughness-controlled specular power, metallic F0 blending, light intensity, exposure, and RGB base color.

Supported built-in optimization variables are:

- `baseColorR`, `baseColorG`, `baseColorB`;
- `lightIntensity`;
- `roughness` and `metallic`;
- `exposure`;
- `lightDirectionX/Y/Z`;
- `viewDirectionX/Y/Z`.

`renderWithJacobians()` returns the image and a dense image Jacobian per requested parameter. `gradient()` analytically contracts those Jacobians with mean-squared image loss. Focused tests compare every supported derivative against central finite differences and exercise bounded optimization through the existing `DifferentiableRenderer`.

`JacobianDifferentiableProvider` adapts any renderer exposing `renderWithJacobians()` to the existing render/loss/gradient interface. It can contract Jacobians on the CPU or delegate to `GPUJacobianGradientReducer`.

The WebGPU reducer uploads rendered pixels, targets, and parameter-major Jacobians. A two-dimensional compute dispatch performs 64-element workgroup reductions for each parameter. Only compact partial sums are read back and finalized on the CPU, avoiding full per-pixel gradient readback from an already GPU-resident differentiation backend.

## Scope and certification

The built-in analytic model certifies material, lighting-direction, view-direction, and exposure derivatives; it is not a universal derivative of every engine render pass. Visibility discontinuities, topology changes, texture-coordinate derivatives, shadows, and stochastic path-space differentiation require specialized providers. GPU tests use a deterministic fake device, so physical WebGPU execution and timing remain uncertified.
