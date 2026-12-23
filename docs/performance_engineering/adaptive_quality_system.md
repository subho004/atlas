# Adaptive quality

`engine/capability.ts` picks where Auto starts. `engine/quality.ts` then follows measured frame rate and p95 once a second.

| Tier | Resolution          | Screen error | Extras                                             |
| ---- | ------------------- | -----------: | -------------------------------------------------- |
| 0    | 0.7×                |           18 | after 5 s low: 1024 shadows and Eco detail budgets |
| 1    | 1×                  |           12 |                                                    |
| 2    | 1.3× (1.25× narrow) |            8 |                                                    |

- Start at 0 for a software renderer, a maximum texture below 8192, four or fewer cores, or 4 GB or less reported memory. Otherwise start at 1. No user-agent test.
- Down: below 34 FPS, p95 over 42 ms, or below 46 FPS at tier 2. Up: 10 good seconds. If a step up does not hold, the wait triples to at most 120 s.
- Loading seconds and the first sample after a hidden tab are ignored.
- **High** and **Eco** in Environment override Auto as before.
- A frame pacer (`engine/pacer.ts`) replaces the old limiter, which by its arithmetic held a 60 FPS cap to 37.5 FPS at 75 Hz and 48 FPS at 144 Hz, and kept Auto from reaching tier 2 there.

At tier 0, sustained only, fewer distant people, birds and roof details are drawn and shadow edges are softer. That is the one intended visual reduction.
