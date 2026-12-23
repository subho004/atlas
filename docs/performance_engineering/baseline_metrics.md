# Baseline

Measured on an Apple M4 (10 cores, 16 GB), Chromium 158 with ANGLE Metal, 1280 × 760, DPR 1, headless agent-browser 0.45.0, production `next start` on localhost. Raw data: [`baseline/`](baseline/).

| Scene                    |  FPS | CPU per frame, p50 ms | Draw calls | Triangles (M) |
| ------------------------ | ---: | --------------------: | ---------: | ------------: |
| Flight, 245 m            | 59.8 |                   3.1 |        269 |           5.8 |
| Flight, 700 m            | 59.9 |                   3.5 |        433 |          13.3 |
| Walk, street             | 59.9 |                   8.8 |        352 |           9.1 |
| Walk, third person       | 59.7 |                   9.5 |        591 |          10.1 |
| Traffic, Outer Ring Road | 59.8 |                   9.8 |        388 |          10.5 |

- Cold load: ready in about 1.3 s on localhost, 9.2 s at 20 Mbps with 60 ms latency. 73 requests, 25.5 MB.
- With the CPU slowed four times, walking ran at 21–23 FPS with 42–45 ms of CPU per frame.
- A CPU profile while walking put 17% of samples in `Matrix4.multiplyTransformation` and most of the rest of the engine time in skeleton updates.
- Shadows submitted about 6.7 of 8.7 million triangles in that view but did not change CPU time.

The vsync cap hides headroom on this machine, so CPU time per frame is the primary measure. These are not physical low-end devices.
