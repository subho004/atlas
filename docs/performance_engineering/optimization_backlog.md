# Backlog

| Bottleneck                               | Evidence                        | Decision                                           | Measured                          |
| ---------------------------------------- | ------------------------------- | -------------------------------------------------- | --------------------------------- |
| Skeletons solved once per node           | CPU profile; engine source      | Done                                               | Walking CPU about halved          |
| Frame cap drops frames off 60/120 Hz     | Arithmetic; unit test           | Done                                               | Unit test only                    |
| HUD re-renders on every sample           | Code                            | Done                                               | Not profiled                      |
| Data requested after the engine runs     | Waterfall                       | Done: preload, parallel tilesets                   | Cold load 9.2 to 6.8 s at 20 Mbps |
| Walk cell loaded by several consumers    | Code; 21–36 ms per load in Node | Done                                               | Not measured in browser           |
| Meadow builds nine chunks at once        | 37 ms in Node                   | Done                                               | Then about 4 ms per frame         |
| Error and cache rewritten each second    | Engine source                   | Done                                               | No overflow reproduced            |
| Hidden tab lowers quality, can fail load | Code                            | Done                                               | Unit tests cover the governor     |
| Teardown order                           | Code                            | Done                                               | Not measured                      |
| No static cache headers on export        | `_headers`                      | Done for `/_next/static`                           | Not deployed                      |
| Shadow pass triangles                    | 6.7 of 8.7 M                    | Open: needs GPU timing on weak hardware            |                                   |
| GLB and image compression                | File sampling                   | Open, see [assets](asset_pipeline_optimization.md) |                                   |
| Coarse regional urban leaves             | Tileset data                    | Open: pipeline change                              |                                   |
| Foliage double pass                      | Cesium default                  | Open: sorting risk                                 |                                   |
| Rapier base64 in JS (1.65 MB gzip)       | Chunk size                      | Open: loads only on Walk                           |                                   |
| Foliage tree scan                        | 0.55 ms                         | Rejected: too small                                |                                   |
| Simulation in a worker                   | under 1 ms per step             | Rejected                                           |                                   |
| Cell parsing in a worker                 | clone costs as much as parse    | Rejected                                           |                                   |
| WebGPU, OffscreenCanvas renderer         | No Cesium path                  | Rejected                                           |                                   |
| Lower resolution or detail globally      | Brief                           | Rejected                                           |                                   |
