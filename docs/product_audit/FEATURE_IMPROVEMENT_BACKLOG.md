# Decisions in priority order

Tier takes precedence over score. P0 blocks a primary input path even with a keyboard workaround. P1 protects core movement, arrival, trust and the performance envelope. P2 improves established flows. P3 expands the experience. P4 needs an experimental proof. These are judgement calls, not prevalence estimates. Within each tier rank by weighted score then stable ID. [Roadmap](ROADMAP.md) dependencies take precedence during delivery.

Digits from left to right give **user impact, visual impact, gameplay or immersion, technical importance, feasibility, differentiation, effort, dependencies, risk, confidence**. Weights respectively 19, 11, 15, 16, 9, 7, 6, 4, 5 and 8 percent. Sum weight × rating and divide by five, using 6 minus rating for effort, dependencies and risk. Ratings 1/3/5 mean negligible/moderate/major benefit, speculative/plausible/straightforward feasibility, isolated/cross-module/pipeline-scale complexity, independent/coordinated/external dependencies, minor/recoverable/severe risk and conjecture/sampled/reproduced or directly measured evidence. Intermediate ratings interpolate. Confidence concerns the opportunity, not predicted gains.

Acceptance thresholds are proposed checks. [Workflow ledger](FUNCTIONAL_AUDIT.md), [street tests](STREET_EVIDENCE.md), [technical analysis](TECHNICAL_OPPORTUNITIES.md) and [project register](OPEN_SOURCE_RESEARCH.md) supply context. External links are design references, not proof of Atlas defects. All proposals retain a single Cesium scene and static delivery unless an experiment fails those constraints and is rejected.

## P0 — Critical blockers

### AT01 · Uncover ride controls

