# Performance baseline

Production Atlas on localhost:3130, 20 December 2026. Headless Chrome 158, macOS user agent, ten logical processors exposed. Default quality, 1280 × 800 unless specified, 18 December 2026 noon IST, Clear, paused simulation clock. These runs measure the browser here. Neither resizing nor device emulation reproduces phone thermals or integrated GPU pressure.

## Results

| Run and view                                                        | FPS | Frames | median / p95 ms | median calls | median triangles | JS heap MiB | cumulative transfer MiB | GLB requests / p95 ms |
| ------------------------------------------------------------------- | --: | -----: | --------------- | -----------: | ---------------: | ----------: | ----------------------: | --------------------- |
| A [HSR initial Fly](evidence/performance/home.json)                 |  60 |    211 | 16.7 / 16.7     |          301 |        6,992,945 |         299 |                     4.1 | 27 / 92.4             |
| B [North 1300 m](evidence/performance/north.json)                   |  60 |    210 | 16.7 / 16.8     |          125 |        4,064,045 |         124 |                    14.8 | 38 / 94.6             |
| B [Whitefield 270 m](evidence/performance/east-detail.json)         |  60 |    210 | 16.7 / 16.7     |           91 |        1,071,293 |         258 |                    18.8 | 43 / 94.1             |
| B [27th Main Walk](evidence/performance/street.json)                |  60 |    210 | 16.7 / 16.8     |          512 |       12,179,699 |         210 |                    41.3 | 135 / 88.9            |
| B [same street resized 390 × 844](evidence/performance/narrow.json) |  60 |    210 | 16.7 / 16.7     |          324 |        7,635,040 |         217 |                    41.4 | 136 / 88.9            |

[GPU timer A](evidence/performance/gpu.json) collected 60 home samples, median 8.27 ms, p95 12.93 ms. It times commands from first instrumented draw through the containing animation callback. It cannot establish street GPU time, display latency or VRAM. Do not subtract these independent samples from frame time to estimate CPU.

[Street life](evidence/performance/telemetry.jpg) showed 149 pedestrians, 44 vehicles, 18 detailed, 4 crossing and 337 pool slots, 0.70 ms/tick and 0.74 ms/pose. A single HUD reading excludes the rest of the main thread. Pool slots are capacity. [Run A](evidence/performance/run.json) and [B](evidence/performance/run2.json) record UA, concurrency, loadEventEnd and elapsed navigation time at the readiness probe in ms. Reload load events at 59 and 53 ms preceded the probes at 1131 and 1076 ms. Neither measures cold first usable street. Local transfer excludes cached bodies.

## Reproduction and controls

1. In a fresh agent-browser session open the production URL with precise memory info and exposed GC enabled for the test only. Set viewport and reload. Wait for data-altitude and no status overlay. Increase resource timing buffer to 12000. Set Environment as above.
2. After at least 1.5 s settling evaluate [frame-sample.js](../../e2e/frame-sample.js) for 3.5 s per view. Medians include shadow, offscreen and instanced submissions. Triangle totals count TRIANGLES only and include repeated passes. They are not unique meshes. [Resource timing](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming) is cumulative per navigation, including the GLB duration percentile. No retained HTTP status ≥400 here.
3. Run A sampled home then [gpu-sample.js](../../e2e/gpu-sample.js). Later frame attempts failed with insufficient submissions even at street level. The GPU helper assigns restored functions on the context, which can shadow subsequent prototype hooks. Discard those failed frame readings. In fresh B skip GPU entirely, visit North then East → Whitefield, R, Walk, M → 27th Main shopfronts and resize. The identical 60 FPS ceiling cannot rank faster frames.
4. Separately in A after North, Indiranagar, MG Road and Whitefield, reset with R and Walk. Visit Swabhiman Park, Service Road crossing and 27th Main in order three times, waiting 2.5 s per stop. At each lap end run GC, wait 400 ms, collect again, read performance.memory.usedJSHeapSize and retained resources.

| Lap                                  | heap bytes | GLBs | transfer MiB | HTTP errors |
| ------------------------------------ | ---------: | ---: | -----------: | ----------: |
| [1](evidence/performance/lap-1.json) |  162640958 |  157 |        52.61 |           0 |
| [2](evidence/performance/lap-2.json) |  172261807 |  167 |        52.94 |           0 |
| [3](evidence/performance/lap-3.json) |  174956183 |  178 |        53.43 |           0 |

Heap grew by 11.75 MiB after collection, mostly on lap two. Cache warming and retained objects remain competing explanations. No leak diagnosis. AT12 requires longer runs with owner-level snapshots. AT06 prioritizes the transition into the much heavier street view. A 60 Hz interval is 16.67 ms, 30 Hz 33.33 ms. Compare p95 against those targets on real devices before adding near meshes. See [technical gates](TECHNICAL_OPPORTUNITIES.md). Unmeasured risks include cold CDN latency, context recovery, thermal throttling, worker memory, high DPR, texture residency and input stalls while decoding. Existing local out tree counted 14,193 files, not an upload manifest. Check actual deploy count and individual asset sizes against [Workers limits](https://developers.cloudflare.com/workers/static-assets/platform/limits/) before increasing coverage.
