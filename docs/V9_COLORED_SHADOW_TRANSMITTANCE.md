# FaoxomJS v9 colored virtual-shadow transmittance

`VirtualShadowTransmittanceAtlas` complements virtual-shadow depth pages with RGB transmission accumulated at multiple blocker depths.

## Deep transmittance representation

Every physical page owns a configurable number of sorted depth layers per texel. Each layer stores RGB transmittance. Sampling multiplies only layers in front of the receiver depth, so transparent blockers behind a receiver do not tint it. Multiple blockers at the same depth multiply, and over-capacity texels compact the closest adjacent depth pair while preserving their combined transmission.

The CPU reference supports nearest or bilinearly filtered resolved sampling, deterministic insertion, page clearing, material ingestion, diagnostics, and strict finite/page bounds. `beerLambertTransmittance()` derives channel attenuation from color, attenuation distance, and thickness. `materialShadowTransmittance()` combines material transmission, opacity, sampled color, and Beer–Lambert attenuation.

## WebGPU delivery

When given a WebGPU device, the atlas allocates `r32float` depth and `rgba32float` transmission texture arrays. Dirty physical pages upload with WebGPU's required 256-byte row alignment. `virtualShadowTransmittanceWGSL` resolves receiver-depth-aware RGB transmission from the arrays.

`VirtualShadowMap` accepts `transmittanceAtlas` and `ownsTransmittanceAtlas`. New physical-page leases clear stale transmission, page rendering uploads dirty layers, renderer bindings expose the companion atlas, and owned atlases follow map disposal.

The alpha-caster pipeline remains responsible for depth occupancy and cutout/stochastic coverage. A caster extension or renderer material pass supplies transmission fragments using the physical `page.tile` passed in caster-extension context.

## Certification boundary

Tests cover spectral channel attenuation, depth ordering, merging, bounded-layer compaction, stale-page clearing, aligned GPU uploads, bindings, and virtual-page allocation integration using deterministic CPU and fake-device contracts. Physical WebGPU rendering and visual certification remain unavailable in the current environment.
