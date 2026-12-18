import { PhysXom, PhysXomEngine, PhysXomAccelerator, PhysicsWorld } from "../esm/physics.js";
const full: PhysXom = new PhysXom({ iterations: 8 });
const named: PhysXom = new PhysXomEngine();
const legacy: PhysXom = new PhysicsWorld();
const accelerator = new PhysXomAccelerator({ backend: "wasm-scalar" });
void [full, named, legacy, accelerator];
