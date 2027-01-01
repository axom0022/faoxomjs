# Benchmark methodology

All maintained benchmarks measure FaoxomJS workloads only. Reports do not rank or name external libraries.

`benchmarks/faoxomfullsuite.mjs` measures matrix multiplication, matrix decomposition, bounded trace throughput, deterministic simulation ticks, and CPU RGBA comparison. Each workload runs seven measured rounds and reports every sample, median, and p95 duration.

`node scripts/serviceoperation.mjs` measures a local authoritative HTTP workload with 2,000 requests, bounded concurrency, deterministic ticks, request throughput, median latency, p95 latency, and maximum latency.

## Reporting rules

- State the exact version, runtime, platform, architecture, command, workload size, and round count.
- Retain correctness assertions inside every measured workload.
- Report raw samples with median and p95 values.
- Never convert one machine result into a universal multiplier.
- Never describe local loopback measurements as public network performance.
- Never describe CPU image comparison as physical display or GPU validation.
- Preserve failed runs and environment limitations.

Run `npm run benchmark:full` for the internal suite. Run `npm run validate:public` to produce a complete public evidence bundle.
