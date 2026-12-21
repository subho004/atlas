# Follow-up on the seven open and eighteen deferred items

Use the [registry](TASK_REGISTRY.md) for current decisions. The original release reports are historical snapshots. Browser replays used agent-browser and the production app on port 3130. Run each shell script from the repository root with a fresh directory as the first argument. Mobile results use resized Chromium.

## Walking and recognition

- I04 and I07 have [contact fixtures and in-world replays](CONTACT.md). Keep the other nine shopfronts on the visual checklist.
- I08 used [ten randomized, HUD-hidden pairs](../../e2e/blind-frontage.sh). One independent visual reviewer matched all ten before seeing the key. In order, the aerial answers were D A C B E H J G I F. Road geometry was a clue. No equivalent historical deck exists to isolate façade improvements.
- I09 and I15 have [Cubbon and weather captures](PARK_WEATHER.md). The diagonal in the aerial view remains.
- I25 removes an idle suggestion after five metres of horizontal displacement. [First movement](../../e2e/first-move.sh) preserved access to Walk and search at 390 and 1280 px. A usability study remains outstanding.
- I35 is available at [the trial URL](http://localhost:3130/?walker=skinned). The [blinded comparison](../../e2e/walker-trial.sh) used the existing casual pedestrian skin, 822,764 bytes, and the default rigid walker, 659,384 bytes. One reviewer preferred [A](evidence/skinned-stride.jpg) over [B](evidence/rigid-stride.jpg) for elbow, shoulder and hand shape. Both trailing legs looked stiff. Clothing differs. Both short samples reached 40 FPS and 50 ms p95, with 418 versus 483 draw calls. A concurrent browser run reached 83.3 ms p95 for the trial. Keep the default pending repeated measurements and continuous heel-roll inspection.

## Traffic

I05 used [60, 245 and 700 m](../../e2e/junctions.sh) at Service Road and Hebbal. The lowest frame shifts away from the target because height changes keep the eye over the same ground position. Ground details are streamed only in Walk. The full release test checks each endpoint against roads and obstructions. Additional lateral samples and up to half a metre of setback give 887 pairs, 317 singles and 44 omissions. No lane topology or flyover elevations were inferred.

I17 and I19 used 20 crossing seeds and nine 60-second traffic traces. Reproduce with `ATLAS_TRACES=1 pnpm exec vitest run crossings.test.ts queues.test.ts --silent=false`. All walkers released in 2.70–4.70 seconds with 1.14–1.35 m rear clearance. A walker now tracks the blocking vehicle. In each cell below the numbers are distinct motors changing edges, motors moving again after a stop, and longest observed blockage in seconds. At 5 Hz there were zero sampled overlaps. This cannot exclude contact between samples or prove each queue cleared.

| Friday IST | Residential zebra | Outer Ring Road buses | Service Road crossing |
| ---------- | ----------------- | --------------------- | --------------------- |
| 08:35      | 26 / 11 / 6.2     | 30 / 23 / 10          | 31 / 23 / 30.6        |
| 13:35      | 12 / 1 / 3        | 28 / 9 / 4.6          | 31 / 19 / 20          |
| 19:35      | 16 / 5 / 2.6      | 30 / 15 / 8.8         | 35 / 27 / 31.6        |

The 08:35 browser run visited all three streets. I18 compared the Yellow Line viaduct cow with and without a player approach. A separate 20 Hz solver test measured 4.08–16.19 mm extra torso clearance across four species. It is hard to see this small change in stills.

## Transfer

I26 uses B to switch between a rear seat and chase view. A recorded Service Road ride stopped for pedestrians and turned right, progressing from 145 m to 106 m remaining. Browser checks covered one auto at 1360 and 390 px. Pool tests cover the auto and electric auto variants. There is no third released variant.

I27 and I32 used [three Madavara entrances](../../e2e/station-access.sh). All three show the missing walking link, straight-line estimate and correct OSM node. One is across a divided road. The feed has 235 gate points across 83 stations. The ride event can prove distance and the exit event names a vehicle type. A crossing observation cannot establish that the player crossed. Keep the transfer mission blocked until a verified approach graph and ordered player crossing events exist.

## Places and camera

- I13 added filtered variation to 14 roof colours. HSR and Koramangala rendered at 60, 270 and 700 m. HSR has the perimeter mask. The oblique Koramangala view needs recentering and motion inspection at the outer two heights.
- I14 uses the existing bank mask in HSR. Agara in Fly, on the trail, swimming and in rain passed after reducing grey sheen. A polygon edge remains. Yelahanka lacks the same mask.
- I16 and I28 have [night and construction replays](NIGHT_AND_SITE.md).
- I29 uses [a fictional fruit counter](../../e2e/fruit-counter.sh) on the street side of a solid display. 23:30 blocked collection, noon allowed it, returning to the pavement earned Market runner and reload retained completion. There is no verified interior.
- I31 uses the flight-level menu to save start and end views during a flight. [Replay](../../e2e/flight-shot.sh) completed two 245 to 60 m descents, reversed and yielded to manual input. A separate high-altitude interruption regression reproduced a 760 m snap and now limits arc rise to remaining headroom.
- I33 [completed Dawn rambler](../../e2e/dawn.sh) at Agara. Walk backwards along the rail if a pedestrian blocks the forward path. Only dry steps during the 06:00 hour within 45 m of a mapped water boundary and inside the objective radius count.
- I23 validates tile references, boxes and file headers in staging before replacement. I34 and I36 have [scope decisions](SCOPE.md).

## Descent

I06 keeps the [original 120-run comparison](PERFORMANCE_TRACKER.md) separate from [two diagnostic passes](evidence/descent-follow-up.json) using one pair per tier. The observer in [the probe](../../e2e/descent.js) reports long animation frames when available. All 12 landings succeeded with no reported HTTP errors. Frame intervals below are in milliseconds.

| Tier | First cold worst | Repeat cold worst | Repeat cold p95 | Repeat warm p95 |
| ---- | ---------------: | ----------------: | --------------: | --------------: |
| Auto |             78.5 |              86.3 |            39.4 |            30.7 |
| High |            609.4 |              94.4 |            63.6 |            52.8 |
| Eco  |            631.0 |              72.3 |            50.9 |            38.6 |

The first High and Eco stalls occurred in animation callbacks around 1.1 seconds after requesting Walk. Neither recurred on the final build. The last change between builds affects only street approach placement. No causal attribution or closure is justified. A browser trace with renderer and GPU tracks during a spike is the next useful measurement.

## Release checks

The production build and static Cloudflare export passed. The staging check validated 192 HSR tiles and 2,296 regional tiles across a 14,194-file export. The full test run passed 872 tests in 130 files.