Fix · P0 · 87.6/100 · `5445522225` · [Atlas](evidence/ui/ride-hit.jpg) · [Hit testing](https://developer.mozilla.org/en-US/docs/Web/API/Document/elementFromPoint)

ST6 and ORR pointer tests hit Intelligence over transport. Reserve a shared HUD slot across ride states so pointer users can board, brake and leave.

**Dependencies, cost and risk** — HUD layout and safe areas. No scene cost. Beware radio displacement.

**Accept when** — At 320, 390, 768, 840, 1280 and 1440 widths centre hits and pointer actions work before, during and after a ride with radio both ways.

## P1 — Highest impact

### AT06 · Budget the entire approach to street level

Improve · P1 · 87.4/100 · `5445543335` · [Atlas](evidence/performance/home.json) · [WebGL budgets](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

Millions of submitted triangles at home. Steady frames miss the flight into Walk. Profile input to grounded frame, tile readiness and maximum stall so arrival feels continuous.

**Dependencies, cost and risk** — Cesium stream counters and RAF timestamps. Sample only during trials. Instrumentation can perturb results.

**Accept when** — Report 10 cold and warm descents per tier with p95, worst pause and missing tiles. Reject >10% regression on matched hardware.

### AT05 · Make junctions legible at every height

Improve · P1 · 85.4/100 · `5555344434` · [Atlas](evidence/roads/S07.jpg) · [Traffic validation](https://sumo.dlr.de/docs/Simulation/Intersections.html)

ST4 zebra paint ends abruptly and Hebbal ramps visually merge. Derive paint, grade breaks and pedestrian connectors from shared lane spans. Let users see where to cross.

**Dependencies, cost and risk** — Road generator and level tags. Bake splits offline. Ambiguous grade tags can disconnect routes.

**Accept when** — Compare three heights at Service Road and Hebbal. Every tested painted span ends on a walkable edge or marked refuge. Preserve auto connectivity fixtures.

### AT03 · Keep drop-offs clear of crossings

Fix · P1 · 84.6/100 · `4555443434` · [Atlas](evidence/vehicles/S16.jpg) · [Traffic validation](https://sumo.dlr.de/docs/Simulation/Intersections.html)

ST8 auto arrived over zebra paint. Score curb candidates by full vehicle envelope, door clearance and walk connection. Explain alternate stops.

**Dependencies, cost and risk** — Crossing masks and ride picker. Local spatial queries. Avoid stranding inaccessible POIs.

**Accept when** — Repeat ST8 and 20 dense stops with zero footprint intersections or inaccessible exits, report extra walk or no safe stop.

### AT07 · Ground the third-person stride

Improve · P1 · 83.6/100 · `4555354445` · [Atlas](evidence/characters/S11.jpg) · [Ground contact](https://rapier.rs/docs/user_guides/javascript/character_controller/)

ST5 gait changes but rigid node avatar has limited bend and contact detail. Measure drift of existing heel, toe and slope corrections on turns and adjust only where limits fail. Preserve silhouette on stairs.

**Dependencies, cost and risk** — Pilot nodes and ground sampler. Two near foot probes. Watch knee flips.

**Accept when** — Record sprint, stop and curb at 60 and 30 Hz. Stance slip under 5 cm on flat fixtures. No buried foot on curb sequence.

### AT12 · Measure retained neighbourhood state

Improve · P1 · 83.6/100 · `5345543334` · [Atlas](evidence/performance/lap-3.json) · [Resource timing](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming)

Three collected heap samples rise and cumulative request totals rise. Cause unknown. Attribute retained bytes to tile, simulation and search owners before setting eviction so return trips stay responsive.

**Dependencies, cost and risk** — Cache counters and heap snapshots. Sample between laps. Aggressive release risks reload spikes.

**Accept when** — Run 20 laps and tab resume. Explain any growth over 10% from lap 5 and verify no detached scenes after teardown.

### AT10 · Explain assisted mission travel

Improve · P1 · 83.2/100 · `5355443333` · [Atlas](evidence/missions/arrival.jpg) · [Street Riders](https://news.ubisoft.com/en-gb/article/36qPmUX8trBCwUDoaMHihy/the-crew-motorfest-green-lights-street-racing-and-bmw-playlists)

Go to stop advances the custom route. This demonstrates arrival without proving travel. Offer explicit assisted and continuous completion labels so players know what they earned.

**Dependencies, cost and risk** — Mission event origin and versioned saves. Small event cost. Preserve previous completions.

**Accept when** — Same route by Go to and continuous Walk records distinct histories. Reload, timer and imported legacy definitions still work.

### AT02 · Restore jump after camera clicks

Fix · P1 · 82.4/100 · `4255522225` · [Atlas](evidence/characters/S10.jpg) · [Button semantics](https://www.w3.org/WAI/ARIA/apg/patterns/button/)

ST5 Space reactivates the focused camera after movement. Transfer focus on renewed canvas intent so jumping keeps the chosen perspective.

**Dependencies, cost and risk** — Input ownership. Constant work. Preserve keyboard activation and search typing.

**Accept when** — Click camera, run, Space jumps once. Tab then Space on same button still activates it.

### AT08 · Vary frontage by building use

Improve · P1 · 81.4/100 · `4545343435` · [Atlas](evidence/buildings/S02.jpg) · [Data lineage](https://docs.overturemaps.org/guides/places/)

ST1 adjacent bays repeat screens and AC hardware. Seed bays by footprint, frontage depth and supported class to give walkers distinct landmarks without inventing brands.

**Dependencies, cost and risk** — Facade generator and provenance. Reuse atlases. Extra batches risk churn.

**Accept when** — Blindly pair street and roof views for ten blocks, improve correct pairs over baseline and keep submissions within 5%.

### AT11 · Expose selected place and final approach

Improve · P1 · 81.4/100 · `5245543334` · [Atlas](evidence/vehicles/S14.jpg) · [Data lineage](https://docs.overturemaps.org/guides/places/)

ST7 destination truncates while route counts down. Keep a readable destination and expandable stop, bearing and remaining walk through handoff.

**Dependencies, cost and risk** — Ride card, selected ID and route endpoint. Update at HUD cadence. Avoid blocking brake.

**Accept when** — At 390 px and desktop verify full long name on demand, leg type, a Fly-to-Walk cue on regional arrivals and final metres until Walk takes over.

### AT09 · Recover park canopy and paths

Improve · P1 · 81.2/100 · `4545353434` · [Atlas](evidence/geography/cubbon.jpg) · [WorldCover](https://esa-worldcover.org/en/data-access)

Cubbon centre reads as sparse green from district altitude. Cross-check mapped paths and crown clusters. Retain connected canopy silhouettes as distance increases.

**Dependencies, cost and risk** — Land cover, path data and tree LOD. Bake clusters. Overfill can hide paths.

**Accept when** — Follow two mapped paths down from 270 m. No canopy across clearings in checked masks or square shadow boundaries in replay.

### AT04 · Stop at the visible shop threshold

Fix · P1 · 81.0/100 · `4545433334` · [Atlas](evidence/buildings/S04.jpg) · [Ground contact](https://rapier.rs/docs/user_guides/javascript/character_controller/)

ST2 reached a screenful of shelf texture before blockage. Sweep the camera and capsule against the same frontage offset so handles remain in view.

**Dependencies, cost and risk** — Facade transforms and collision. Bound tests to near bays. Avoid sealing alleys.

**Accept when** — Forward, diagonal and sprint approaches at ten bays never expose shelf planes or trap an exiting user.

## P2 — Important improvements

### AT22 · Separate data dates from scene time

Improve · P2 · 81.8/100 · `4345442325` · [Atlas](evidence/ui/comparison.jpg) · [Population](https://hub.worldpop.org/geodata/summary?id=31771)

Population colours share the live simulation clock and mixed overlays. Keep existing vintage, units and estimate text visible during panel scroll and differentiate missing from zero so comparisons cannot be mistaken for live counts.

**Dependencies, cost and risk** — Layer metadata and accessible summary. No extra tiles. Watch narrow layouts.

**Accept when** — Change clock and region. Dated values stay fixed and only simulated layers change. Identify missing cells separately from zero.

### AT21 · Simplify the radio dial

Remove or simplify · P2 · 77.8/100 · `4235532225` · [Atlas](evidence/ui/mobile-fm.jpg) · [Audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Web_audio_spatialization_basics)

FM panel combines mapped frequencies and playback. Measured audio was from the catalogue. Add a playable-only filter to the existing source labels and carry fallback notices through minimization so listeners know the actual source.

**Dependencies, cost and risk** — Rights registry and media state. No background probe. Preserve attribution.

**Accept when** — Select unavailable, offline and original options. No unexpected playback or hidden fallback, source visible while minimized.

### AT20 · Explain search matches

Improve · P2 · 77.6/100 · `4335532324` · [Atlas](evidence/ui/search.jpg) · [Data lineage](https://docs.overturemaps.org/guides/places/)

Compact identifier works but ST7 HSR returns non-obvious names. Surface existing Match details in ride results before selection, including locality or alias and preserve numeric disambiguation so a rider can choose correctly.

**Dependencies, cost and risk** — Shared static and API result fields. Avoid per-row fetches. Beware leaking low quality aliases.

**Accept when** — Compare 50 names and numeric siblings in both modes. Same top hit and visible reason for every indirect match.

### AT15 · Separate rain depth from whiteout

Improve · P2 · 76.6/100 · `4544343434` · [Atlas](evidence/weather/rain.jpg) · [WebGL budgets](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

Rain flight loses contrast and dark lines stand out against pale blocks. Preserve middle-distance cues using depth-sensitive extinction and wet highlights. Keep pilots oriented.

**Dependencies, cost and risk** — Fog and wet materials. Cap overdraw. Excess contrast can fake visibility.

**Accept when** — Repeat identical rain and haze descent. Testers identify next junction without HUD and no new frame pass on low tier.

### AT17 · Give waiting pedestrians a destination

Improve · P2 · 75.2/100 · `4354343434` · [Atlas](evidence/characters/S11.jpg) · [Traffic validation](https://sumo.dlr.de/docs/Simulation/Intersections.html)

Crossing has visible riders and people but a still pose conveys little intent. Link glance, wait and departure to accepted gaps and curb goals so yielding is readable.

**Dependencies, cost and risk** — Agent state and collision grid. Throttle mid field. Watch starvation.

**Accept when** — Across 20 seeded crossings log wait, gap and release with no collision or indefinite wait in passable cases.

### AT19 · Make traffic queues testable

Improve · P2 · 74.4/100 · `4444343434` · [Atlas](evidence/vehicles/S14.jpg) · [Traffic validation](https://sumo.dlr.de/docs/Simulation/Intersections.html)

Short trip moved but cannot distinguish safe queuing from hidden overlap. Replay seeded peak and off-peak junction traces with conflict zones, deceleration and discharge counters for credible travel.

**Dependencies, cost and risk** — Traffic step and spatial index. Offline logging. Citywide tuning from one junction would bias traffic.

**Accept when** — Compare residential, arterial and crossing queues at three hours. Report overlap count, throughput and longest blocked interval before tuning.

### AT23 · Check tile integrity before streaming

Improve · P2 · 73.8/100 · `3335532324` · [Atlas](evidence/performance/east.jpg) · [Tile cache](https://cesium.com/learn/cesiumjs/ref-doc/Cesium3DTileset.html)

OS33 review finds an offline validation opportunity as regions expand. Validate changed roots, bounds and referenced files plus seam fixtures to prevent holes on approach.

**Dependencies, cost and risk** — Manifest and validator licence review. Build cost only. False positives on extensions.

**Accept when** — Seed broken URI and bad bounds in test copies. Both fail before publish, unchanged valid controls pass.

### AT27 · Audit transit walking connections

Improve · P2 · 73.6/100 · `4334543334` · [Atlas](evidence/metro/door.jpg) · [Transport fields](https://gtfs.org/documentation/schedule/reference/)

Entrance A has a distinct destination. Transfer reachability remains unknown. Attach provenance and verified walk connectors to gates so users can finish the last leg without promised train service.

**Dependencies, cost and risk** — Entrance IDs and road graph. Precompute short links. Wrong-side routing risk.

**Accept when** — At Madavara and two other gates verify final side and legal crossing or clearly mark a missing link.

### AT13 · Break up broad roofs

Improve · P2 · 72.8/100 · `3544343434` · [Atlas](evidence/geography/hsr.jpg) · [Tile cache](https://cesium.com/learn/cesiumjs/ref-doc/Cesium3DTileset.html)

Large pale HSR roofs and Koramangala lid dominate the view. Use scale-aware material breakup and perimeter shadows tied to equipment clearance so large sites read at altitude.

**Dependencies, cost and risk** — Roof atlas and tile generator. Batch by material. Avoid false roof installations.

**Accept when** — Compare 60, 270 and 700 m on both roofs with no swimming, obvious repeats or equipment over edges.

### AT14 · Blend lake edges

Improve · P2 · 72.8/100 · `3544343434` · [Atlas](evidence/geography/yelahanka.jpg) · [WorldCover](https://esa-worldcover.org/en/data-access)

Lake boundary looks cut out despite convincing nearby swim ripples. Blend distance-to-bank wetness and documented vegetation bands for a readable shore.

**Dependencies, cost and risk** — Water masks and bank distance field. Extra texture lookup. Avoid shrinking swim extent.

**Accept when** — At Agara and Yelahanka compare noon and rain at three heights. Swim transitions stay on existing water mask.

### AT24 · Protect mission activation during transitions

Improve · P2 · 72.8/100 · `3245432324` · [Atlas](evidence/missions/lens.jpg) · [Status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

Immediate B script timed out once. Delayed B and construction path passed. Expose listener readiness and confirm objective activation for fast users before changing event semantics.

**Dependencies, cost and risk** — Mission subscriptions and test wait. One status update. Avoid double credit.

**Accept when** — Run 25 immediate and delayed starts. Record whether B arrives before ready. Either accept once or make pending state explicit.

### AT26 · Replace the roof fallback for supported rides

Replace · P2 · 71.8/100 · `3444433334` · [Atlas](evidence/vehicles/S15.jpg) · [Metro UX](https://www.cyberpunk.net/en/news/49597/update-2-1-patch-notes)

ST8 sees the canopy instead of a passenger seat. Add vehicle-local seated anchors and cutaway masks on autos so passengers see the street. Retain chase fallback elsewhere.

**Dependencies, cost and risk** — Vehicle meshes and near plane. Reuse exterior LOD. Avoid motion sickness.

**Accept when** — Record stops and turns on three auto variants with no canopy intersection and instant opt-out.

### AT25 · Reduce competing first-run prompts

Remove or simplify · P2 · 70.8/100 · `3344432334` · [Atlas](evidence/ui/landing.jpg) · [Target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)

Header, mission suggestion, flight rail and radio share the initial world. Prioritize the current task, collapse inactive suggestions after movement and retain a discoverable help path.

**Dependencies, cost and risk** — HUD layout after AT01. No extra render pass. Risk hiding discovery.

**Accept when** — First-time testers find Walk, search, ride and controls at 390 and 1280 px without overlapping targets.

### AT16 · Read street hierarchy at night

Improve · P2 · 70.6/100 · `3444343434` · [Atlas](evidence/lighting/night.jpg) · [WebGL budgets](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

Similar warm pools dominate HSR at dusk and night. Weight light spill by road class and simulated shutters to guide night exploration.

**Dependencies, cost and risk** — Time profile and emissive atlas. Avoid per-window lights. Do not imply true opening hours.

**Accept when** — Track street and dark side lane across 18–23h with stable window seeds on round trip and no flicker.

### AT18 · Connect animal pose to context

Improve · P2 · 70.0/100 · `3444333334` · [Atlas](evidence/animals/S06.jpg) · [Ground contact](https://rapier.rs/docs/user_guides/javascript/character_controller/)

ST3 moving cow shows leg phase but broad rigid flank. Avoidance unproven. Blend shoulder weight and head checks with existing avoidance to telegraph direction.

**Dependencies, cost and risk** — Animal rig and local neighbours. Near only. Avoid foot skating.

**Accept when** — Replay approach and empty control at viaduct. Compare stance drift, clearance and recovery without pose snapping.

### AT28 · Explain construction stages on return

Improve · P2 · 67.8/100 · `3344333334` · [Atlas](evidence/construction/handover.jpg) · [Data lineage](https://docs.overturemaps.org/guides/places/)

North mock site changes from foundation to handover through date controls. Add a compact before and after view keyed to simulated stage so visitors understand why a site changed.

**Dependencies, cost and risk** — Demo state and provenance. Swap in place. Never imply real project completion.

**Accept when** — Compare foundation, rain hold, finish and handover with mock label on every view. Return to former date restores stage.

## P3 — Differentiators

### AT30 · Build a neighbourhood field notebook

Add · P3 · 82.0/100 · `4455353434` · [Atlas](evidence/ui/intel.jpg) · [Data lineage](https://docs.overturemaps.org/guides/places/)

Intelligence and custom routes coexist without an evidence trail in the tested mission. Attach region, provenance, camera and time to a saved discovery for repeatable comparison walks.

**Dependencies, cost and risk** — Mission schema and layer IDs. Store metadata only. Avoid personal location export by default.

**Accept when** — Revisit a Whitefield observation after reload and flag changed data vintage. Export excludes private notes unless opted in.

### AT31 · Record a reversible descent

Add · P3 · 77.2/100 · `3554353434` · [Atlas](evidence/gameplay/flight.jpg) · [Motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)

Manual flight changes scale quickly. Repeating the same shot is difficult. Save a local flight path with terrain clearance, easing and user takeover to share camera technique.

**Dependencies, cost and risk** — Camera controller and readiness gate. Limit keyframes. Avoid clipping and nausea.

**Accept when** — Repeat HSR descent twice within 2 m of endpoint, cancel immediately, reduced motion allows cuts.

### AT32 · Chain auto and gate journeys

Add · P3 · 75.4/100 · `4354354434` · [Atlas](evidence/metro/doors.jpg) · [Metro UX](https://www.cyberpunk.net/en/news/49597/update-2-1-patch-notes)

Auto and entrance selection work separately. No passenger proof. Use AT27 walking links and safe stops for a ride then walk challenge with gate arrival as the goal.

**Dependencies, cost and risk** — Route IDs, mission contracts and AT03. Plan legs lazily. Avoid phantom boarding.

**Accept when** — Arrive, exit, cross and reach correct entrance in order. Jumping directly to gate cannot earn ride credit.

### AT29 · Visit a simulated shop threshold

Add · P3 · 74.0/100 · `4454254544` · [Atlas](evidence/buildings/S03.jpg) · [Ground contact](https://rapier.rs/docs/user_guides/javascript/character_controller/)

Open display has no interaction at ST2. After AT04 add one bounded, explicitly fictional browsing bay with staff pickup objective and reversible exit.

**Dependencies, cost and risk** — Licensed generic kit, interior visibility and mission contracts. Stream one room. Avoid double walls.

**Accept when** — Walk from street, complete pickup, exit, reload and repeat with shutters closed. No invented merchant hours.

### AT33 · Guide a dawn wetland walk

Add · P3 · 72.0/100 · `3444353434` · [Atlas](evidence/terrain/swim.jpg) · [WorldCover](https://esa-worldcover.org/en/data-access)

Agara has immersion and reeds. Ecology is hard to interpret in motion. Offer a shore route with observation prompts tied to water masks, season and sourced habitats.

**Dependencies, cost and risk** — Walkable shoreline and attribution. Activate locally. Never infer live sightings.

**Accept when** — Traverse dry route and rainy variant without forced swim. Unsupported species remain absent from facts.

### AT34 · Scope a real Nandi ascent

Research further · P3 · 71.2/100 · `3455255554` · [Atlas](evidence/terrain/nandi.jpg) · [City context](https://chikkaballapur.nic.in/en/tourist-place/nandi-hills/)

Selector reaches the approach. Summit lies beyond current cells. Survey coverage extension, rights and trail topology before promising a climb so destinations are honest.

**Dependencies, cost and risk** — DSM, bounds, search, route graph and field validation. Extra tiles. Access can change.

**Accept when** — Publish go or no-go with vertical errors, route gaps, permissions and asset budget. No summit mission until passed.

## P4 — Experiments

### AT35 · Test deformation on one walker

Research further · P4 · 61.6/100 · `2544244553` · [Atlas](evidence/characters/S08.jpg) · [Ground contact](https://rapier.rs/docs/user_guides/javascript/character_controller/)

Current rigid node model cannot continuously deform elbows. Compare one licensed skinned near avatar to AT07 at equal size for believable joint bends.

**Dependencies, cost and risk** — Asset rights, rig and LOD handoff. GPU palette and memory. Risk visible switching.

**Accept when** — Blind preference beats rigid baseline without >5% p95 cost or visible pose discontinuity, else retain rigid.

### AT36 · Test one surveyed landmark patch

Research further · P4 · 50.2/100 · `1534145552` · [Atlas](evidence/geography/mg.jpg) · [Cloudflare limits](https://developers.cloudflare.com/workers/static-assets/platform/limits/)

District-scale MG Road has few recognizable vertical cues. Compare a rights-cleared image reconstruction with a hand-authored proxy for easier orientation.

**Dependencies, cost and risk** — OS16 and OS25 offline, capture rights, privacy and masks. Heavy transfer and baked shadows.

**Accept when** — Evaluate recognition, bytes and day/night seams. Reject identifiable faces, incompatible terms or a second renderer.
