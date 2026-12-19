# Living world review · HSR Layout

[Watch the in-app recording](visuals/world/walk.mp4) · [Matched face crops](visuals/world/portraits.jpg) · [Walk views](visuals/world/walk.jpg) · [Benchmark data](visuals/world/readings.json)

The starting revision was `75f02eb`. The audit found a skinned pedestrian library, a terrain-aware foot solver, a district road graph, four quadruped families and a sprung fleet already in use. The most visible problems were the inverted chest pivot, sharp cheek terminators, group members queuing behind one another, rigid hands, uniform braking, absent birds and an absolute restriction on livestock crossings.

The 88-second reel starts with close pedestrians. Jump to 00:08 for bench gestures, 00:16 for the dog and crow, 00:24 for the pigeon, 00:39 for mixed traffic, 00:55 for steering and 01:14 for the crossing. It contains real-time footage from successive browser checks. Stills use the fixed replay clock.

## Visual comparisons

All screenshots are from the production app through agent-browser. The [reference list](living_world_asset_catalogue.md#reference-collection) identifies the photographs, vehicle specifications and open-world visual target. Location controls and times below use **18 December 2026, Winter, Weekday, 100% population, Clear**, unless stated otherwise. Times are IST. Select **Walk → HSR Layout**, choose the shortcut, then use **Environment → Replay**.

| View and time                                                                                      | Observation and verification                                                                                                                                                                                                        | Remaining difference                                                                                                                 |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [Swabhiman Park, 17:10](visuals/world/portraits.jpg)                                               | Left column shows the starting state. The right shows the new same-tick crops at 93 and 145. Smaller eye reflections and softer cheek response improve the eye sockets and nasal transition.                                        | Hair masks show at the temples. Across the neck, sharp cast shadows still stand out. Faces at arm's length are visibly synthetic.    |
| [Park · benches, 16:00](visuals/world/walk.jpg)                                                    | Two different builds sit together. At ticks 42 and 91 the speaking hand releases and returns to the lap. Fixed elbow angles had pushed a hand inside a leg. The revision solves the wrist from the thigh plane and shoulder height. | Loose cloth, finger contact and the seat of the trousers need corrective shapes. Sitters begin on the bench.                         |
| 27th Main · shopfronts, 08:35                                                                      | Compare foot placement, coordinated shoulders, personal space and bags during a pass. The original park pair still passes the stationary player after the catch-up correction.                                                      | Silhouette variety is constrained by eight primary wardrobe meshes. The arm solver does not detect every finger or bag intersection. |
| [Neighbourhood · verge, 07:15](visuals/world/fauna.jpg)                                            | A dog walks, lowers the haunches, tucks the rear paws and rises. At tick 45 the second sit pass brought the hindquarters closer to the pavement. The rail also supports a crow.                                                     | One canine conformation, smooth coats, short interactions and no full lie-down.                                                      |
| [Park · birds, 16:30](visuals/world/fauna.jpg)                                                     | A pigeon flies to the unoccupied backrest. Check ticks 195–255. An occupied seat excludes the roost, including on initialization in rain.                                                                                           | Nearby traffic can delay an arrival. Flight paths are local arcs.                                                                    |
| [Residential · zebra, 08:15](visuals/world/crossing.jpg)                                           | The cow enters a mapped crossing, a scooter yields and traffic resumes after tail clearance. Both simulation tests and independent browser review checked the encounter.                                                            | Inferred verge widths, discrete turns and simplified road priority. Individual encounters are procedural.                            |
| [19th Main, 11:35 and 08:35, 17th Cross, 08:35](visuals/world/steering.jpg)                        | The white car changes heading, a courier banks through the corner and the sedan approaches under braking. The steering capture script includes the camera drag.                                                                     | Route following still constrains lateral movement. Powered steering, tyre scrub and impacts are approximated or absent.              |
| [Auto-rickshaw route, 07:35 and Service Road · crossing, 17:35 and 20:35](visuals/world/fleet.jpg) | Inspect canopy shading, windscreen reflections, front fork, helmet balance, pedestrians crossing and lights. The wet view is 17th Cross Road at 08:35 with Rain.                                                                    | Body materials remain clean and some drivers and passengers are simplified.                                                          |
| [390 × 844 Walk](visuals/world/mobile.jpg)                                                         | Compact mode retains visible seated poses, pedestrian budgets and touch controls. Also inspected Fly at desktop and 820 × 1080.                                                                                                     | Viewport emulation on desktop Chrome. Physical phones, Safari and sustained low-power GPU behaviour remain unverified.               |

## Cost in the live scene

Performance was sampled before installing the replay clock. The benchmark used agent-browser 0.45.0, headless Chrome 158, 1440 × 864 CSS pixels at Auto and the default 72° field of view. The park's sampled render buffer was 1007 × 604. High quality at 45° was used for close screenshots and most recordings. The three steering videos use their own Walk controls. Video elapsed time and replay ticks are separate. Native recordings retain normal movement timing and have been scaled to 960 × 576.

| View              | FPS | Frame p95 ms | Median calls | Triangle submissions, M | JS heap after GC, MiB | CPU draw update, ms | GPU median, ms |
| ----------------- | --: | -----------: | -----------: | ----------------------: | --------------------: | ------------------: | -------------: |
| Park baseline     |  60 |         16.8 |          364 |                    9.90 |                   126 |                   — |              — |
| Park revised      |  59 |         16.8 |          368 |                   10.00 |                   134 |                0.89 |          10.53 |
| Bench             |  59 |         16.7 |          299 |                   13.44 |                   131 |                0.83 |          14.83 |
| Dog and crow      |  59 |         16.8 |          364 |                   12.35 |                   141 |                0.82 |          14.22 |
| Cow crossing      |  60 |         16.7 |          260 |                    7.21 |                   134 |                0.54 |           9.67 |
| Service Road      |  59 |         16.7 |          245 |                    4.42 |                   129 |                0.86 |           7.70 |
| Night             |  59 |         16.8 |           52 |                    1.03 |                   123 |                0.70 |           4.34 |
| Rain              |  59 |         16.8 |          109 |                    2.96 |                   121 |                0.55 |           6.52 |
| Auto              |  60 |         16.7 |          293 |                    8.46 |                   131 |                0.45 |              — |
| Mobile-sized Walk |  60 |         16.7 |          197 |                    8.64 |                     — |                0.39 |              — |

- The native frame sampler counts the entire scene, including shadow and offscreen passes. Samples run for about 3.5 seconds. The separate GPU probe uses 60 non-disjoint WebGL timer queries from the first draw through the end of the rendering callback. A dash indicates no comparable query. Driver memory is unavailable. CPU draw update is the activity panel's rolling mean for interpolation, pose, lighting and model submission, excluding the subsequent GPU work. The revised park tick read 0.5 ms.
- The [existing budgets](realism_benchmark.md) include 320 calls and seven million triangle submissions. The park already exceeded both. The current release still exceeds the geometry budget at most daylight stops. The revised park added four median calls and 8 MiB after collection. A concurrent review run saw 56 FPS and 33.3 ms p95 there. An extra pigeon recording pass also measured 56 FPS with 306 MiB before collection, 138 MiB after and 173.5 ms p95 GLB requests. Cold-load and concurrency spikes remain open.
- Four circuits of five destinations produced 375 rider pool slots throughout. Collected heap was 142, 149, 147 and 146 MiB. A second run after lifecycle changes measured 144, 147, 145 and 154 MiB. All recorded circuits had zero failed resource responses. These runs bound observed demand over 20 visits each. They cannot establish a long-session leak rate.
- No shader compilation, lost context, HTTP failure or uncaught browser error was observed in the successful visual runs. The mobile smoke test now waits for the active Walk control because the desktop altitude text is hidden at the narrow viewport.

## Reproduce

From the repository root, start the production app with `pnpm build` and `pnpm start --port 3130`. Supply fresh output directories.

```sh
export ATLAS_URL=http://localhost:3130
sh e2e/realism.sh /tmp/atlas-world-views world
sh e2e/steering.sh /tmp/atlas-world-turns
sh e2e/world-soak.sh /tmp/atlas-world-memory
pnpm test --maxWorkers=2
python -B -m unittest discover -s pipeline -p '*_test.py'
```

## Verification record

The final production build, type check, lint, formatting, locked install and production dependency audit passed. The suite ran 349 Vitest cases, 115 pipeline cases, two capture-report tests and the browser exploration script. The production and development servers were each opened with agent-browser. The matched views, repeated-location circuit, extended crossing and perch recordings, and three steering sequences were checked separately.

The independent review reproduced the zebra encounter and found that residual alertness could trigger route reversal during a voluntary rest. A second review identified occupants retained across an Eco switch and late-night clock changes. The controller now distinguishes voluntary pauses, drops negligible alerts, resets distant cues and enforces seat capacity on existing occupants. Targeted tests cover those cases. The final wrist solver and capacity correction were tested by the implementing supervisor after review.

## Next priorities

1. Separate terrain, vegetation, shadow and dynamic mesh costs before changing LOD. Reduce the daylight triangle budget and profile cold loading on a physical phone.
2. Improve eyelids, skin microstructure, neck and hair cutouts. Check a wider blend-shape set with consented, redistributable source material. Add secondary cloth shapes for seated hips and articulated hands.
3. Connect benches to reachable approach paths for sit and rise transitions. Extend boarding, passenger poses, vendor interactions and actual signal timing where evidence is available.
4. Verify more dog body proportions, hindquarter deformation and resting poses, then add sound events shared with flight and ground avoidance. Current threat signals come from motion and proximity.
