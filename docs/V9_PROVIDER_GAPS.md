# v9 optional provider integrations

FaoxomJS keeps its runtime core dependency-free. Specialized formats and services are integrated through explicit adapters rather than hidden downloads.

## SPZ v4 and Zstandard

`SPZLoader` accepts an injected `zstdDecompress` function and a `version4Decoder`. Zstandard decompression and SPZ v4 schema decoding are separate contracts: the first returns decompressed bytes, while the second returns canonical positions, scales, rotations, colors, optional spherical harmonics, and a point count. Results are validated and constrained by `maxPoints`.

Versions 1–3 continue to use browser `DecompressionStream`, Node zlib, or an optional injected gzip provider. No decoder is fetched from the network automatically.

## Complex MSDF shaping

`MSDFText` accepts a synchronous `shaper` implementing `shape(text, options)`. Positioned glyph results may select atlas glyphs by glyph ID and provide clusters, advances, and x/y offsets. This supports HarfBuzz-compatible adapters, bidi reordering, ligatures, language/script selection, and application-defined fallback before geometry generation.

The core does not implement the OpenType shaping algorithm or bundle font binaries. Asynchronous WASM shapers should shape text first and provide a synchronous cached adapter to `MSDFText`.

## Geospatial imagery and terrain

`GeospatialProviderAdapter` provides normalized XYZ addressing, zoom limits, request cancellation checks, in-flight deduplication, decode hooks, attribution, and pluggable caching. `MemoryTileCache` supplies an LRU memory cache; applications can inject IndexedDB, filesystem, or offline-package caches with the same asynchronous methods.

`GeospatialProviderCollection` registers imagery and terrain providers by ID and exposes all required attributions. Credentials, URL construction, licensing, request signing, and provider-specific terrain decoding remain in the injected provider function and are never embedded in FaoxomJS.
