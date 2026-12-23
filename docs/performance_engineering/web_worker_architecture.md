# Web Workers

No new worker was added. Timings below are Node measurements of the real modules on Apple Silicon, so they exclude browser and GPU cost.

| Candidate                  | Cost                                                                | Decision                                                                 |
| -------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Living simulation step     | 0.3–1.0 ms mean, 1.75 ms p95                                        | Stays. State is shared by collision, rides and drawing in the same frame |
| Regional walk cell         | about 15 ms parse and validate; `structuredClone` alone about 18 ms | Stays. Duplicate loads are now shared and validation is cheaper          |
| Regional street networks   | 2–7 ms stages, compile already sliced                               | Stays. Result holds closures                                             |
| Startup district data      | 10–21 ms one-off stages                                             | Stays. Results are needed on the main thread                             |
| Rapier                     | about 2 µs sweep, 0.5 ms rebuild                                    | Stays. Queried synchronously                                             |
| Height-intelligence raster | estimated 20–50 ms, opt-in layer                                    | Best future worker candidate; not done                                   |

`OffscreenCanvas` for the whole renderer would mean moving Cesium, its DOM input and widgets into a worker; see [research](research_findings.md). `SharedArrayBuffer` would require cross-origin isolation headers and nothing here needs shared memory.
