# Atlas implementation roadmap

Use the [Bengaluru rollout gates](bengaluru_expansion_roadmap.md) to check travel across neighbourhoods, then repeat the HSR street tests below. Compare movement, weather and street detail at both ends of a trip. Each stage needs evidence in the running renderer. See the [visual tracker](visual_quality_tracker.md), [decisions](technical_decisions.md) and [measurement log](implementation_progress.md).

1. **Functional** means a feature runs.
2. **Correct** requires a coordinate, behavior or geometry test and recovery from relevant edge cases.
3. **Visually convincing** requires repeatable comparison with photographs at street and aerial distances.
4. **Optimized** requires measured budgets at the tested views without an objectionable change in silhouette or readability.
5. **Production ready** additionally needs representative hardware, long sessions, accessible controls and verified release provenance.

A score is provisional for the named scope. Compare results across all seven regions before drawing citywide conclusions.

## Street simulation follow-up

The [latest measured backlog](living_world_quality_tracker.md#next-priorities) puts daylight geometry and memory profiling first. Keep the park close-up, residential zebra and steering views as regression checks while improving seated cloth, passenger handoffs, canine shapes and contextual interaction.

## Fleet follow-up

1. Repeat the [seven Walk captures](living_city.md#bengaluru-street-fleet) on integrated graphics and a physical phone. Record the model-to-card transition in a low descending turn. Check long vehicles crossing the 30° view boundaries for visible snapping.
2. Compare occupancy, model families and turning movements with timed HSR junction counts. The current seeded weights are illustrative. Keep measured values separate by road, hour and weather.
3. Prioritise rider hands, saddle contact and reflective glass on street-parked cars in the next close inspection. Check compressed bytes and camera-distance cost alongside triangles.

## Yellow Line follow-up

Validate the [estimated calls](living_city.md#yellow-line-timetable) against time-stamped departures at both local stations. Recheck the Saturday opening interval and holiday exceptions against the next operator release. Revisit the one-train-per-track budget if the district expands or service becomes more frequent than the time to clear a track.

## Courier and commuter follow-up

1. Compare the [delivery and office replays](visual_quality_tracker.md#couriers-and-commuters) on a physical phone. Check the switch between detailed webbing and the smaller distant silhouette, including an unbranded daypack entering view immediately after a courier.
2. Validate an end-to-end handoff at a mapped pickup point. Today a rider can pull over and a walker can pause at a shop. Linking these actions needs a safe standing space, a legal pullout and a checked return path to the same motorcycle.
3. Measure shoulder and neck clearance on additional seated poses, especially during turns. Keep the helmet and luggage within the existing vehicle envelope.

## Next pedestrian checks

The [blocked-path replay](visual_quality_tracker.md#passing-a-stationary-player) now covers a path join and opposing pedestrian traffic. Next, test a moving obstruction in a dense crowd on the narrow verges near shops. Check that a walker can recover when a second obstruction appears just after the turn.

1. Repeat the [park colour comparison](visual_quality_tracker.md#pedestrian-colour) on a physical phone and an integrated GPU. Check the transition into the simplified crowd during turns and when the camera moves past a group.
2. The Eco crowd still shows soft faces and a six-pose walk. Assess closer silhouettes and limb motion under dense conditions against the current 6.56 MiB mask before increasing its resolution.
3. Recheck the [neck and hair comparisons](visual_quality_tracker.md#hair-necks-and-shirts) at park ticks 145 and 270. Prioritize fringe edge coverage, finer strand direction across the plait and smoother face shadows in side light. Profile cold model requests separately from the active pedestrian pool before increasing detail.

## Next vegetation checks

1. Compare the [matched park views](visual_quality_tracker.md) on a physical phone and an integrated GPU. Profile distant tree geometry and shadow passes first. Preserve the measured crown support and twig thickness when reducing triangle counts.
2. Field-check species, locations, mature crown widths and patch boundaries. The current forms are inferred. Look for branches crossing facades and close grass fading out beside large lawns.

## Next checks after street mechanics

1. **Turning clearance.** Fit feasible wheelbases to the tightest connector sweeps. Require rear slip substantially below the current 1.90 m on the seven-second 19th Main trace while preserving all 24 traffic runs. Recheck mesh corner clearance separately from reservation overlap.
2. **Night performance.** Compare like-for-like wet street samples, including retained heap after three route circuits. Profile reflection tracing and the near layer on integrated hardware before raising the light count.
3. **Street-level variation.** Replace repeated rear crops with type-specific stock, calibrate curb and road-deck heights against tyre contact and verify opening hours locally before assigning tenant-specific schedules. Add shelter and obstruction tests for light spill.

## Priorities

| Priority and owner          | Current evidence                                                                                | Next concrete work                                                                                                                                                               | Pass condition                                                                                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| P0 geography and streets    | 2. Real outlines and street centres. Inferred widths are clipped against buildings.             | Reconcile divided roads, flyovers, medians and missing kerbs with source elevation and access tags. Sample Agara junction and 27th Main in both directions.                      | No ground-level barriers across confirmed elevated links. Publish counts of remaining conflicts and outliers.                        |
| P0 performance              | 3. Coordinate sharing and deferred box expansion reduced retained district data by 55% in Node. | Investigate remaining transient heap excursions above 220 MiB. Inspect native texture allocation, including atlas growth, on integrated hardware.                                | Repeated tour stays below 220 MiB of JavaScript heap, with stable retained memory and frame times.                                   |
| P1 architecture             | 2. Window bays and inferred local shop and home types.                                          | Calibrate a stratified 200-building sample of floor counts and setbacks. Add verified towers and compound walls only where clearance permits.                                    | Compare held-out facades under side lighting at 1, 10 and 80 m. Keep source versus estimated height visible.                         |
| P1 living streets           | 2. Both cars and people score 10/20 in the [Walk benchmark](realism_benchmark.md).              | Extend clearance tests to unmapped junctions and higher densities. Audit waits by road class and physical displacement. Calibrate kerb widths and bus pull-outs with field data. | No sampled overlap or driver wait above 80 seconds on the regression route. Hands, feet and tunic clear their surroundings in turns. |
| P1 landscape                | 2. Distinct crowns and park understory.                                                         | Validate tree distribution using a licensed canopy survey. Add trunk flares, verge planting and measured seasonal coverage.                                                      | No planting on a driveable lane. Compare shadow coverage and canopy changes through all LODs.                                        |
| P1 lighting and hydrology   | 2. Solar lighting, shore masks, inferred depth, local reflected silhouettes.                    | Add shelter masks, roof outlets, downslope drainage and finer shore contours. Test sunset toward the sun and across it.                                                          | No leaks through eaves, inverted flow, sky-coloured tree bases or flickering reflections during a full orbit.                        |
| P1 motion and accessibility | 2. Damped controls, slope handling, basic obstacle response.                                    | Align curbs and stairs to a ground contact mesh. Add vehicle side sliding, camera tests for overhangs, adjustable motion and keyboard-only routes.                               | Compare measured stop distance, boot separation, jump and 15 cm step response at 30 and 60 Hz.                                       |
| P2 production validation    | 1. Local Chromium and emulated dimensions.                                                      | Repeat on Safari/WebKit and real integrated and mobile GPUs. Collect GPU traces where supported.                                                                                 | Include memory pressure, context restore, throttled loads, aspect ratio changes and a thermal soak.                                  |

## Regression route

Use `sh e2e/visual.sh /tmp/atlas-capture` from the root on the production server at port 3130. Set `ATLAS_URL` for another server. Use a fresh output directory. Compare the starting descent, 19th Main, Swabhiman Park, the Agara trail, swim, shopfronts and auto route in that order. Inspect the actual shots at full size before deciding a change is an improvement. A moving actor, canopy and waves need a sequence as well as a still.

### Street life regression route

1. Run `sh e2e/living.sh /tmp/atlas-life` on a new capture folder and compare the [documented viewpoints](living_city.md). Check both angular movement and silhouettes. Repeat at a wet holiday peak.
2. Run `ATLAS_SOAK=1 pnpm exec vitest run src/features/atlas/engine/living/flow.test.ts --reporter verbose`. Run again with `ATLAS_WALK_VIEWS=1` for the eight menu cameras. Check the oldest waiting driver, the first downstream obstruction and pedestrians who repeatedly change direction without travelling.
3. Preserve valid sidewalk connections around excluded trunk roads and investigate the six disconnected crossing directions. Audit route coverage with field evidence before reinstating cut links.
4. Compare first-lap allocations with retained heap snapshots using the optional `ATLAS_COLLECT=1 sh e2e/tour.sh` probe. Prioritize the Service Road geometry and shader cost, reduce variation in model load times and measure the cost of a worker handoff before moving simulation off-thread.
5. Run `ATLAS_RECORD=1 sh e2e/people.sh /tmp/atlas-people`. Compare front and side-view faces, stance, shoulder movement, tunic clearance and distant profiles with the [Walk evidence](visual_quality_tracker.md#pedestrians-in-walk). Next priorities are reducing six-pose stepping in the distant crowd, improving ponytail motion and adding variation to groups and seated passengers.
6. Run `sh e2e/realism.sh /tmp/atlas-walk` and compare the [four camera stops](realism_benchmark.md). First improve wet-road contact shadows, driver profiles and front-end variety. For people, address temple flecks, repeated faces, rigid hands and fabric motion. Keep every criterion at 3/4 or higher before calling the result convincing.
7. Capture a full stop with brake lights, a complete junction turn and a close full-body walk across a kerb. Verify how much of the subject is in frame before scoring. Reduce the park's 353 calls and the shopfront's 496 calls below 320 and bring both under seven million submitted triangles without losing the nearby subject.
8. Run `sh e2e/motion.sh /tmp/atlas-motion` and the [movement comparison](visuals/motion/index.html). Check shoe contact on individual kerbs, sleeve and bag clearance in tight turns, motion across the 53 m transition and a stop followed by an abrupt change of direction. Compare a measured stair or kerb profile before replacing the ground sampler. Validate new animal families independently of canine timing.
9. Record `sh e2e/animals.sh /tmp/atlas-animals` at 17th Cross Road and the Yellow Line. Compare a complete turn, stop and restart against a side view. Check narrow verge turns against the visible curb, feather the transition from skin to sprite and measure the accumulated atlas on a physical phone. Keep the four-slot request bound and the forward progress regression tests.

## Radio field checks

Test the [optional tuner](radio_architecture.md) with an RTL2832U and antenna on supported desktop and Android browsers. Measure retune latency, dropouts, thermal load and decoder cost in traffic. Test interruption and resume on physical iOS devices with the built-in tracks. Require station-specific evidence before adding any direct commercial broadcaster.

## Rooftop follow-up

1. Measure frame stalls while moving over dense blocks on a phone and integrated graphics. Compare the [settled baselines](visual_quality_tracker.md#bengaluru-rooftops) with transitions.
2. Replace the reserved first-generation regional huts when regenerating the regional GLBs and retire the corresponding placement guard in the same release.
3. Incorporate reliable roof shapes and building-use attributes when available. Keep ambiguous footprints conservative and measure the change in inferred coverage.
