# Online path guiding

`PathGuidingField` learns incident-radiance importance distributions in a sparse world-space grid. Each cell owns an equal-solid-angle directional distribution over azimuth and elevation. Training records divide observed contribution by the PDF that produced the sample, preventing the guide from merely reproducing its previous proposal distribution.

Training and sampling distributions are separated by `commit()`. Commits combine new evidence, prior sampling weights, configurable decay, and a nonzero floor before rebuilding an O(1) alias table. This avoids changing proposal PDFs during a path batch and keeps every bin sampleable.

Guided directions are sampled uniformly in solid angle inside their selected bin. `pdf()` therefore returns a density per steradian rather than a discrete-bin probability. The final sampler mixes guided and BSDF proposals and reports the complete mixture PDF for unbiased throughput weighting and MIS.

Cells activate only after a configurable evidence count. Untrained regions fall back to the supplied BSDF sampler. A bounded least-recently-used policy limits world-space memory while preserving frequently sampled regions. Reports expose per-cell entropy, accumulated importance, commits, fallbacks, and evictions.

The field can be used directly by `WavefrontPathScheduler` material callbacks and trained from indirect bounces, direct-light residuals, volume scattering, or spectral contribution magnitudes.
