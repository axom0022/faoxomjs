# v9 large-world integration

`FloatingOrigin` maintains a double-precision JavaScript world-origin accumulator while scene objects stay near the local origin. It now:

- avoids shifting a camera twice when it is already under the rebased scene;
- shifts physics body positions alongside scene nodes;
- accepts registered audio, particle, networking, geospatial, or custom systems;
- calls a registered system's `rebase`, `shiftOrigin`, or `onOriginRebase` hook;
- converts coordinates with `worldToLocal()` and `localToWorld()` for network persistence.

A system hook receives the local shift, accumulated global origin, and the `FloatingOrigin` instance. Systems that share the physics-world object passed directly to `rebase()` are not invoked twice.

JavaScript numbers remain IEEE-754 doubles on the CPU, but GPU position attributes and matrices are generally 32-bit floats. Applications must rebase before local coordinates grow large enough to cause visible GPU precision loss. Distributed simulations must transmit the accumulated origin with local coordinates and apply rebases at deterministic synchronization points.
