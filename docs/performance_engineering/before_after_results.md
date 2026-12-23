# Before and after

"Before" is commit `751bf43`; "after" is this change. Both were production builds on the same Apple M4, served on two ports and measured one at a time (the 10-minute heap runs excepted). Method: [benchmarking guide](benchmarking_guide.md).

## CPU per frame, unthrottled (ms, p50 / p95)

| Scene                    |     Before |     After |
| ------------------------ | ---------: | --------: |
| Walk, street             |  7.7 / 8.4 | 4.7 / 5.7 |
| Walk, moving             |  7.6 / 8.5 | 4.6 / 5.6 |
| Walk, third person       |  7.1 / 8.5 | 4.6 / 5.7 |
| Traffic, Outer Ring Road | 9.6 / 10.5 | 5.0 / 6.1 |
| Auto route               |  5.5 / 6.3 | 3.9 / 5.2 |
| Flight, 245 m            |  3.1 / 4.4 | 3.1 / 4.8 |
| Flight, 700 m            |  3.5 / 4.4 | 3.6 / 4.6 |

Both builds sit at the 60 FPS cap here. Flight and region jumps are unchanged within noise. An earlier pass measured walking at 8.8–9.8 ms before.

## CPU slowed four times

| Scene              | FPS         | CPU p50, ms |
| ------------------ | ----------- | ----------- |
| Walk, street       | 21.5 → 59.4 | 45.2 → 10.2 |
| Walk, moving       | 23.1 → 59.4 | 41.8 → 9.9  |
| Walk, third person | 21.7 → 58.8 | 44.1 → 11.4 |
| Traffic            | 29.8 → 59.6 | 31.4 → 8.4  |
| Auto route         | 52.0 → 59.9 | 18.4 → 9.3  |

This run predates the review fixes, which do not touch per-frame work.

## Loading

| Measure                                | Before |     After |
| -------------------------------------- | -----: | --------: |
| Cold ready, 20 Mbps and 60 ms (3 runs) |  9.2 s | 6.2–7.4 s |
| Warm ready, same line                  |  1.2 s |     1.1 s |
| Cold ready, localhost (median of 7)    | 1.28 s |    1.29 s |
| Warm ready, localhost (median of 7)    | 0.82 s |    0.83 s |

The preloads help only where the network is the limit.

## GPU and visuals

- GPU time (timer query) matches in walking, traffic, driving and 700 m flight, within 0.3 ms.
- The first flight view measures 7.0 → 11.4 ms because four seconds after loading the old build still rendered at 896 × 532, having downgraded itself on loading stalls. The new one renders the full 1280 × 760.
- The same street view selected identical tiles and triangles.
- Screenshots: [walk before](visuals/walk-third-person-before.jpg), [after](visuals/walk-third-person-after.jpg); [700 m before](visuals/aerial-700-before.jpg), [after](visuals/aerial-700-after.jpg); [traffic before](visuals/traffic-ring-road-before.jpg), [after](visuals/traffic-ring-road-after.jpg). Moving actors differ between runs, so they were compared by eye, not by pixel.

## Backlog round

"Before" here is commit `a9f414a`.

### Shadow cascade culling

Frozen frames, identical with culling on and off (0 changed pixels):

| View                         | Draws     | Triangles, millions | GPU ms      |
| ---------------------------- | --------- | ------------------- | ----------- |
| Flight 245 m                 | 349 → 181 | 10.8 → 4.5          | 17.3 → 13.9 |
| Flight 700 m                 | 449 → 212 | 13.4 → 5.5          | 19.1 → 15.3 |
| Straight down, 700 m         | 184 → 118 | 4.7 → 2.2           | 11.4 → 10.2 |
| Walking, third-person flight | unchanged | unchanged           | unchanged   |

GPU times are from paired samples on an Apple M4. CPU per frame in flight and on foot is unchanged ([run](after/backlog.json)).

### Downloads

| Item                                     | Saving                                               |
| ---------------------------------------- | ---------------------------------------------------- |
| Physics as `.wasm`, on first walk (gzip) | 444 KB                                               |
| Three images as lossless WebP            | 2.9 MB                                               |
| `.glb` compression on the live host      | about half of model and tile bytes, not yet deployed |

## Load-time round

Local production builds on an Apple M4; "before" is commit `17f59ad`. Medians of eight repeat loads.

| Measure                             |    Before |       After |
| ----------------------------------- | --------: | ----------: |
| Repeat visit, view ready            |    0.90 s |      0.82 s |
| Repeat visit, main thread blocked   |    0.38 s |      0.20 s |
| Time in texture uploads             |    0.27 s |      0.10 s |
| First visit, view ready (two runs)  | 1.3–1.5 s |       1.2 s |
| Still of the opening view on screen |      none | about 0.1 s |

- Only the custom shader textures decode off the main thread. Material textures (lake, street detail, fleet sheet) load as before: Cesium clones material uniforms, which drops the change.
- Uploaded texture bytes match, and screenshots differ only in moving vehicles, trees and water.
- Rejected: KTX2 (lossy, needs a new encoder) and reordering shader compilation (inside CesiumJS).

### Exported site

Both exports served locally with their own `_headers` and `_redirects` rules and 50 ms added to each request. "Before" is `17f59ad`; "after" adds versioned paths, background decoding and the still.

| Repeat visit, median | Before |  After |
| -------------------- | -----: | -----: |
| View ready           | 1.10 s | 0.85 s |
| Main thread blocked  | 0.45 s | 0.19 s |

- On a repeat visit, 76 of 78 requests came from the browser cache with no server check; the other two were the still and the icon.
- Walking and the map loaded with no failed requests. Old `/atlas/` and `/cesium/` links redirect.
- This stand-in is not Cloudflare. Confirm the headers and redirects with `curl` after deploying.
