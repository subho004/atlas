# Bengaluru implementation progress

See the [citywide implementation log](bengaluru_implementation_progress.md) and [coverage matrix](bengaluru_coverage_matrix.md) for the current release. The measurements below document the original HSR test area.

## HSR baseline

## Street interactions and articulated rigs

The [living world review](living_world_quality_tracker.md) records the matched captures, memory circuits and release checks. New Walk views cover the residential crossing, a neighbourhood verge, park benches and birds. At the existing Swabhiman Park camera the revised crowd added four median calls and 8 MiB after collection. Frame p95 remained 16.8 ms in the isolated run. See [what changed in the rig](living_world_anatomy.md) and [the role of each source](living_world_asset_catalogue.md).

19 December 2026 · [Interactive before and after](visuals/index.html) · [Reference photos](visual_quality_tracker.md) · [Decisions](technical_decisions.md) · [Roadmap](implementation_roadmap.md)

Open the HTML locally in a browser. Drag the divider or focus the slider and use the arrow keys. These are JPEG copies of actual agent-browser screenshots. The saved camera presets are repeatable. Wind, swimming displacement, asset arrival and adaptive resolution can vary. Additional views show the [shop](visuals/after-market.jpg), [rickshaw](visuals/after-yield.jpg), [tablet](visuals/after-tablet.jpg) and [phone](visuals/after-mobile.jpg).

## Bengaluru vehicle variety

