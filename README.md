# FaoxomJS

[![Package Version](https://img.shields.io/badge/version-9.0.0--alpha.0-orange.svg)](package.json)
[![Zero Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen.svg)](FaoxomJs.js)
[![jsDelivr](https://data.jsdelivr.com/v1/package/gh/axom0022/faoxomjs/badge)](https://www.jsdelivr.com/package/gh/axom0022/faoxomjs)

> Zero-dependency, high-performance, 3D for WebGL2 and WebGPU.

FaoxomJS v9 is currently an alpha prerelease developed on `v9-gpu-driven`. Pin an exact tag or commit for production use; the `main` CDN examples below follow the repository's current integration branch and are not a substitute for a published npm release.

FaoxomJS provides a complete, modern 3D graphics and physics runtime in both a single standalone distribution file (`FaoxomJs.js` / `dist/faoxom.min.js`) and modular tree-shakable ESM packages (`esm/*`).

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
    PhysicalMaterial, 
    DirectionalLight 
  } from "https://cdn.jsdelivr.net/gh/axom0022/faoxomjs@main/dist/faoxom.module.min.js";

  const scene = new Scene();
  const camera = new PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);

  const mesh = new Mesh(new BoxGeometry(1, 1, 1), new PhysicalMaterial({ color: 0xff3366 }));
  scene.add(mesh);
  scene.add(new DirectionalLight(0xffffff, 2.0));

  renderer.render(scene, camera);
</script>
```

### 3. NPM & Bundlers (Vite / Webpack / Next.js / Rollup)

Installs straight from GitHub until the package lands on the npm registry:
```bash
npm install axom0022/faoxomjs
```

```ts
// Granular modular subpath imports (100% tree-shakable)
import { Vector3, Matrix4 } from "faoxomjs/math";
import { Scene, PerspectiveCamera, WebGLRenderer, Mesh } from "faoxomjs/core";
import { BoxGeometry, SphereGeometry } from "faoxomjs/geometry";
import { PhysicalMaterial, SSSSProfile } from "faoxomjs/materials";
import { PhysicsWorld, RigidBody, ConvexHullCollider } from "faoxomjs/physics";
import { EffectComposer, GTAOPass, ScreenSpaceReflectionsPass } from "faoxomjs/postprocessing";
import { LightClusterGrid, ClusteredLightingManager } from "faoxomjs/lighting";
import { GLTFLoader } from "faoxomjs/loaders";
import { PositionalAudio, AudioListener } from "faoxomjs/audio";
import { WebXRHandTracker } from "faoxomjs/xr";
```
---

## Testing & Verification

Typecheck the shipped TypeScript definitions:

```bash
npm run typecheck
```

---

# [OUR DISCORD SERVER](https://discord.gg/Sps39CydcZ)
# [OUR YOUTUBE CHANNEL](https://youtube.com/@axos0022)
