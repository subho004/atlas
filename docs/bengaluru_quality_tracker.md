# Bengaluru quality tracker

These are captures from the running app via agent-browser. The [coverage ledger](bengaluru_coverage_matrix.md) separates areas with generated geometry from sampled journeys. Local frame samples cannot predict remote loading times.

| Check                                    | Evidence                                                                                        | Result and next issue                                                                                                                                      |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HSR continuity                           | [Baseline](visuals/bengaluru/hsr-before.jpg), Urban Vault 468 return                            | Original detailed district remains accessible. Profile the simultaneous district and regional caches on smaller devices.                                   |
| Whitefield Railway Station               | [Before](visuals/bengaluru/whitefield-before.jpg) and [after](visuals/bengaluru/whitefield.jpg) | Search now reaches the station area in 3D. Rail and platform details remain generic.                                                                       |
| Anekal                                   | [Before](visuals/bengaluru/anekal-before.jpg) and [after](visuals/bengaluru/anekal.jpg)         | Negative material IDs incorrectly invoked wire shading. Positive modulo restored daylight. Roof patterns still repeat.                                     |
| BTM                                      | [Walk](visuals/bengaluru/btm.jpg)                                                               | Road-based activity is visible. Add verified pavement widths, entrance links and crossings.                                                                |
| Walking north from Pulse Axis Healthcare | [After crossing](visuals/bengaluru/walk.jpg)                                                    | Latitude moved from 12.95182° to 12.95207° without leaving Walk. Both obstacle files and the next graph loaded. The kerb is indistinct and façades repeat. |
| Lake at local (4096, 6988)               | Independent replay with released obstacle data                                                  | Height difference over 10 cm fell from 3.28 m to under 1 mm. Verify other small lake fragments and holes.                                                  |
| Metro                                    | [Map](visuals/bengaluru/metro.jpg), [service evidence](metro_and_transportation_plan.md)        | Three mapped lines and two interchanges. Station access tested at Madavara. Train markers use a simulated Yellow Line schedule.                            |
| Discovery                                | [Mission](visuals/bengaluru/mission.jpg), [narrow screen](visuals/bengaluru/search.jpg)         | Restored the BTM mission after reload and earned its reward. Test touch controls and GPU pressure on physical devices.                                     |

## Repeat the journeys

Start a production server on port 3130 or export ATLAS_URL with the local Workers URL. Use fresh output directories. Each script opens a separate browser session.

```sh
sh e2e/bengaluru.sh /tmp/atlas-city
OUTSKIRTS=1 sh e2e/bengaluru.sh /tmp/atlas-edge
WALK_SEAM=1 sh e2e/bengaluru.sh /tmp/atlas-seam
sh e2e/place-search.sh /tmp/atlas-search
sh e2e/metro-map.sh /tmp/atlas-metro
sh e2e/regional-missions.sh /tmp/atlas-regional
```

## Measurements

Two local Workers journeys at 1280 × 800 produced 23 settled samples including starts and returns. The urban run preceded the southern shading correction. The outer run includes it. [Frame sampling](../e2e/frame-sample.js) observes browser animation callbacks for 3.5 seconds per stop and instruments WebGL submissions including shadow and offscreen passes.

| Stop                 | FPS | Frame p95, ms | JS heap, MiB | Draw calls | Submitted triangles | Cumulative transfer, MiB |
| -------------------- | --: | ------------: | -----------: | ---------: | ------------------: | -----------------------: |
| Whitefield           |  60 |          16.8 |          224 |         32 |              941407 |                     72.9 |
| HSR after urban trip |  60 |          16.7 |          279 |        197 |            11541272 |                     99.4 |
| Anekal               |  60 |          16.8 |          189 |         72 |             2442262 |                     47.8 |
| HSR after outer trip |  60 |          16.8 |          220 |        197 |            11541348 |                     67.9 |

No failed resources in the 23 samples. Cumulative GLB request p95 varied from 118.8 to 168.6 ms. The pre-expansion HSR baseline used 102 MiB JS heap. The separate production Next.js seam run sampled 263 MiB at start, 396 MiB above the street and 273 MiB on return. Earlier review also observed a 33.3 ms HSR return frame p95. Test repeated transitions and garbage collection on constrained devices before accepting memory use. GPU allocation, GPU time, peak transition stalls and network performance over a public deployment remain unmeasured.

Keep desktop settled p95 below 33.3 ms, investigate continued heap growth after repeated identical trips and fail on missing resources. These are regression checks. A stable callback rate alone cannot establish smooth rendering during travel.
