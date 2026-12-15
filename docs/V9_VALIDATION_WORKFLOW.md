# V9 validation workflow

Run the complete deterministic validation gate with:

```sh
npm run validate:v9
```

To retain machine-readable evidence:

```sh
npm run validate:v9 -- --report reports/V9_VALIDATION_LATEST.json
```

The runner discovers every `tests/v9-*.test.mjs` suite, executes them in lexical order and stops after the first failure. It then runs TypeScript declaration checking and `git diff --check`. The report records each suite's status, duration and output plus aggregate status.

Reference-asset SHA-256 values are recomputed directly from the FBX deformation fixture and skinned-outline SVG during every run. This detects silent golden replacement independently of component assertions and byte-for-byte SVG regeneration.

The deterministic contract gate does not claim physical GPU, browser-driver, optical, licensed-runtime or multi-vendor certification. Those require separate evidence from the relevant environment.
