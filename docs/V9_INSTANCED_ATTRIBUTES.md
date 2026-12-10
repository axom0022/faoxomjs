# v9 custom instanced attributes

`ShaderMaterial` can consume arbitrary named geometry attributes. `InstancedBufferAttribute` and attributes backed by `InstancedInterleavedBuffer` now configure a WebGL divisor from `meshPerAttribute`. `InstancedBufferGeometry.instanceCount` controls draw count and is clamped by the available instanced attribute capacity when left infinite.

The renderer continues to reserve built-in locations for position, normal, UV, color, instance matrices, tangents, and skinning. Custom shader locations are discovered after linking and bound by attribute name, including interleaved byte stride and offset.

The browser suite renders two instances from a custom `instanceOffset` attribute and verifies both output pixels under Chromium WebGL 2. WebGPU still deinterleaves unsupported source layouts, and no physical WebGPU hardware evidence is claimed.
