# Canonical renderer source

`faoxomjs-renderer` is the canonical implementation repository for rendering code. FaoxomJS is the complete engine and consumes the renderer implementation; it must not evolve a separate renderer fork.

The executable implementation body of every file under `src/renderers` is synchronized from the Renderer repository. FaoxomJS retains host-specific import adapters because its internal engine modules use relative source imports, while the standalone renderer consumes packaged rendering primitives.

From the FaoxomJS repository:

```sh
npm run renderer:sync -- ../renderer
npm run renderer:verify -- ../renderer
```

`renderer:sync` copies canonical implementation bodies from Renderer while preserving FaoxomJS host imports. `renderer:verify` is the permanent drift gate and must pass before an engine release.

Release order:

1. Certify and release `faoxomjs-renderer`.
2. Synchronize that exact renderer release into FaoxomJS.
3. Run the complete FaoxomJS certification suite.
4. Release the corresponding FaoxomJS version.
