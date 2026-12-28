# FaoxomJS

[![Package Version](https://img.shields.io/badge/version-13.1.0-green.svg)](package.json)
[![Canonical Renderer](https://img.shields.io/badge/renderer-faoxomjs--renderer%2015-blue.svg)](https://github.com/axom0022/faoxomjs-renderer)
[![jsDelivr](https://data.jsdelivr.com/v1/package/gh/axom0022/faoxomjs/badge)](https://www.jsdelivr.com/package/gh/axom0022/faoxomjs)

> Zero-dependency, high-performance, 3D for WebGL2 and WebGPU.


FaoxomJS provides a complete, modern 3D graphics and physics runtime.

FaoxomJS is the engine; [`faoxomjs-renderer`](https://github.com/axom0022/faoxomjs-renderer) is its canonical renderer. Renderer implementation updates originate in the Renderer repository, are certified independently, and are then consumed exactly by the engine. FaoxomJS adds modeling, physics, animation, audio, world runtime, tooling, and application systems around that renderer.

---

## Quick Start & CDN Usage

### 1. jsDelivr CDN - Classic Script Tag (Global `window.FaoxomJs`)
```html
<!-- Load the production-minified UMD standalone bundle -->
<script src="https://cdn.jsdelivr.net/gh/axom0022/faoxomjs@main/dist/faoxom.min.js"></script>

<script>
  const scene = new FaoxomJs.Scene();
  const camera = new FaoxomJs.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 2, 5);

  const renderer = new FaoxomJs.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);

  const geometry = new FaoxomJs.BoxGeometry(1, 1, 1);
  const material = new FaoxomJs.PhysicalMaterial({ color: 0x0077ff, roughness: 0.2, metalness: 0.8 });
  const mesh = new FaoxomJs.Mesh(geometry, material);
  scene.add(mesh);

  const light = new FaoxomJs.DirectionalLight(0xffffff, 2.0);
  light.position.set(5, 10, 7);
  scene.add(light);

  function animate() {
    requestAnimationFrame(animate);
    mesh.rotation.y += 0.01;
    renderer.render(scene, camera);
  }
  animate();
</script>
```

### 2. jsDelivr CDN - Modern ES Module
```html
<script type="module">
  import FaoxomJs, { 
    Scene, 
    PerspectiveCamera, 
    WebGLRenderer, 
    Mesh, 
    BoxGeometry, 
    BasicMaterial
  } from "https://cdn.jsdelivr.net/gh/axom0022/faoxomjs@main/dist/faoxom.module.min.js";

  const scene = new Scene();
  const camera = new PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);

  const mesh = new Mesh(new BoxGeometry(1, 1, 1), new BasicMaterial({ color: 0xff3366 }));
  scene.add(mesh);

  renderer.render(scene, camera);
</script>
```

The CDN module is the startup-optimized browser runtime. Advanced systems remain available from the full modular package, while embedded Meshopt, Draco, and Basis payloads are deferred until a decoder is requested.

### 3. NPM & Bundlers (Vite / Webpack / Next.js / Rollup)

Install the latest package from npm:
```bash
npm install faoxomjs
```

Choose an entry for the workload:

```js
// Minimal CPU/core startup (permanent 1.5 kB-gzip initial budget)
import { Vector3, Matrix4, Object3D } from "faoxomjs/fast";

// The package root is the complete optimized 857-export API
import * as Faoxom from "faoxomjs";

// Tight-memory mobile runtime and allocation-stable instance grouping
import {
  MobileMemoryBudget,
  MobileFrameArena,
  TypedArrayPool,
  MobileInstanceBatcher
} from "faoxomjs/mobile";
```

The default `faoxomjs` root is the optimized complete module and avoids hundreds of source-module link operations while retaining all 857 runtime exports. Root and subsystem builds share optimized chunks so constructors keep identical runtime identity when imports are mixed. The permanent release gate requires at least a 2.5x cold-import improvement over the internal source barrel, while focused-entry payload budgets remain enforced.

For NVIDIA PhysX, FaoxomJS supplies a low-GC C++/WASM bridge adapter without redistributing NVIDIA binaries:

```js
import { createPhysXWasmBackend } from "faoxomjs/physxom";

const physics = await createPhysXWasmBackend({
  factory: loadYourLicensedPhysXWasm,
  createBridge: createProjectPhysXBridge
});
```

The bridge batches transforms through a retained typed array to reduce JS/WASM crossings. Performance depends on the supplied PhysX build, scene, browser, and hardware; FaoxomJS does not claim an unmeasured universal lead.

```ts
// Certified browser runtime and optional decoder payloads
import FaoxomJs, { Scene, WebGLRenderer } from "faoxomjs/browser";
import { faoxomembeddeddecoderwasm } from "faoxomjs/decoders";

// Granular modular subpath imports (100% tree-shakable)
import { Vector3, Matrix4 } from "faoxomjs/math";
import { Scene, PerspectiveCamera, WebGLRenderer, Mesh } from "faoxomjs/core";
import { BoxGeometry, SphereGeometry } from "faoxomjs/geometry";
import { TopologyMesh, ModifierStack, AdvancedCSG, AdvancedSweepGeometry } from "faoxomjs/modeling";
import { PhysicalMaterial, SSSSProfile } from "faoxomjs/materials";
import { PhysXom, RigidBody, ConvexHullCollider } from "faoxomjs/physics";
import { EffectComposer, GTAOPass, ScreenSpaceReflectionsPass } from "faoxomjs/postprocessing";
import { LightClusterGrid, ClusteredLightingManager } from "faoxomjs/lighting";
import { GLTFLoader } from "faoxomjs/loaders";
import { PositionalAudio, AudioListener } from "faoxomjs/audio";
import { WebXRHandTracker } from "faoxomjs/xr";
```

The canonical runtime names are `Geometry` and `BasicMaterial`. The certified browser entry also exports `BufferGeometry` and `MeshBasicMaterial` as compatibility aliases.

### Procedural modeling

The `faoxomjs/modeling` subpath provides radial half-edge topology, cacheable non-destructive modifiers, Catmull-Clark subdivision, weighted bevels and creases, solidify/mirror/array operations, manifold and smooth SDF CSG, variable-profile spline modeling, procedural displacement and triplanar materials, curvature/cavity/AO generation, skeleton-to-mesh skinning, and pose-space muscle deformation. See [`docs/V12-PROCEDURAL-MODELING.md`](docs/V12-PROCEDURAL-MODELING.md).

`WebGLRenderer` exposes its canvas as `renderer.canvas`. When no canvas is supplied, the renderer creates and appends one automatically unless `{ append: false }` is set.

---

## PhysXom Physics Engine

`PhysXom` is the single, complete FaoxomJS v10 physics engine. It owns rigid-body simulation, collision detection, persistent manifolds, contact solving, sleeping islands, CCD, constraints, queries, characters, vehicles, ragdolls, destruction, cloth, soft bodies, fluids, determinism, and rollback.

```ts
import { PhysXom, RigidBody, CollisionShape } from "faoxomjs/physics";

const physics = new PhysXom({ iterations: 16 });
physics.addBody(new RigidBody({ mass: 0, shape: new CollisionShape("plane") }));
physics.step(1 / 60);
```

The structure-of-arrays WASM/thread/native component is named `PhysXomAccelerator`; it is an execution backend, not a separate physics engine. `PhysicsWorld` remains as a compatibility alias for `PhysXom`.

---

## Testing & Verification

Typecheck the shipped TypeScript definitions:

```bash
npm run typecheck
```

---

# [OUR DISCORD SERVER](https://discord.gg/Sps39CydcZ)
# [OUR YOUTUBE CHANNEL](https://youtube.com/@axos0022)
