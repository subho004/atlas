# Benchmarking

Start a production build (`pnpm build`, then `PORT=3130 pnpm start`), then:

```bash
node e2e/perf/run.mjs /tmp/atlas-perf
```

| Variable                  | Effect                                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------- |
| `ATLAS_URL`               | Server to measure (default `http://localhost:3130`)                                     |
| `ATLAS_CPU=4`             | CPU slowdown                                                                            |
| `ATLAS_MBPS=20`           | Download limit with 60 ms latency                                                       |
| `ATLAS_SOAK=30`           | Long session only, in minutes                                                           |
| `ATLAS_ONLY=walk,traffic` | Selected scenarios: aerial, skyline, walk, traffic, drive, regions, background, revisit |
| `ATLAS_SAMPLE=8`          | Seconds per scene                                                                       |

`e2e/perf/probe.js` records frame intervals, CPU time in animation callbacks, long tasks, draw calls, triangles and transfer. GPU buffer and texture sizes are estimates from upload calls. Each scene also saves a screenshot.

Compare builds on the same machine, one at a time. Serve the older commit from a second `git worktree` on another port. Treat a single load timing as noise and take a median of at least five.

Budgets, from this baseline machine: walking CPU p50 under 6 ms at 1×; 55 FPS or better walking at 4×; cold ready under 7.5 s at 20 Mbps; no upward trend in heap or GPU bytes over a soak.