19 December 2026 · [Matched Walk comparison](visuals/living/fleet-comparison.jpg) · [Six street views](visuals/living/fleet.jpg) · [Trip and model selection](living_city.md#bengaluru-street-fleet)

The [regression sample](../src/features/atlas/engine/living/variety.test.ts) covers the same thirteen HSR place and time combinations before and after. It moved from 18 to 34 distinct vehicle bodies. The new sample has 727 two-wheelers across ten profiles in 988 observations. A wider check at eight Walk cameras, every 15 minutes from 08:35 IST on 18 December for 24 hours with the Weekday profile, observed 34,928 vehicles across 38 models. The 07:15 school approach at district coordinates (−199.01, −293.04) supplied the final school-bus profile. No initial lane-width or first-turn violations were found. These counts describe the simulation.

`sh e2e/realism.sh /tmp/atlas-fleet-stills fleet` ran seven isolated Chromium Walk replays with agent-browser on a production build. The 39 screenshots include 32 fixed-tick views and seven initial frames. Network logs show 29 different vehicle GLBs across the visits. The following short 1440 × 864 samples used automatic quality before the replay clock and 45° camera zoom. The frame sampler counts WebGL submissions. Heap figures are after explicit garbage collection in the test browser.

| Place and time (IST)      | FPS | p95 frame time | Calls | JS heap |
| ------------------------- | --: | -------------: | ----: | ------: |
| Outer Ring Road 08:35     |  60 |        16.7 ms |   199 | 134 MiB |
| Service Road 12:30        |  60 |        16.7 ms |   172 | 127 MiB |
| Service Road 17:35        |  60 |        16.8 ms |   250 | 128 MiB |
| Service Road 13:35        |  60 |        16.7 ms |   164 | 129 MiB |
| Auto-rickshaw route 07:35 |  60 |        16.7 ms |   291 | 130 MiB |
| Outer Ring Road 15:05     |  60 |        16.8 ms |   185 | 129 MiB |
| 17th Cross Road 07:50     |  60 |        16.7 ms |   461 | 127 MiB |

With two other 3D tabs running, the first three samples had dropped to 39–42 FPS. With one active tab, Fly measured 60 FPS and 110 median submissions at 270 m. The 103 m descent and night views also reached 60 FPS. The 820 × 1180 tablet and 390 × 844 phone checks used the same desktop Chromium renderer. Night Walk at 1280 × 760 reached 57 FPS. No console, resource or WebGL errors appeared on these runs. These samples do not establish sustained performance on physical phones.

The 3,164 parked vehicles keep their collision rectangles. The new profiles reduce geometry from 8,634,280 to 8,338,952 triangles across the near layer but increase compressed tiles by 4,347,164 bytes across the district. The view baker checks all 507 cells. An independent pixel check found front and rear light masks on all 39 bodies and no lamp centres below ground in any of the 468 street projections. The auto-rickshaw viewpoint moved 3.92 m along the same verge to clear a pole.

The first 10-minute rainy rush run on 19th Main failed the motion threshold. The generator was adding new vehicles to queues. Deferring spawns on backed-up approaches raised the share of nearby vehicle samples moving faster than 0.2 m/s from 44.4% to 55.7%. The longest observed wait there fell from 32.3 to 28.1 seconds. Lower arrival counts contribute to the improvement. The [flow suite](../src/features/atlas/engine/living/flow.test.ts) passed all eight Walk viewpoints at 08:35, 11:59 and rainy 18:15 with `ATLAS_WALK_VIEWS=1 ATLAS_SOAK=1`. Across 24 ten-minute simulations the lowest moving fraction was 51.8%, longest observed wait was 44.8 seconds and peak pool count was 247. No overlap was detected at the five-second sampling interval. Agent-browser then revisited the rainy junction, Outer Ring Road and Service Road.

## Automatic Yellow Line service

19 December 2026 · [Schedule and limits](living_city.md#yellow-line-timetable) · [Fly](visuals/living/rail.jpg) · [Walk](visuals/living/walk-rail.jpg) · [Phone board](visuals/living/departures.jpg)

The original train moved while the clock was paused. Chromium through agent-browser on the production server now holds both trains through a five-second pause at 08:36:45 IST on 18 December 2026. Street replay and a repeat visit preserve their positions. At 1× the trains moved past each other. The Walk frame shows the passing train at 08:36:45 and the Fly frame shows the pair at 08:37. At 02:30 the same track was clear.

The 1280 × 760 Fly sample with both trains in view measured 59 FPS over 207 frames, 16.7 ms p95 frame time, 493 median draw submissions and 112 MiB reported JavaScript heap. No failed resources appeared in the sample. These numbers describe one desktop run. The 320 × 640 and 390 × 844 viewport checks covered the overnight service, Sunday restart, early Monday boarding and Holiday override. The 820 × 1060 run covered 600×, Pause and Live time. The final browser run logged no page errors or failed resource responses.

## Sun path and time controls

19 December 2026 · [Sunrise recording](visuals/realism/sunrise.mp4) · [Rooftop shadow comparison](visuals/realism/shadows.jpg) · [Clock and rendering](runtime.md#solar-time)

The original 06:15 IST capture on 20 March showed the disc before sunrise. In the repeat capture the sky brightens before the disc appears. For the recording, set Fly to 60 m, face east, choose 20 March 2026 at 06:10, use Clear weather and select 600×. The clip covers about 95 simulated minutes. The dawn fog artefact disappeared when the second fog pass was disabled.

The four High quality frames face north at 60 m. On 22 December 2026 at 07:45, 12:18 and 16:30 the tank shadows point northwest, north and northeast. The last frame at 12:21 on 21 June shows the shorter shadow to the south. In the Environment panel, 12:22 on 21 June measured 79° altitude and 359° bearing. At 12:18 on 22 December it measured 54° and 180°. Reference checks used [Bengaluru in June](https://www.timeanddate.com/sun/india/bengaluru?month=6) and [December](https://www.timeanddate.com/sun/india/bengaluru?month=12) and [USNO horizontal coordinates](https://aa.usno.navy.mil/faq/alt_az).

Chromium via agent-browser on the local production server covered pause, year rollover, the upper date limit, return to live time and a Walk sunset on an 820 × 1060 viewport. At 320 and 390 px wide, the clock controls fit without horizontal scrolling and supported keyboard navigation. These checks used desktop hardware.

A 25.2 second playback at 3600× ran from dawn through the next morning in Fly, 1280 × 760, Auto. Over 59 interior samples the minute display advanced 23 hours and 10 minutes in 23.20 seconds, about 3595× at HUD precision. Median reported FPS was 60 on this host. A separate Outer Ring Road ride retained the vehicle through playback, pause, a date change into the monsoon and a return to Live time.

## Delivery work and office outfits

19 December 2026 · [Before and after](visuals/realism/workwear-comparison.jpg) · [Couriers](visuals/realism/couriers.jpg) · [Commuters](visuals/realism/commuters.jpg) · [Browser readings](visuals/realism/workwear.json) · [Replay instructions](living_city.md#couriers-and-commuters)

The meal draw now includes sidewalks leading to restaurant doors. Of 1,255 walk edges leading to a dining spur, 1,028 carry residential zoning. The original rush-hour office draw and rain draw could consume every walking delivery candidate at restaurants. The revised draw keeps the actor caps, prevents family-group assignments and updates uncommitted turns after pickup.

### Population samples

Using the 18 December 2026 Clear Weekday replay at 100% density, we counted initial occupants within 55 m of 19th Main cafés, 19th Main Road, 17th Cross, Go Pizza, Udupi Food Park, Nandini Milk Shop, Urban Vault and 27th Main shopfronts. The counts sum observations across views, including any overlap. They describe the simulation only.

| IST   | Walking couriers before → after | Riding couriers before → after | Office workers before → after |
| ----- | ------------------------------- | ------------------------------ | ----------------------------- |
| 08:45 | 0 → 29                          | 4 → 11                         | 181 → 158                     |
| 13:15 | 27 → 35                         | 6 → 7                          | 52 → 41                       |
| 18:30 | 0 → 38                          | 3 → 6                          | 267 → 229                     |
| 20:15 | 25 → 34                         | 2 → 4                          | 52 → 45                       |

Across 32 samples, total nonmotor observations stayed at 1,400 and motor observations at 213. Family-group delivery assignments fell from 17 to zero. The shared pedestrian meshes and portraits grew from 6.14 to 6.46 MiB. The updated courier bike has 6,208 triangles. Every pedestrian still uses one primitive and 23 joints. The largest has 23,914 triangles.

### Delivery and office checks

The independent review found an obsolete turn after a pickup, a midday overlap between freight and bike draws, a backpack clipping through rider shoulders, competing lid faces and a distant daypack in the wrong pigment. The second review checked the fixes against the code, released geometry and browser crops.

With `ATLAS_SOAK=1 ATLAS_WALK_VIEWS=1 pnpm exec vitest run src/features/atlas/engine/living/flow.test.ts --reporter verbose`, all 24 ten-minute traffic cases passed. The highest simulation pool count was 247 against a cap of 248. The longest sampled driver wait was 43.7 seconds near the cafés in evening rain. Only 45.5% of driver samples were moving at 19th Main Road in that scenario, near the 45% floor. Queueing remains visible.

The workwear suite recorded 58 fixed ticks and 11 live samples in agent-browser 0.45.0 with Chromium 158. No failed requests, browser exceptions or shader errors were reported. The 72° Auto samples ranged from 45 to 60 FPS, with 121–138 MiB of JS heap after requested collection. The 45° High screenshots are for visual inspection. The early samples overlapped a CPU traffic test. Several streets still exceed the frame submission, triangle and GLB latency targets. The shopfront sample reached 50 ms p95 and the afternoon 17th Cross sample reached 325 MiB before falling to 130 MiB after collection.

In separate fresh tabs after the traffic test ended, shopfronts measured 50 FPS and 33.4 ms p95 at the same 491 calls. The 17th Cross repeat measured 58 FPS and 16.8 ms p95, 139 MiB during sampling and 130 MiB after collection. The initial 325 MiB observation did not repeat. The initial frame sample and the later explicit collection are separate readings, so their difference cannot be attributed solely to the collector.

A separate 820 × 1180 Walk tab revisited these four streets three times at 18:15 IST. The table gives JS heap in MiB after requested collection, using the same 2.25-second settling interval as `e2e/tour.sh`.

| View                 | Lap 1 | Lap 2 | Lap 3 |
| -------------------- | ----- | ----- | ----- |
| 27th Main shopfronts | 273   | 169   | 171   |
| Swabhiman Park       | 145   | 147   | 147   |
| 17th Cross Road      | 148   | 170   | 173   |
| 19th Main cafés      | 141   | 151   | 157   |

The first cold shopfront sample exceeded 220 MiB even after collection. The modest rise at the cafés merits a longer test. These short runs cannot establish long-term retention or GPU memory use.

## Pedestrian fit and motion

19 December 2026 · [Matched Walk captures](visual_quality_tracker.md#hair-necks-and-shirts) · [Browser readings](visuals/realism/wardrobe.json) · [Rig decisions](technical_decisions.md#pedestrian-fit-and-hair-movement)

Eight outfits now have eight distinct hair sources, necklines and sleeve lengths. An intermediate build stretched one folded collar across the throat. The revised leaf starts at the collar stand and a test checks every shirt opening. The final strand test checks roots against the underlying triangles after deformation. Across 1,392 roots, independent measurements found a worst gap below 0.001 mm. This checks attachment. Individual pixels can still disappear at the hairline.

The eight GLBs and portraits together grew from 5.81 to 6.14 MiB, down from 6.42 MiB during development. The final models have 18,562–22,894 triangles, one primitive and 23 joints each. The near model pool still holds at most 26 people. The distant mask atlas retains 448 entries and distinguishes eight side silhouettes.

These 3.5-second Auto samples used agent-browser 0.45.0 with Chromium 158 at 1440 × 864, first on `c9a40cf` and then on `b0ccb1a`. Counts include the whole scene and shadow passes. High inspection screenshots were taken separately.

| View           | FPS     | p95 frame ms | Median calls | Median triangles        | JS heap after collection, MiB | p95 GLB ms    |
| -------------- | ------- | ------------ | ------------ | ----------------------- | ----------------------------- | ------------- |
| Swabhiman Park | 59 → 57 | 16.8 → 33.3  | 363 → 363    | 9,839,642 → 9,898,540   | 127 → 126                     | 102.4 → 198.7 |
| 27th Main      | 51 → 50 | 33.4 → 33.4  | 491 → 491    | 12,825,027 → 12,863,315 | 124 → 125                     | 144.2 → 140.4 |

Both views exceeded the draw, triangle and GLB latency targets. In a second 27th Main run, the initial p95 frame time reached 49.9 ms and the sampled heap reached 223 MiB. The next three samples, about ten seconds apart, recorded 33.3–33.4 ms p95 and 127 MiB each after forced collection. This short check cannot rule out long-session growth or establish GPU memory usage. Desktop and 390 × 844 Eco checks found no browser exceptions, failed resource responses or WebGL errors. Physical phone performance remains untested.

The four-camera follow-up validated the extended replay times and the colour check at tick 93. The park and shopfront views measured 58 and 53 FPS respectively. In this shopfront run the heap again exceeded the 220 MiB target, reaching 226 MiB before collection and 195 MiB afterwards. GLB p95 reached 609 ms. The 30 FPS video encoder fell behind twice at that location, so the shopfront capture was repeated at 15 FPS. Other clips used 30 FPS, including the [park recording](visuals/realism/wardrobe.mp4). Live performance sampling always preceded recording.

## Passing a stationary player · 19 December 2026

[Watch the park test](visual_quality_tracker.md#passing-a-stationary-player). Both tracked walkers originally reversed at the join. Both now reach the next southbound link without touching the player or each other. On a separate 1.2 m test path with road traffic excluded on one side, two northbound walkers and one southbound walker got through with zero simulated body overlaps in 280 ticks. The test also covers a player trying to step into a passing walker.

Two 3.5-second High samples in third person at 1440 × 864 each measured 41 FPS, 33.4 ms p95 and 469 median WebGL calls. Raising the camera to see over approaching walkers produced a 42 FPS sample at 33.4 ms p95, 473 median calls, 10.96 million submitted triangles and a 171 MiB JS heap snapshot. This view still exceeds the draw and triangle budgets. Timing was sampled before recording and before installing the fixed replay clock.

## Pedestrian colour · 19 December 2026

[Compare the park replays](visual_quality_tracker.md#pedestrian-colour). The distant crowd now uses the same seeded hair, skin and clothing colours as the articulated walkers. The close hair shader keeps more of the hair pigment in reflected light. We found a blue cast on dark hair and shirt tint spreading across distant figures. We could not reproduce solid blue faces or rectangles.

The 3.5-second Auto sample in `e2e/people.sh` at Swabhiman Park recorded 60 FPS and 16.7 ms p95 both times. Median draw calls rose from 273 to 274. The sampled JS heap rose from 151 to 158 MiB, while separate post-collection samples were 124 and 123 MiB. These short runs do not establish long-session memory use.

At 390 × 844 in Eco, three changes from zero to 180% population yielded 106, 107 and 107 MiB after collection. Tracking canvas sizes showed one pose sheet allocation and one release across those changes and a switch to Fly. This was a desktop browser with a phone-sized viewport.

## Trees and grasses · 19 December 2026

[Swabhiman Park before](visuals/vegetation/before-park.jpg) · [After](visuals/vegetation/after-park.jpg) · [Walk through HSR Friends Park](visuals/vegetation/walk.mp4)

The vegetation pass preserves the 26,673 original anchors and the sizes used by the collision, shade and reflection layers. Six inferred forms share their canopy layout between offline geometry and the browser. Wood supports all 115,611 primary leaf clusters in the distant tiles. Smaller forks, shrub variations, travelling gusts and individually curved grass blades add detail closer to the camera. The ground cover uses the existing obstacle index and now accounts for paved shoulders on 4–5 m roads.

Run `ATLAS_RECORD=1 sh e2e/vegetation.sh <new-directory>` against the production server for matched views, weather changes, a recorded walk and two WebGL samples. Use `ATLAS_COLLECT=1 sh e2e/tour.sh` to check retained memory across three circuits. See the [visual tracker](visual_quality_tracker.md) for the measured costs and remaining issues.

## Vehicles, storefronts and shared street lighting

19 December 2026 · [Compare five scenes and five clips](visuals/street/index.html) · [Measurements](visuals/street/measurements.json) · [Repeat the route](living_city.md#street-mechanics)

On 19th Main, watch the inside front wheel through the hatchback's turn. On 17th Cross, compare the area under the tyres in the rain and follow the approaching bike's light after dark. On 27th Main, move sideways while the shutter opens. The goods, shelving, pendant lamps, counter and back wall shift by different amounts.

- Replaced coupled wheel motion with independent hub height, steering and rolling arcs, plus damped body motion and bump stops. The 20-second HSR trace originally had 467 cases below the estimated arch clearance limit. The final run had zero out of 102,516 passenger wheel samples. The minimum estimated crown gap was 2.0 mm. This test uses mathematical tyre circles and the terrain sampler, so full mesh contact remains unverified.
- The reference hatch's inner front steering oscillated between 0.04 and 0.30 radians. It now holds 0.664–0.728 radians from 1.90–2.25 seconds. Peak yaw rate fell from 3.20 to 2.81 rad/s. Estimated rear scrub over seven seconds fell from 2.17 to 1.90 m. The full no-slip correction caused long queues elsewhere and was rejected.
- The original path reservations passed 24 simulated ten-minute runs across eight street views. Minimum moving samples were 46.4%, the longest sampled wait was 32.7 seconds and no overlap check failed. Those checks use simulation envelopes. Rendered corners may differ by up to 20 cm.
- A rapid relocation stress test previously issued 170 unsettled vehicle loads. Outstanding requests now share the pool limit of 30. Already loaded cars remain usable if a sibling fails.
- Added 2,603 moving shutters and 1,388 household service assemblies. The reviewer decoded the 64 compressed near tiles and matched every display to its sign after correcting four mismatched categories. The near layer grew from 59,289,344 to 66,677,608 bytes and from 7,945,408 to 8,634,280 triangles. The tileset manifest gained 82,230 bytes. Coarser geometry and collision outlines did not change.

### Matched production measurements

Local Chromium via agent-browser 0.45.0, 1440 × 864 CSS pixels, Auto quality, 3.5-second samples. These timings include WebGL shadow and post passes. The close-ups use High in separate replays. The numbers are individual runs. JS heap after explicit collection excludes GPU memory.

| Location           | FPS before → after | p95 ms | Median calls | Median submitted triangles | Heap after collection MiB, before → after |
| ------------------ | ------------------ | ------ | ------------ | -------------------------- | ----------------------------------------- |
| Service Road       | 60 → 60            | 16.8   | 173          | 3,431,514                  | 120 → 127                                 |
| 17th Cross in rain | 59 → 60            | 16.8   | 107          | 2,032,051                  | 113 → 118                                 |
| Swabhiman Park     | 59 → 60            | 16.8   | 355          | 7,362,229                  | 123 → 132                                 |
| 27th Main          | 55 → 53            | 33.3   | 490          | 9,993,245                  | 124 → 123                                 |

The park and shop street still exceed the 320-call and seven-million-triangle budgets. Concentrating the [shadow map](https://cesium.com/learn/cesiumjs/ref-doc/ShadowMap.html) on 92 m of street in Auto saved 16, 3 and 6 median calls in the three clear scenes compared with the preceding build. Inspection at High retains 185 m, flight 840 m and Eco walking uses 64 m. Rain already disables solar shadows. There was no consistent FPS gain.

At 820 × 1180, three circuits of four locations ended at 138, 146 and 141 MiB after collection. The first shopping street visit retained 236 MiB, over the 220 MiB target. Subsequent visits to that location measured 152 and 153 MiB. The final two laps ranged from 141 to 153 MiB. This short run does not establish a long-session memory ceiling.

The separate rainy 19:10 High sample on 17th Cross fell from 51 to 41 FPS, with p95 changing from 33.3 to 33.4 ms. Both runs had 81 median calls. Submitted triangles rose from 1.96 to 2.03 million. The final collected JS heap measured 130 MiB. Treat the night slowdown as a performance regression until repeated profiles isolate the cost.

The final build, TypeScript, ESLint, 157 Vitest checks, 71 Python checks and two Node benchmark tests passed. The production dependency audit found no known vulnerabilities. The agent-browser journey covered movement, weather, camera changes, swimming and compact controls. The matched captures had no logged browser or shader errors and no failed resource entries. The comparison viewer passed image switching, slow motion and frame stepping at desktop and phone widths. Repository-wide Prettier still flags 17 older research documents. No unrelated research files were reformatted.

## Street animals

19 December 2026 · [Compare the recordings](visuals/motion/index.html) · [Performance samples](visuals/motion/animals.json) · [Reproduce in Walk](living_city.md#movement-by-body-plan)

The [tabby](visuals/motion/cat.mp4), [goat](visuals/motion/goat.mp4) and [zebu cow](visuals/motion/cow.mp4) join the street dog. Their three skinned meshes total 915,784 bytes. Each has 23 joints, independent limb lengths and its own stance timing. All share the walker budget. Their placement, coats and gaits are inferred.

| Walk view on 18 December 2026   | FPS | p95 frame | JS heap | Median draws | Median submitted triangles |
| ------------------------------- | --: | --------: | ------: | -----------: | -------------------------: |
| 17th Cross Road, tabby at 13:05 |  59 |   16.8 ms | 170 MiB |          111 |                     3.26 M |
| 17th Cross Road, goat at 07:20  |  60 |   16.7 ms | 174 MiB |           95 |                     2.15 M |
| Yellow Line, cow at 11:35       |  57 |   16.8 ms | 156 MiB |          132 |                     4.68 M |

Agent-browser sampled the full production scene at 1440 × 864, High, 45° field of view, Winter, Clear and Weekday for 3.5 seconds per view before recording. These short samples measure the whole scene on this machine. They cannot isolate each mesh’s cost, measure GPU memory or establish phone performance. The viewer uses trimmed, resized 30 fps clips. No request, WebGL or console errors appeared in the recording run.

- The four 40-second turn scenarios initially accumulated 0.16–0.80 m of backwards travel per tracked animal. Each now stays below the 2 mm test threshold. Independent replay found no backward steps across 16 animals. A separate 60-step time scrub reduced peak pending model loads from nine to four. Failure of a second model preserves the first healthy instance.
- At the eight Walk viewpoints, 24 ten-minute simulations covered morning, midday and rainy evening. There were no overlaps at the five-second checks. The peak pool was 247 records and the lowest fraction of moving vehicle samples was 46.4% on 19th Main at 18:15. The longest sampled wait was 32.7 seconds on 17th Cross at 08:35.
- Mobile and Eco limits are two animals and one respectively. The next close-range checks are turns near kerbs and occlusion in dense pedestrian groups. The current terrain grid and inferred shoulder heights cannot resolve individual steps or the face of a kerb.

## Walking and running

19 December 2026 · [Frame-by-frame viewer](visuals/motion/index.html) · [Original readings](visuals/motion/baseline.json) · [Revised readings](visuals/motion/revision.json) · [Reference comparison](visual_quality_tracker.md#movement-in-walk)

The eight crowd skins now share 23 joints each, up from 13. The hiker shares step targets and supports its existing boot and jacket geometry. The park and neighbourhood simulation now includes dogs of different sizes, using one new 229,708-byte skin. These two families share stance, joint and contact mathematics. Additional body plans need their own geometry and motion profiles.

The [crossing](visuals/motion/crossing.mp4) stacks the original above the revision. Both clips use frames 129 through 233 at 30 fps from separate real-time replays. The [arm view](visuals/motion/stride.mp4) crops the 27th Main capture. Other clips show the full camera at reduced video resolution. Reproduce them with `sh e2e/realism.sh /tmp/atlas-replay` and `sh e2e/motion.sh /tmp/atlas-steps` using new directories.

- The first shoe test checked height and missed horizontal sliding. Moving the ankle around the heel or toe corrects that error. The released meshes pass a 2 mm horizontal limit at the lowest sole vertex over 89 shoe pitches per foot. This isolates shoe roll. It cannot establish total displacement on a kerb.
- Backward movement followed by a sidestep and forward travel produced a 731 mm ankle jump at the sign change in a 60 Hz trace. The final trace measured 76 mm at that frame. An independent sweep covered 864 input transitions across 30, 60, 120 and 240 Hz at three speeds. At 2.2 m/s the largest sampled ankle speed stayed under 7.9 m/s.
- Rear hocks initially missed the support point on turns. After accounting for lateral rotation, the solver matched its moving target but that target still slipped up to 47.85 mm. The current test saves the original strike point separately. Drift stays below 3 mm at three sizes, two speeds and both turn directions on a sloped curve. Extreme reaches still allow release.
- The final production server passed the controls journey and the motion and realism scripts with no captured browser, WebGL or failed-request errors. The run also passed 119 Vitest checks, 55 Python tests, two benchmark parser checks, type checking, lint and the production build. The visual scores below precede these changes.

### Live performance with the revised rigs

The 1440 × 864 agent-browser runs used Auto for timing and High for recording. Each frame sample covers about 3.5 seconds. Rendering load changes as assets arrive. Differences between two runs cannot isolate the cost of animation.

| Walk stop          | FPS before → after | p95 ms after | Calls | Submitted triangles | GLB p95 ms | Transfer MiB | Live → collected heap MiB |
| ------------------ | ------------------ | ------------ | ----- | ------------------- | ---------- | ------------ | ------------------------- |
| Service Road       | 60 → 60            | 16.8         | 189   | 3,529,872           | 65.8       | 14.1         | 119 → 115                 |
| 17th Cross in rain | 60 → 60            | 16.7         | 107   | 2,008,179           | 60.5       | 11.5         | 161 → 135                 |
| Swabhiman Park     | 59 → 56            | 16.8         | 357   | 7,168,303           | 68.5       | 13.9         | 143 → 118                 |
| 27th Main          | 40 → 59            | 16.8         | 496   | 9,934,199           | 84.1       | 16.7         | 158 → 127                 |

The park and shopfront exceed 320 calls and seven million submitted triangles. `ATLAS_COLLECT=1 sh e2e/tour.sh` at 820 × 1180 measured 290 MiB live and 234 MiB after collection at the first shopfront visit, over the 220 MiB target. The three circuits ended at 142, 134 and 134 MiB after collection. These readings cover JavaScript heap on this machine. Physical mobile hardware, GPU residency and longer sessions remain unverified.

The separate 24-case simulation test ran ten minutes at each of eight menu positions at 08:35, 11:59 and rainy 18:15. The pool peaked at 247 slots for simulations started in Walk. A browser session that starts in Fly can keep a larger pool. Oriented overlap checks at five-second intervals passed. The longest sampled nearby wait was 37.9 seconds on 17th Cross at 08:35. Moving vehicle samples ranged from 46.1% to 99.5%. Run `ATLAS_WALK_VIEWS=1 ATLAS_SOAK=1 pnpm exec vitest run src/features/atlas/engine/living/flow.test.ts --reporter verbose` to repeat.

## Cars and people in close-up

19 December 2026 · [Compare stills and video](visuals/realism/index.html) · [Review and measurements](realism_benchmark.md)

Four agent-browser stops now reproduce the same time, camera and density. An independent review rated the revised cars 10/20, up from 7. Revised people scored 10/20, up from 9. Both remain below the 15/20 minimum. New body panels, lamps and cabins cover five passenger profiles. The first side view exposed a hollow far wheel. The second pass closed it and added a regression test. The eight pedestrian rigs gained finer hairlines, revised neck proportions and more subdued facial shading. The next capture showed flecks along the temples. Reducing strand contrast helped, but some remain. The road contact height moved down 18 mm to match the nominal asphalt surface.

The production build passed the browser journey, 101 Vitest checks, 49 Python tests and two benchmark checks. Auto held 58–60 FPS in four 3.5-second samples. The park and shopfront scenes still exceeded both geometry limits. Braking and turns need their own view. Use the crossing for feet and the shopfront for arm movement.

## Walk and traffic validation

19 December 2026 development pass. [Compare the same park view](visuals/index.html), [inspect the two crops](visuals/people/compare.jpg), [watch the 24-second recording](visuals/people/walk.mp4) or see the [complete traffic sample table](visuals/people/traffic.csv). The clips show Swabhiman Park at 17:10, Service Road at 12:30 and 17th Cross in rain at 08:35. They run at recorded speed in the actual app. No interpolation or simulated frames were added.

### What changed under inspection

1. The baseline had protruding eyes, bare coloured surfaces, fixed soles and conspicuously flat profiles at the back of the crowd. Eight clothed rigs now include UV-mapped heads, shaped hair, gaze, blinks and subtle mouth motion. Seeded shape and colour controls operate within a wardrobe. Enlarging the head for children also transforms the expression offsets.
2. A second capture showed hair cutting through a cheek. Sweeping around the skull corrected the fringe. A braking runner had 44.54 mm of support-foot clearance. Solving both feet against the same reachable pelvis height removed the gap. A separate travel accumulator corrects short-step drift. One review pass found exposed trousers near the hem. The revised kurta cleared the sampled central trouser vertices by at least 4.76 mm over 140 straight walking poses. This numerical check does not cover every garment or turn.
3. Original Walk teleports could place the observer directly in a traffic lane. The navigation test now resolves 727 places, checks eight explicit camera positions and exercises crossed roads and blocked shoulders. The graph and the UI use the same street camera coordinates. The old five simulation views remain in the test suite for comparison.
4. Drivers now yield before the crossing, reserve space through short junctions, relinquish the travelled section of a turn once the rear clears it and check a curved route before creeping past a vehicle outside their path. The first new café test had 36 drivers waiting over 80 s at one sample. A stopped van lay in a scooter’s straight extrapolation even though the curved path cleared it. A longer pedestrian probe also caught walkers alternating on a 33 cm connection. The revised rule reserves that space for one person at a time.

### Memory and rendering

Chromium via agent-browser, local Next production build, 18 December 2026 simulation date. Auto quality. Figures are individual observations on this machine. The browser does not expose a complete measure of GPU allocation.

| Measurement                                                     |    Earlier |   Revised | Method                                                                                        |
| --------------------------------------------------------------- | ---------: | --------: | --------------------------------------------------------------------------------------------- |
| District, indexed obstacles and network, immediately after load | 165.52 MiB | 73.53 MiB | Median of three paired cold Node 26.14 processes, heap plus array buffers above empty harness |
| Same data retained after collection                             | 106.66 MiB | 47.95 MiB | After two full collections, with data held live, excluding Cesium and active actors           |
| Park, collected JS heap                                         |    194 MiB |   141 MiB | After the third park screenshot with precise memory and exposed GC                            |
| 27th Main shopfronts, collected JS heap                         |    176 MiB |   117 MiB | Same ordered replay as the park                                                               |
| Three-lap tablet tour, highest reading                          |    317 MiB |   250 MiB | Twelve timed observations without forced collection                                           |
| Three-lap tour, mean reading                                    |  245.4 MiB | 204.1 MiB | 820 × 1180 visit sequence in e2e/tour.sh                                                      |
| Park p95 frame time                                             |    16.7 ms |   16.8 ms | 1440 × 864, narrowest Walk field of view                                                      |
| Park median draw submissions                                    |        267 |       269 | All WebGL passes including shadows                                                            |
| Park median submitted triangles                                 |     5.58 M |    6.00 M | Increased cost of the new rig detail                                                          |

The data comparison matched 35,082 graph edges and 100,000 clearance probes. The tour ended successive laps at 186, 250 and 250 MiB. The Auto route and two other road cameras moved to a verge, so absolute memory differences outside the park and shops include scene changes. The highest sampled heap still exceeded the 220 MiB target. The eight GLBs and their JPEGs total about 5.4 MiB on disk. The narrow-field park sample reported 59 FPS and 162 ms p95 GLB duration under concurrent simulation testing, above the 100 ms loading goal. The result does not establish low-end device performance.

| Scene                          | FPS | p95 ms | Draws | JS heap MiB |
| ------------------------------ | --: | -----: | ----: | ----------: |
| Flight, 08:35                  |  60 |   16.7 |   213 |         111 |
| 19th Main, 08:35               |  60 |   16.7 |   239 |         142 |
| Service Road, 12:30            |  60 |   16.8 |   216 |         152 |
| 27th Main, 22:10               |  60 |   16.7 |   112 |         143 |
| Rain, Holiday 180%, 820 × 1180 |  60 |   16.7 |    57 |         129 |
| Rain, Holiday 180%, 390 × 844  |  60 |   16.8 |    51 |         131 |

The two tables above preceded the final narrow-footway and shared stride changes. The six-location run covered 08:35, 12:30, 17:10 and 22:10, plus flight, the viaduct, buses, density changes, a tablet and a phone viewport. No failed resources, browser errors or WebGL errors were reported. Device widths were emulated in Chromium. Desktop hardware and a mobile GPU can behave differently.

### Final browser checks

After the narrow-footway fix, the production rebuild repeated the four Walk stops and added 19th Main cafés in rain at 18:15. The park measured 60 FPS, p95 16.7 ms, 269 draw submissions, 119.4 ms p95 GLB duration and 130 MiB of collected JS heap. Shopfronts measured 116 MiB after collection. In a separate rainy café probe the longest back-and-forth stay within half a metre dropped from 332 s to 22 s. A separate check of ordinary footpaths still found waits of up to 51 seconds.

Another pass moved stride progress out of the reusable model and onto the rendered pedestrian. One continuous step drives the joints and selects the nearest of six distant poses. Directional fill now separates lit and shaded skin, fabric and hair. The [comparison](visuals/people/compare.jpg) and [video](visuals/people/walk.mp4) show this last build. The park sample before recording measured 60 FPS, 16.7 ms p95 over 210 frames, 269 draw submissions, 82.4 ms p95 GLB duration and 133 MiB after collection. The shop reading following video capture came to 157 MiB. The recorded 17th Cross segment uses rain. The script in the repository records that segment in clear weather before switching to rain for the cafés.

On the final build with recording turned off, the park measured 125 MiB after collection, 60 FPS, 16.7 ms p95 and 50.2 ms p95 GLB duration. The shopfronts measured 159 MiB after collection. Model loading and heap values vary across visits.

The [three-lap memory log](visuals/people/memory.csv) compares 12 stops per run. The final tour without forced collection averaged 211.2 MiB, down from 245.4 MiB. A 315 MiB first-lap sample was close to the 317 MiB baseline. A separate run with `ATLAS_COLLECT=1 sh e2e/tour.sh` collected the heap at each stop. The first shop visit retained 226 MiB, and all eight stops on laps two and three retained 130–143 MiB. The lap endings were 131, 130 and 131 MiB. The steady readings suggest reuse after warm-up. They leave a genuine startup spike above budget and do not establish stability over a long session. Only the test browser exposes manual collection.

The final agent-browser run also revisited flight, the metro viaduct, Swabhiman Park and the shops at 17:10 and 22:10, the bus road and the 180% rainy holiday scene. Both the 820 × 1180 tablet and 390 × 844 phone viewports measured 60 FPS with p95 frame intervals of 16.7 and 16.8 ms respectively. Resource checks passed and the browser console and page error logs were empty. The separate controls and navigation smoke test passed.

### Traffic regression

The [39 runs](visuals/people/traffic.csv) cover eight Walk menu positions and five original regression positions at 08:35, 11:59 and 18:15 on a weekday with 100% density. The evening run used rain. Each run lasted 600 seconds, for 6.5 hours of simulated time. A sample taken every second measured waits and vehicle speeds within 55 m. Every five seconds the test checked the collision envelopes of all active actors.

- No sampled wait exceeded 80 seconds. The longest was 56.7 s on Service Road in rain. On the menu cameras the maximum was 54.5 s on 19th Main.
- At the Walk position on 17th Cross at 08:35 the independent review reproduced a 339 s wait on the previous code. The revised run peaked at 40 s. Checks at the original two timestamps for runner drift went from 9.37 m and 6.19 m to zero.
- All runs had at least one vehicle moving above 0.2 m/s in at least 571 of 600 samples. The lowest fraction of individual vehicle observations above that speed was 46.2%. These measures describe different aspects of congestion.
- The tests detected no overlap at the sample instants. The largest pool in a fresh street run was 247 actors. A session that starts in flight can retain 375 reusable slots even after landing. No test here rules out short overlaps, pedestrian congestion, or queues elsewhere.

Frozen installation, production dependency audit, ESLint, TypeScript, production build, 99 Vitest tests and 47 Python checks passed. The full Prettier check still flags 17 pre-existing research documents. These reports were left untouched.

## Iterations

1. Captured flight, the descent, 19th Main under four lighting and weather conditions, Swabhiman Park, the Agara trail and floating at the lake. The initial scene had repeated frontages, sparse street detail, flat sky reflections and a pale rain overlay.
2. Generated district-wide details including 2,603 inferred storefronts, 592 awnings, 5,003 residential accents, 4,096 service covers, 2,082 road patches, 13,321 kerb segments, 3,383 inlets and 1,248 crossing stop bars. Revised crown profiles, seasonal sprays, wind, ground cover and weathered materials. Added depth-aware rain, wet reflections and a lake surface that samples local buildings and foliage. Refined camera damping, slope response and first-person stride.
3. Added a local three-wheeler with wheel motion, terrain pitch, braking, yielding and player collision. One independent review found asphalt extending into an inferred 27th Main shop by about 1.5 m. Applied a footprint exclusion to road and marking generation. The geometry audit went from 6,266 building overlaps above 0.001 m² to zero before quantization. A second in-browser review confirmed the paved edge and yielding obstacle.
4. Shared repeated textures, revised shop art and varied roof placement. Checked 16,706 stairhouses with tanks and 7,584 collector racks against source polygons. Tested equipment remained within the footprint after quantization and reached at most 3.64 m above the roof. The flight envelope allows 3.7 m. These are inferred structures. The district comprises 192 GLBs, 14,533,743 triangles and 123,746,703 bytes in the tile directory including indexes.
5. The Cloudy preset broke rendering beside a transparent windscreen. Reproduced the missing bounding volume in Cesium's distance sort. Replaced the cloud collection with a sky pass, preserved translucent foliage and added the failing scenario to the browser suite. Independent retest covered walking into the stopped vehicle, rain, High quality and a return to Cloudy. Added analytic window interiors, softened cloud edges and rechecked all viewpoints.
6. Re-encoded five diffuse maps, measured the release against the original JPEGs, added p95-driven quality control and verified the narrow viewport cache target after resize. The visible-content counters are in Environment.

## Measured samples

Local Next production server on port 3130. Chromium via agent-browser, Auto quality, winter 18 December 2026 at 15:20 IST, desktop 1280 × 760 unless specified. Each row measures 3.5 seconds of WebGL submissions after settling. The tablet and phone rows resize the same session. They measure layout and rendering on the host GPU. They cannot establish physical mobile performance.

| View               | FPS | Median / p95 ms | Draw calls | Submitted triangles | Heap MiB | Transfer MiB | GLB requests | GLB p95 ms |
| ------------------ | --: | --------------: | ---------: | ------------------: | -------: | -----------: | -----------: | ---------: |
| Before · flight    |  43 |     16.7 / 33.4 |        205 |           4,285,136 |      100 |         16.4 |           22 |       55.9 |
| Before · street    |  47 |     16.7 / 33.4 |        200 |           4,692,605 |      117 |         24.2 |           49 |       58.9 |
| Before · rain      |  41 |     16.7 / 33.4 |        203 |           4,690,269 |      125 |         24.2 |           49 |       58.9 |
| Before · lake      |  37 |       33.3 / 50 |        314 |           6,165,331 |      111 |         28.2 |           66 |       55.9 |
| After · flight     |  60 |     16.7 / 16.7 |        206 |           4,681,224 |       97 |         15.1 |           22 |       89.4 |
| After · street     |  60 |     16.7 / 16.7 |        201 |           5,212,939 |      134 |         23.2 |           49 |         83 |
| After · rain       |  60 |     16.7 / 16.7 |         49 |           1,152,295 |      138 |         23.2 |           49 |         83 |
| After · lake       |  60 |     16.7 / 16.8 |        315 |           6,643,647 |      146 |           28 |           69 |       82.1 |
| After · 820 × 1180 |  60 |     16.7 / 16.8 |        295 |           5,993,067 |      160 |         32.9 |           92 |       87.2 |
| After · 390 × 844  |  60 |     16.7 / 16.7 |        275 |           5,663,522 |      194 |         32.9 |           92 |       87.2 |

Transfer, request counts and GLB p95 are cumulative Resource Timing measurements, including actor models. Heap is Chromium's JS estimate. Draw calls and triangles are median frame submissions, including shadows, instancing and post passes. The HUD separately counts unique visible tile content. There is no reliable physical GPU memory figure here.

| After  | Scale | Visible tiles | Visible triangles | Tile cache MiB | Logical texture MiB |
| ------ | ----: | ------------: | ----------------: | -------------: | ------------------: |
| Flight |   0.7 |            22 |           909,050 |             25 |                  17 |
| Street |     1 |            22 |         1,015,161 |             66 |                  18 |
| Rain   |   1.3 |            22 |         1,015,161 |             66 |                  18 |
| Lake   |   1.3 |            26 |         1,287,141 |             92 |                  24 |
| Tablet |  1.25 |            24 |         1,157,025 |             96 |                  22 |
| Phone  |  1.25 |            22 |         1,091,116 |             96 |                  20 |

Baseline Auto reported 0.7× for all four sampled views. Repeated intermediate lake runs ranged from 34 to 57 FPS with different concurrent GPU loads. Do not extrapolate the final 60 FPS sample to other machines or quality transitions. An independent test recorded a short stall with a 1.3 s p95 interval while switching to High and rapidly changing weather. The session recovered. Local GLB p95 increased from baseline. Additional triangles and higher heap usage remain material costs.

### Repeated trips

A separate 820 × 1180 session visited 27th Main, Swabhiman Park, Agara Lake Trail and the auto route three times. Run `sh e2e/tour.sh` to repeat it. Across 12 stops the cache rose from 76 MiB to a maximum of 96 MiB and ended at 95 MiB. JS heap peaked at 254 MiB on the first lap, dropped to 110 MiB and ended at 145 MiB. **The 220 MiB heap target was exceeded transiently.** No resource or console failures were observed. A second 12-stop run of the saved script also passed, with a 255 MiB peak and 205 MiB at the last stop. These short samples cannot rule out slower leaks. Profile the initial data parse and collision index allocations before increasing the district size.

## Budgets and next investigation

- Target at least 30 FPS with p95 below 34 ms during steady exploration. Monitor frame stalls during HDR and shadow configuration changes separately. Limit steady desktop submissions to 320 draws and 7 million triangles, and keep JS heap below 220 MiB on this route. Run a sustained repeated route before treating these figures as memory bounds.
- Target local GLB p95 below 100 ms. Keep the tile cache near 192 MiB on wide and 96 MiB on narrow screens. The revised app met these thresholds in the last sample. The 25 MB district goal and 400 KB per-tile goal are both missed. First-view transfer improved over baseline but still exceeds the research target. Prioritize splitting dense detail cells and deferring distant auxiliary maps.
- Retest shader recompilation in High, profile actual GPU allocation, test Safari and mobile devices, validate surveyed heights and correct the remaining angular canopy shadows. See the [roadmap](implementation_roadmap.md) for acceptance conditions.

## Verification

Frozen installation, lint, type checking, 48 Vitest tests, 37 Python tests, production build and production dependency audit passed. Both `e2e/explore.sh` and `e2e/visual.sh` passed on the restarted production server. Console and browser error logs were empty and no HTTP failures appeared in the final resource samples. The comparison viewer loaded both images and its range control moved in agent-browser.

The repository-wide Prettier check still flags 16 existing research files under `docs/research/` and the research baseline document. The edited files were checked separately.

## 18 December 2026 · Living city

[Street guide and evidence](living_city.md) · [comparison viewer](visuals/index.html) · [35.6-second browser tour](visuals/living/tour.mp4)

The previous block circuits have been retired. The new release includes the directed graph, population scheduler, pedestrian rigs, traffic fleet, two Yellow Line tracks, corrected station concourses, 75 piers, mobile limits, activity controls and local statistics. The offline clearance pass removed 17% of the original walking directions and ten crossing pairs. This reduces coverage in places where a safe detour could not be confirmed. Lanes 4183 and 4513 now have over 2 m clearance to adjacent sidewalk centre lines.

### Failure and recovery

- The first rush-hour run showed head-on pairs of walkers oscillating until sidewalks stopped moving. Separate lateral targets and a delayed reversal restored circulation.
- At 11:59, two of the initial 180-second samples reached zero moving vehicles out of 74 and 67 nearby. Downstream distance scoring helped, but independent review still found all 19 vehicles in the forward café view stopped. A driver in the connector was yielding to the same sedan that had already ceded the turn. Low-speed clearance under a movement check broke the cycle. The next independent test saw four of five cars in that cone moving at 180 seconds.
- Reverse route reachability now checks the next narrow links before admitting large vehicles. Moving the presets onto verges keeps the observer from acting as a permanent roadblock. At Service Road a severed crossing caused a second queue. After excluding crossings that lack onward sidewalks, the 180-second sample had nine of nine nearby vehicles moving.
- Both station sites formerly rendered residential architecture beneath the platforms. Corrected base, detail and entrance tiles retain their footprint and collision IDs. Fly and Walk were verified separately.

### Fixed-step endurance

Run `ATLAS_SOAK=1 pnpm exec vitest run src/features/atlas/engine/living/flow.test.ts --reporter verbose`. Weekday, 11:59 IST, 100%, clear weather. Each row is ten simulated minutes on the released graph. A moving actor exceeds 0.2 m/s. Counts are inside 55 m at minute ten. Long waits are the maximum simultaneous count of nearby drivers waiting over 80 seconds at any sample. Peak slots count all active and pooled records in this independent run.

| Walk view       | Moving vehicles | Moving people | Long waits | Peak slots |
| --------------- | --------------: | ------------: | ---------: | ---------: |
| Service Road    |            7/10 |         47/74 |          0 |        245 |
| 19th Main cafés |            8/23 |         36/52 |          9 |        247 |
| 19th Main Road  |            8/12 |         13/38 |          4 |        220 |
| Residential     |           11/15 |         38/47 |          0 |        231 |
| Outer Ring Road |           19/19 |         33/49 |          0 |        247 |

All five sites had at least one moving vehicle at every one-second sample. At five-second intervals the test checked nearby pairs across the full active set and found no overlapping collision envelopes. The result does not exclude a short overlap between checks or contact between meshes beyond the envelopes. Long individual queues still require follow-up.

### Browser measurements

Production Next server on port 3130, Chromium through agent-browser, Auto quality, 18 December 2026. The street matrix uses Weekday and 100% unless specified. Each sample lasts about 3.5 seconds. WebGL submissions include shadows and post-processing. Heap is a single browser reading during each sample. Transfers and GLB latency are cumulative within that route. Device dimensions were emulated. The matrix preceded the final disconnected-crossing guard. The affected intersection, the general visual route, video, navigation and memory tests were rerun after that guard.

| View                           | FPS | p95 ms | Draws | Triangles | Heap MiB | Transfer MiB | GLB p95 ms |
| ------------------------------ | --: | -----: | ----: | --------: | -------: | -----------: | ---------: |
| Flight, 08:35                  |  60 |   16.7 |   213 | 4,880,964 |      167 |         16.5 |       77.3 |
| 19th Main, 08:35               |  60 |   16.8 |   234 | 5,755,823 |      185 |         34.6 |       93.9 |
| Service Road, 12:30            |  49 |   33.4 |   404 | 7,763,765 |      238 |         36.0 |       93.9 |
| 27th Main, 22:10               |  60 |   16.8 |   112 | 2,008,833 |      408 |         33.5 |       93.9 |
| Rain, Holiday 180%, 820 × 1180 |  60 |   16.8 |    54 | 1,220,696 |      208 |         39.2 |       87.3 |
| Rain, Holiday 180%, 390 × 844  |  60 |   16.8 |    50 |   951,230 |      248 |         39.2 |       87.3 |

The comparable 15:20 flight went from 206 to 213 submissions and 15.1 to 16.5 MiB transferred with 60 FPS in both runs. A separate street run at 15:20 yielded 59 FPS. Direct street comparisons are affected by shifting the observer from the junction to its verge. The lake route also remains expensive. Its tablet p95 was 49.9 ms at 39 FPS. Service Road misses the geometry and submission budgets. Heap exceeds the 220 MiB target in several samples. The three-lap 820 × 1180 tour peaked at 331 MiB and ended at 169 MiB, with the tile cache holding at 96 MiB after the first lap. This is a short stability check. Actual GPU memory, sustained thermal performance, Safari and physical phones remain unverified.

Frozen install, production audit, lint, type checking, build, 66 Vitest tests and 43 Python checks passed. The six-location matrix covered 08:35, 12:30, 17:10 and 22:10 plus two rail and bus viewpoints, density off and maximum, holiday rain and weekend selection. The matrix, general visual run, navigation and three-lap route passed. Matrix and general visual browser errors and console logs were empty. The released tour showed no failed HTTP resources. The repository-wide format exception in the earlier verification section still applies.

## Radio and vehicle integration

[Controls, measurements and browser captures](radio_implementation.md) cover the four approved recordings, optional city sound, frequency guide, USB signal path, user stream mappings and route-assisted rides. Physical reception and native mobile-device behaviour remain unverified.

## Citywide rooftop release

The [rooftop comparison](visual_quality_tracker.md#bengaluru-rooftops) covers HSR Layout, BTM and Whitefield. A separate offline pass evaluated the arrangement rules over 27,154 HSR footprints and 2,176,122 regional building parts. The rules produced equipment on 20,884 HSR footprints before excluding station podiums and 1,263,944 regional parts in 1,146 of 1,148 regional cells. The two remaining cells, `-16_-12` and `-2_-12`, have six building parts in total and received no new equipment. These counts exclude previously baked regional fixtures and parapets. They measure deterministic layout eligibility, not surveyed installations or simultaneous GPU objects.

The production build, static export, Wrangler dry run, 723 application tests and 19 rooftop and mesh pipeline tests passed. The browser comparison completed without reported errors or failed resources. The mobile GPU budget and sustained streaming costs still need hardware testing.
