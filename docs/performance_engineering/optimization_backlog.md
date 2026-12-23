# Backlog

| Bottleneck                                | Evidence                            | Decision                                                | Measured                                        |
| ----------------------------------------- | ----------------------------------- | ------------------------------------------------------- | ----------------------------------------------- |
| Skeletons solved once per node            | CPU profile; engine source          | Done                                                    | Walking CPU about halved                        |
| Frame cap drops frames off 60/120 Hz      | Arithmetic; unit test               | Done                                                    | Unit test only                                  |
| HUD re-renders on every sample            | Code                                | Done                                                    | Not profiled                                    |
| Data requested after the engine runs      | Waterfall                           | Done: preload, parallel tilesets                        | Cold load 9.2 to 6.8 s at 20 Mbps               |
| Walk cell loaded by several consumers     | Code; 21-36 ms per load in Node     | Done                                                    | Not measured in browser                         |
| Meadow builds nine chunks at once         | 37 ms in Node                       | Done                                                    | Then about 4 ms per frame                       |
| Error and cache rewritten each second     | Engine source                       | Done                                                    | No overflow reproduced                          |
| Hidden tab lowers quality, can fail load  | Code                                | Done                                                    | Unit tests                                      |
| Teardown order                            | Code                                | Done                                                    | Unit test                                       |
| No static cache headers on export         | `_headers`                          | Done for `/_next/static`                                | Not deployed                                    |
| Shadow casters drawn into empty cascades  | Per-cascade GPU counts              | Done                                                    | See [before and after](before_after_results.md) |
| Rapier base64 in JavaScript               | Chunk size                          | Done: the package's own `.wasm`                         | 444 KB less under gzip                          |
| Images as PNG                             | File sizes; pixel hashes            | Done: lossless WebP                                     | 2.9 MB less                                     |
| `.glb` sent uncompressed by the live host | Response headers                    | Done in `_headers`                                      | Local `wrangler dev` only; not deployed         |
| Road lookup scans every link              | 15-20 ms per call in Node           | Done: reject earlier                                    | Not re-measured                                 |
| Regional urban leaves cannot be culled    | Offline estimate                    | Open: needs a tile rebuild that rewrites large binaries |                                                 |
| `auto-roads.bin`, 10 MB on the first ride | File size                           | Open                                                    |                                                 |
| Smaller shadow casters when struggling    | 0.5-9% of pixels change             | Open: visible                                           |                                                 |
| Foliage double pass                       | 7-14% of pixels change, no GPU gain | Rejected                                                |                                                 |
| Meshopt on root `.glb`                    | About 10% beyond gzip               | Rejected                                                |                                                 |
| Height raster in a worker                 | 2-5 ms per rebuild in Node          | Rejected                                                |                                                 |
| Foliage tree scan                         | 0.55 ms                             | Rejected: too small                                     |                                                 |
| Simulation in a worker                    | under 1 ms per step                 | Rejected                                                |                                                 |
| Cell parsing in a worker                  | clone costs as much as parse        | Rejected                                                |                                                 |
| WebGPU, OffscreenCanvas renderer          | No Cesium path                      | Rejected                                                |                                                 |
| Lower resolution or detail globally       | Brief                               | Rejected                                                |                                                 |
