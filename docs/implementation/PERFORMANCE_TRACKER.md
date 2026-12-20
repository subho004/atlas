# Performance and release gates

## AT06 · [Fly to Walk](../product_audit/FEATURE_IMPROVEMENT_BACKLOG.md#at06--budget-the-entire-approach-to-street-level)

[e2e/descent.sh](../../e2e/descent.sh) ran against the production app, Chromium 158 on this Mac, 1280 × 800, clear noon on 18 December. Ten new Chromium sessions per quality tier and one warm return in each, both before changes and after the integration build. Cold means a first Walk in a fresh browser process. The host OS and server caches can be warm. Each sample covers 3.2 seconds from the Walk button click. The clock stops at the first submitting frame showing 1.7 m in the HUD. That display is rate-limited and approximate. Resource timings continue through the entire sample.

[Raw 120 descents](evidence/descent.json). Each pair reads baseline → integration, milliseconds. Arrival and frame p95 columns report medians across the ten trials. Peak interval is the worst observed frame interval, not a percentile. Submitted frames are counted via temporary WebGL hooks restored on exit.

| Tier | Start |     Arrival |   Frame p95 | Peak interval | Last GLB response |
| ---- | ----- | ----------: | ----------: | ------------: | ----------------: |
| Auto | Cold  | 1449 → 1435 | 35.4 → 34.9 |    78 → 119.7 |       2519 → 1542 |
| Auto | Warm  | 1265 → 1290 | 24.7 → 25.6 |   89.8 → 51.9 |         885 → 892 |
| High | Cold  | 1405 → 1449 | 61.4 → 56.3 |   111.7 → 135 |       2250 → 1048 |
| High | Warm  | 1279 → 1272 | 43.7 → 43.7 | 106.8 → 109.6 |         904 → 912 |
| Eco  | Cold  | 1433 → 1372 | 43.5 → 46.6 |   75.1 → 67.7 |       2317 → 2331 |
| Eco  | Warm  | 1324 → 1250 | 37.5 → 38.3 |     55 → 55.4 |           0 → 878 |

Every landing was observed. No HTTP error status was recorded. A zero GLB time means no new response in the window. The timing cannot prove that all intended tiles were drawn. No median arrival or median p95 regressed by 10%. Cold Auto and High peak intervals did exceed the 10% threshold. Keep this tail gate open. Review shader warm-up, decode and first collision-index work in an isolated trace before assigning a cause. The integrated series preceded the final HSR tactile pads. Park assets were regenerated during the series outside the HSR test location. Developer tooling ran during part of the series. Do not interpret a response-time reduction as a rendering optimization.

## AT12 · [Retained state](../product_audit/FEATURE_IMPROVEMENT_BACKLOG.md#at12--measure-retained-neighbourhood-state)

[Raw laps and attached scene probes](evidence/retention.json) from [e2e/retention.sh](../../e2e/retention.sh). Traverse North, Indiranagar, MG Road and Whitefield, then walk through Swabhiman Park, Service Road crossing and 27th Main twenty times. Collect twice and sample the same final street on each lap. Background the page at lap 10 and return. The browser emitted hidden and visible. The initial four FPS samples coincided with other browser work.

| Quantity                 |      Lap 5 |     Lap 20 |
| ------------------------ | ---------: | ---------: |
| Collected heap           | 163.57 MiB | 161.49 MiB |
| Tile cache               |    140 MiB |    140 MiB |
| Visible texture estimate |     45 MiB |     45 MiB |
| Simulation pool slots    |        325 |        325 |
| Cumulative GLB responses |        184 |        302 |
| Distinct GLB URLs        |        157 |        162 |

Collected heap changed by −1.27% against a +10% investigation gate. The last sample reported 60 FPS at 0.7×, 16.7 ms p95, 47 visible tiles, 2,286,505 visible triangles, 149 pedestrians and 30 vehicles. Simulation tick and pose measurements were 0.50 and 0.71 ms. No failed requests were observed. One live attached Cesium scene appeared before and after a full reload. The CDP probe inspects the current JavaScript realm. Thirteen offscreen canvases of matching dimensions persisted in each sample. This does not establish absence of leaks in a previous realm. No eviction policy was changed.

## Asset and rendering limits

Each park cell adds 3,200 inferred trees and 201,600 canopy triangles in the urban child. Final base plus detail transfers grew by 1,830,272 bytes for -3_1 and 1,952,064 bytes for -3_3 before HTTP encoding. The largest modified GLB is 4,423,712 bytes. Compare the bounded improvement against the extra network and GPU cost before expanding. The park data is streamed. HSR landing pads share 32 m street chunks and are absent in Fly. The offline total of 25,056 triangles at low detail is the entire district, with only nearby chunks active.

See the [audit GPU baseline](../product_audit/PERFORMANCE_BASELINE.md). Draw submissions, visible triangle estimates and CPU frame intervals measure different costs. Browser HUD estimates exclude driver allocations. No hardware GPU utilisation, exact VRAM or device-wide CPU figure is inferred.

## Final production spot checks

[Post-integration samples](evidence/post-integration.json) include two additional cold and warm runs per tier after integrating the crossing details. All twelve landings succeeded. In one Eco cold descent a frame took 261.3 ms. An immediate diagnostic repeat using the Long Animation Frames API peaked at 69 ms in Eco. The largest High sample in that trace was 123 ms. Its longest callback spent 119.5 ms inside the scene render loop at 1.13 seconds. In Auto a 94.9 ms interval occurred about one second into the descent. This predates activation of near-field street chunks at the end of the transition. The observer sees an entire render callback, including engine calls. It cannot identify a specific GPU stall or attribute the earlier isolated 261.3 ms frame. Keep the outlier visible. Do not pool these single runs into the earlier matched comparison.

Additional final-build measurements used [frame-sample.js](../../e2e/frame-sample.js) at clear noon. The [home](evidence/home.json) sample had 303 calls, 6.99 M submitted triangles and 16.8 ms p95. [27th Main](evidence/street.json) reported 517 calls and 12.33 M triangles versus 512 and 12.18 M in the original audit. [390 px](evidence/narrow.json) reported 329 calls and 7.77 M triangles versus 324 and 7.64 M. Both street samples were 60 FPS with 16.7 ms p95. Submission count includes additional passes. The [separate GPU probe](evidence/gpu.json) collected 60 queries after resizing back to desktop with 21.59 ms median and 25.66 ms p95. GPU query duration is measured separately from animation-frame pacing. Scene history differs from the original regional tour. These measurements establish the cost of this sample, not statistical equivalence or sub-16.7 ms GPU time.
