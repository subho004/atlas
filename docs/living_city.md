# Street life across Bengaluru

Traffic, pedestrians and animals use nearby road graphs throughout the mapped area. [Regional activity profiles](regional_simulation_profiles.md) explain how local streets, places and the clock shape the simulation. The HSR tours below provide repeatable test locations. See [citywide validation](day_cycle_validation.md) for comparisons across neighbourhoods.

[Close-up benchmark](realism_benchmark.md) · [Matched car, face and gait recordings](visuals/realism/index.html)

[Walk comparison](visuals/people/compare.jpg) · [Walk and traffic recording](visuals/people/walk.mp4) · [Measurements](implementation_progress.md#walk-and-traffic-validation)

[Watch the 36-second browser recording](visuals/living/tour.mp4) or [start the local build](http://localhost:3130/). The recording joins six real-time captures from the running app. The train, pedestrians and traffic run locally. The fleet, people, shop operations, service patterns and counts are illustrative.

![Morning traffic on Outer Ring Road](visuals/living/buses.jpg)

## Reproduce a visit

In **Environment**, select 18 December 2026, Winter, Clear, Weekday and 100% population. Choose a time in IST. Switch to Walk or Fly, open **Places** (M), and select a destination. Press **Replay** in Environment after the view settles. Replay restarts street activity from the current camera position. The metro keeps following the clock. A fixed date, minute, weather, profile, density, mode and device tier reproduce the same initial choices. Loading time and input affect the displayed frame.

| View                                                       | Time                                             | What to watch                                                                                                                   |
| ---------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| [Outer Ring Road · buses](visuals/living/buses.jpg)        | 08:35                                            | Mixed two-wheelers, cars and public transport on a divided road                                                                 |
| [Auto-rickshaw route](visuals/living/residential-1230.jpg) | 12:30                                            | Residential lane with doors on both sides and small vehicles                                                                    |
| [19th Main Road](visuals/living/rush.jpg)                  | 08:35                                            | Delivery riders, crosswalks and foot traffic from the verge                                                                     |
| [Service Road · crossing](visuals/living/crossing.jpg)     | 11:59                                            | Turning traffic with viaduct and pedestrian approaches                                                                          |
| [Swabhiman Park](visuals/living/park.jpg)                  | 07:12                                            | Early walkers and runners                                                                                                       |
| [19th Main · cafés](visuals/living/night.jpg)              | 20:10                                            | Lit shops and evening activity                                                                                                  |
| [27th Main · shopfronts](visuals/living/shops-0835.jpg)    | 08:35 and [22:10](visuals/living/shops-2210.jpg) | Compare display light and shutter position at the same shop                                                                     |
| [Yellow Line · viaduct](visuals/living/rail.jpg)           | 08:37                                            | Select **1×** to watch the trains pass beside Bommanahalli. [Walk view](visuals/living/walk-rail.jpg) looks up from the street. |

[Tablet in rain](visuals/living/tablet.jpg) · [Mobile in rain](visuals/living/mobile.jpg) · [Street life controls](visuals/living/settings.jpg). Counts describe all simulated actors nearby. The detailed count covers actors with loaded animated geometry selected for the current view. Slots include both active and reusable records. The small area label uses nearby path categories and can pick a park or shops beside the named road.

## Yellow Line timetable

**Environment → Yellow Line** shows the next estimated departure from Bommanahalli and Hongasandra toward each terminus. Live time uses the browser’s civil time on the simulated Bengaluru clock. Picking a time pauses the trains. Use **1×** to resume or speed up to see peak service. **At platform** appears during the 24-second stop at normal speed or while paused. At higher speeds the panel shows the sample time. Population density at zero hides trains without changing the timetable.

The [local timetable](../src/features/atlas/engine/living/rail-timetable.ts) uses [BMRCL’s terminal schedules](https://www.bmrc.co.in/metro-timings/) from the [archived Yellow Line tables](https://github.com/Vonter/bmrcl-gtfs/tree/main/images) checked on 19 December 2026. Update both directions there when BMRCL changes the service. Each frequency band begins with a departure, and the final departure runs once. The 06:56–07:07 Monday interval follows the Tuesday to Friday 11-minute spacing. The first Saturday band from RV Road says 20 minutes across a 25-minute span. Atlas uses the printed endpoints 06:00 and 06:25.

| Calendar pattern  | First from both terminals | Last from RV Road | Last from Bommasandra |
| ----------------- | ------------------------- | ----------------- | --------------------- |
| Monday            | 05:05                     | 23:55             | 22:42                 |
| Tuesday to Friday | 06:00                     | 23:55             | 22:42                 |
| Saturday          | 06:00                     | 23:55             | 22:42                 |
| Sunday            | 07:00                     | 23:55             | 22:42                 |

Use calendar chooses the day in IST. Weekday retains Monday's early start on Mondays. Weekend uses Saturday except on Sundays. Holiday uses Saturday. Under Use calendar, the [service model](../src/features/atlas/engine/living/rail-service.ts) also approximates selected Karnataka holidays in 2026 and 2027 with Saturday service. See [2026 holiday examples](https://metroroute.net/bengaluru/metro-timings) and the [2027 state notification](https://ifxng3igsmvptlcs.public.blob.vercel-storage.com/doc/event/474f5044-9924-438b-b0d0-6dc1e1e4aaf5-NMWBeAvKollYkhm47B8nyd9Pf78LQ1.pdf#page=4). Other years fall back to day of week. There is no passenger service before [11 August 2025](https://www.moneycontrol.com/news/india/bengaluru-metro-yellow-line-passenger-services-will-commence-at-6-30am-from-august-11-13431391.html). The launch day uses an approximate initial service starting at 06:30, including inferred late intervals. Subsequent dates use the modern pattern. Historical timetable changes, special events and live delays are outside the model.

The [unofficial GTFS estimates](https://github.com/Vonter/bmrcl-gtfs) informed the local offsets. Atlas models departure from Bommanahalli 10 min 30 s after RV Road, and from Hongasandra 20 min 30 s after Bommasandra. Each following stop is 130 seconds later. Track distance determines cruise speed with 16-second acceleration and braking ramps. Both mapped tracks clear in less than the shortest headway of 330 seconds, so each reuses one six-car train. The last 23:55 trip still serves both stations after midnight. The station board and rendered trains query the same departures locally.

## Stand in the path

Select Walk, Swabhiman Park and third person. In Environment select 18 December 2026 at 17:10 IST, Weekday, Clear and 100% density. Press Replay, close the panel and stand still. [Watch the recording](visuals/realism/passing.mp4) or run `ATLAS_RECORD=1 sh e2e/passing.sh /tmp/atlas-walk-check` with a fresh output directory.

A pedestrian who stops for the player waits 0.60–1.15 seconds before checking both sides. Further attempts are spaced 0.35 seconds apart. If a gap opens, the walker passes, clears anyone waiting opposite and rejoins the original path. Another walker in the gap can extend the wait up to eight seconds. With no usable route, the walker can turn back. Crossing, shop entrance, animal and vehicle routes retain their own movement rules.

## From source to movement

- [Map methodology and attribution](data.md). The original HSR graph covers a 4.096 km square. The surrounding 1,148 cells have separate local graphs and share a [passenger road network](road_connectivity_audit.md). The offline generator reads the same Overture segments used by the renderer, including directional access restrictions. Grade-separated and restricted vehicle segments are omitted conservatively. Buildings, land use, names, parks and inferred storefront approaches contribute to seven local activity types. Shops are fictional. A corridor label or pedestrian costume does not identify any occupant or business.
- [Street graph](../public/atlas/life.json) has 35,082 directed edges. Each row stores path type, activity type, usable width class in metres, local east/north coordinates, successor indices and an optional airport corridor hint. There are 7,076 vehicle directions, 23,258 footpath directions, 1,930 crossing directions and 2,818 shop directions. Vehicles use inferred left-side lanes. Paths are tested against buildings, water, trunks, poles, fixtures and the 75 rail piers. Six directed crossing rows lack a viable exit. Routing ignores them.
- [Rail profile](../public/atlas/metro.json) follows the two mapped Yellow Line tracks. Platform locations use two large intersecting building footprints. The deck is about 17 m above smoothed terrain with level platform sections. A six-coach model samples the grade and tangent independently for each car. The [Yellow Line timetable](#yellow-line-timetable) controls which trips occupy the viaduct.
- [Scheduler](../src/features/atlas/engine/living/schedule.ts) uses the [browser-local day cycle](day_cycle.md), or a user-selected time. Seven daily periods, school windows, calendar overrides and rain affect demand, destinations, activities, speed and braking. A manual clock freezes the lighting and activity window while movement continues. New batches receive independent seeds every six simulated seconds. A live clock rolls into a new quarter hour without restarting all actors.
- [Navigation](../src/features/atlas/engine/living/access.ts) propagates reachability back from the edge of the nearby area for four width classes. The [route chooser](../src/features/atlas/engine/living/routing.ts) combines continuity, turn radius, goal area, prior road, partner seed and available shop links. Pedestrians pause at commercial thresholds. Taxis, autos and couriers can brake for a short stop with a lateral offset limited by available clearance.
- [Simulation](../src/features/atlas/engine/living/simulation.ts) checks local separation every 50 ms. Steering updates at 20, 10 or 5 Hz according to distance. A 16 m grid bounds neighbour queries. Traffic slows before turns and yields to people, the player and reserved crossing movements. Proposed steps are checked using oriented bounds or pedestrian circles. This cannot exclude every clothing, mirror or terrain intersection. Moving actors have no individual Rapier bodies.
- [Renderer](../src/features/atlas/engine/living/render.ts) interpolates positions, heading and stride distance between ticks. Detailed models use eight shared body and clothing profiles, 37 traffic bodies and two different auto-rickshaw models. The wardrobe covers age, body scale, hair and accessories. The player and the crowd share a two-legged motion controller. Dogs, cats, goats and cattle share a four-legged rig and use the same contact solver as pedestrians. Wheel travel, steering, bike lean, headlamps, indicators and brake lights respond to motion. The nearest five vehicles and eight walker contact points also contribute short-range road lighting or contact shade.
- At normal density the active caps are 95 vehicles and 152 walkers including animals, or 255 and 120 at altitude. Compact mode scales the counts to 70% and Eco to 48%. At most 20 people and 20 vehicles get animated geometry on desktop, 10 on narrow screens, 6 in Eco. Up to four animals on desktop, two on compact and one in Eco share the walker budget. The renderer pools their models separately. Distant animals use billboards. [Distant vehicles](../src/features/atlas/engine/living/vehicle-batch.ts) use a fixed batch of up to 332 cards and one shared sheet. Distant people use a [separate batch](../src/features/atlas/engine/living/crowd-batch.ts) so clothes, hair and skin keep independent colours. Geometry slots are separately bounded at 26 people and 30 vehicles. Outside the active region the city is reconstructed on demand. The street graph stays in memory.

## Bengaluru street fleet

[Compare before and after](visuals/living/fleet-comparison.jpg) · [Inspect the new vehicles](visuals/living/fleet.jpg) · [Rebuild the meshes and view sheet](mesh.md)

For a repeatable ride past the camera, choose **Walk**, 18 December 2026, Weekday, Clear, 100% population, then press **Replay**. Try **Service Road · crossing** at 12:30 for a commuter motorcycle, 13:35 for a scooter and 17:35 for a faired sport bike. Try **Outer Ring Road · buses** at 08:35 for the low-floor electric bus and 15:05 for a small goods truck. At **17th Cross Road** the 07:50 replay shows a two-tone crossover in profile.

[Trip selection](../src/features/atlas/engine/living/schedule.ts) sets the travel purpose. A [separate seeded draw](../src/features/atlas/engine/living/vehicle-model.ts) picks a model for that road and time. The 39 moving bodies include ten two-wheeler profiles and twelve passenger cars. The other seventeen cover passenger and cargo three-wheelers, buses, freight and municipal or emergency services. School buses need a school activity window and an approach at least 8 m wide. Pickups longer than 5 m use the same turn-limited route search as full-size buses. A vehicle keeps its paint and rider clothing when the renderer switches to a distant view. At each population refresh, an approach with three or more drivers waiting at least two seconds stops accepting new spawns. Vehicles already on the road continue through the ordinary collision, crossing and turning checks.

The mix is inferred. [Registration figures reported by the Times of India](https://timesofindia.indiatimes.com/city/bengaluru/1-2cr-vehicles-in-bluru-900-per-km/articleshow/129988726.cms) guided the emphasis on two-wheelers. Registrations cannot establish model shares on a specific HSR road. The geometry is original, without manufacturer badges. The model families reflect common forms, including [commuter motorcycles](https://www.heromotocorp.com/en-in/motorcycles/splendor-plus.html?id=54), [electric scooters](https://www.atherenergy.com/450), [tall hatchbacks](https://www.marutisuzuki.com/arena/wagon-r), [MPVs](https://www.marutisuzuki.com/arena/ertiga) and [electric autos](https://mahindralastmilemobility.com/treo-plus).

## Couriers and commuters

For a close encounter, search **Go Pizza** in Walk at 18:15 using the settings above and press Replay. Watch the pavement for the approaching red polo and the orange insulated pack. Try **17th Cross Road** at 15:00 for a Swiggy motorcycle and 17:45 for a Zomato motorcycle. Choose **Swabhiman Park** at 17:30 for glasses, lanyards and a laptop backpack. Search **Urban Vault** at 08:00 to compare a short-sleeved commuter, a kurta and a shirt with a tie.

Each courier keeps a seeded service colour and plain typeset name. Swiggy, Zomato, Blinkit and Zepto appear in the simulation. These sightings, uniforms and routes are inferred. Atlas has no live order, employment or location data from these companies.

The [Walk captures](visual_quality_tracker.md#couriers-and-commuters) show the actual streets. Run `sh e2e/realism.sh /tmp/atlas-workwear workwear` from the repository root against port 3130 with a fresh output folder. This option saves performance samples, stills and browser logs. The default benchmark still captures the original four films.

## Rebuilding the pedestrians

The shipped app needs only the generated files. The optional offline compiler uses Python, NumPy and FFmpeg. Use the [pinned MakeHuman repository](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482) and the unmodified [CC0 system pack](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). The base mesh, shape targets, skin textures and hair are [CC0 core assets](https://static.makehumancommunity.org/mpfb/faq/is_it_really_free.html). Credits in the source include Manuel Bastioni, Data Collection AB, Joel Palmius and Jonas Hauquier. These are illustrative characters. Their faces and wardrobes are inferred and have no connection to the identities of local residents.

```sh
MH=/path/to/makehuman/makehuman/data
python pipeline/people.py "$MH/3dobjs/base.obj" /path/to/makehuman_system_assets_cc0.zip "$MH/targets"
python -m unittest discover -s pipeline -p '*_test.py'
```

[Portrait assembly](../pipeline/portraits.py) verifies the ZIP and OBJ digests. [Shape fitting](../pipeline/face_targets.py) verifies twelve files together in declaration order. It sculpts the jaw, cheeks, nose and age, then fits hair to the changed scalp with the source barycentric weights. The compiler ships a cropped face texture and a packed hair mask and shading map in one 768 × 384 JPEG per profile. [Garments](../pipeline/garments.py) are fitted locally to the walking rig. Each of eight GLBs uses the [same 38 joints](living_world_anatomy.md) and one primitive. A shared knuckle arc supports four finger hinges with a separate thumb on each wrist. The existing hiking model follows the same leg and arm targets with fewer joints and rigid boots. Publish the matching `people-*.glb` and `portrait-*.jpg` together.

[The shader](../src/features/atlas/engine/living/wardrobe.ts) uses UV0 for material and occlusion, UV1 for the atlas, eyes or bind-space cloth coordinates and normalized UV2 for expression displacement on skin or [sweep and trailing motion](technical_decisions.md#pedestrian-fit-and-hair-movement) on hair. Eyelids and mouth occupy disjoint vertex sets. The current head transform rotates these offsets after skinning. [The pose controller](../src/features/atlas/engine/living/poses.ts) shares temporary matrices and suppresses secondary gestures in reduced motion. [The distant crowd](../src/features/atlas/engine/living/pedestrian-sprites.ts) reuses eight orientations, six phases and a resting pose for each wardrobe. Both draw paths use the same eased speed and stride distance. Changing detail no longer resets the leading foot.

Run `ATLAS_RECORD=1 sh e2e/people.sh /tmp/atlas-people` from the project root on a production server at port 3130. The script uses the minimum walking field of view and identical manual time settings. It records the park, a crossing and 17th Cross and saves unedited full-frame screenshots. Use `ATLAS_WALK_VIEWS=1 ATLAS_SOAK=1 pnpm exec vitest run src/features/atlas/engine/living/flow.test.ts --reporter verbose` to run the same verge coordinates used by the place menu.

## Street mechanics

[View the browser captures](visuals/street/index.html) · [Walk benchmark](realism_benchmark.md)

Start in Walk, set 18 December 2026, Weekday, Winter, 100% population, then choose a saved location. Use High to inspect detail and Auto for timing.

| Where                  | Conditions                     | What to check                                                                                                               |
| ---------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| 27th Main · shopfronts | Clear, 08:18 → 08:28 → 08:36   | Steel curtain, guide channels and rigid pull rail. Move sideways to separate shelving, counter and back wall.               |
| 27th Main · shopfronts | Rain, 19:10 → 21:36            | Watch the light fall across nearby paving and people. After closing, the display goes dark and the shutter returns.         |
| 19th Main Road         | Clear, 11:35 and 08:35, Replay | Look down toward the crossing for the hatchback and delivery bike. Compare the front and rear wheels as each vehicle turns. |
| 17th Cross Road        | Rain, 08:35 and 19:10, Replay  | Watch the wipers on the approaching cars, then headlight and tail light reflections on the street after dark.               |

The civil clock sets inferred business hours. Weekday retail runs from 08:30 until 21:30 IST. See [time profiles](day_cycle.md) for other days. The shutters start opening at 08:26 and finish closing at 21:34. Large clock jumps take about 3.4 seconds to animate. Shutters share the selected day’s retail schedule. Door and window interiors are projected surfaces and the building collision boundaries remain closed.

The routing graph retains its swept paths and reservations. For display, analytic tangents along each connector smooth out the straight chords. The maximum difference at a body corner is 20 cm. The axle solver samples the triangulated terrain plus the road layer offset. A sprung shell moves against separately steered, rolling wheels. Steering, suspension rates, tyre dimensions and weight transfer are estimates. These are ambient vehicles with kinematic contact. A raised drain cover or individual kerb does not yet move the wheel.

Light comes from up to four oriented nearby shop displays and the nearest five vehicle pairs of lamps. Their direction affects people and vehicles as they pass. The street shader uses approximate beams and two volumes per wet reflection. Walls and intervening vehicles do not fully occlude that light. The vehicle skyline uses 16 angles per detailed vehicle in a shared 1 MiB field reconstructed from mapped outlines, procedural canopy sizes and terrain. It distinguishes trees from rooflines but cannot reflect a specific window or passing pedestrian.

Reproduce from the project root against a production build on port 3130. Use fresh output paths.

```sh
sh e2e/street.sh /tmp/atlas-shop-check
sh e2e/steering.sh /tmp/atlas-turn-check
sh e2e/realism.sh /tmp/atlas-vehicle-check
ATLAS_COLLECT=1 sh e2e/tour.sh
```

## Movement by body plan

[Watch the recordings](visuals/motion/index.html) in a local browser, or run `sh e2e/motion.sh /tmp/atlas-motion` with a fresh destination and the production server on port 3130. The recordings use the normal simulation. The park visits use 18 December 2026, Weekday, Clear, 100% density, winter and the narrowest Walk field of view. At 13:45 the camera sidesteps to see the small dog. At 16:05 the larger dog moves away from the viewer. Movement during a timed keypress and model arrival can vary between runs.

The [shared solver](../src/features/atlas/engine/gait.ts) handles stride phase and two-link joints. The [contact controller](../src/features/atlas/engine/living/support.ts) keeps the supporting foot in world space, easing its correction away during swing. It drops contacts after discontinuities and limits correction to 11.2 cm times body scale. [Player footwork](../src/features/atlas/engine/navigation/footwork.ts) uses actual displacement, signed stride, airborne height and immersion. The solver samples the district height grid with the path offset. Individual kerb edges, stair treads and loose clothing are outside this model.

Dogs appear on park and residential paths. Cats also visit commercial streets. The [population rules](../src/features/atlas/engine/living/animals.ts) choose only solo candidates. During dry weather from 06:00 until 18:45 IST, a long residential verge can also host a goat or cow. They need at least 1.16 and 1.20 m of path width respectively. A cow can start on a narrow verge only if it leads to a usable crossing. Livestock need a straight residential exit on the far side. All four avoid shop interiors. The paths are derived from the map. Individual animals, coats, size, counts and times are illustrative.

Each skin uses [the same joint controller](../src/features/atlas/engine/living/quadrupeds.ts). Smaller animals cover less distance per stride. Cats have a narrow paw track, goats lift their hooves through a brisk trot, and cattle keep a four-beat walk. Head turns, ear flicks and tail motion continue through brief stops. The [distant renderer](../src/features/atlas/engine/living/animal-sprite.ts) uses eight angles with six walk phases and rest. Dogs, cats and goats also have six trot phases. The resulting 368 possible images are generated on demand.

Run `sh e2e/animals.sh /tmp/atlas-animals` with the server on port 3130 and a new destination directory. It samples frame times before recording and checks requests and console output. It uses the same date and weather as the dog recordings. Review the [Walk clips](visuals/motion/index.html) for visible animals and contact with the path. Successful model downloads alone cannot verify framing.

## Pedestrian activities

In Walk mode, open **Environment → Street life** for a count of current activities within 70 m. These are simulation states. Counts can include people behind you or around the corner. An empty line means there are no current activities to report.

- [Site extraction](../pipeline/pedestrian-sites.mjs) reads the pinned place catalogue and [metro map](../public/atlas/metro-stations.json). Run `node pipeline/pedestrian-sites.mjs` after either input changes. The compact ENU file contains 341 bus stop or terminal anchors, 237 metro entrances or fallback station centres, 60 railway stations and 298 scenic points. The extractor excludes bus depots and records marked closed. Rounding to metres and matching nearby paths can introduce errors. These points give context, not exact boarding positions or live passenger data.
- [Destinations](../src/features/atlas/engine/living/destinations.ts) project anchors onto the walk network using spatial bins and memoize results for the lifetime of each edge. Bus stops use a 5 m search radius, metro access uses 14 m and rail or scenic points use 42 m. At initial Walk load, up to eight commuters approach selected sites within the regular population budget. A terminal path needs a connected way back. During normal motion walkers consider their own path and legal successors. A five-edge history discourages loops.
- [Outings](../src/features/atlas/engine/living/outings.ts) have an approach, a bounded stay and a cooldown. Weather, local time, group, role and nearby people affect eligibility. New decisions run at staggered half-second intervals near the camera. Crossing, player avoidance, path clearance and the 20 Hz footprint checks retain priority. Dog walkers adjust to a companion's progress. Conversation partners use reciprocal IDs to avoid talking to a recycled actor.
- [Poses](../src/features/atlas/engine/living/poses.ts) blend handset, stretching and hailing gestures into the existing articulated body and terrain-aware foot solver. A bag occupies the right hand, so that profile hails with the left. Only nearby pedestrians get the detailed models. The current system models visits at connected shop thresholds. Solid buildings have no walkable interior. Waiting passengers do not board scheduled vehicles. A dog companion can separate when a path diverges.

### Reproduce the pedestrian checks

Run `sh e2e/outings.sh /tmp/atlas-outings` with a fresh folder against the production server on port 3130. The tour replays a clear weekday at 08:35 IST and captures both the street and the nearby activity readout. The [regression tests](../src/features/atlas/engine/living/outings.test.ts) also check the underlying graph, departures, changing conditions, queue spacing and pooling.

In a 30-second simulation sample at 08:35, the HSR BDA stop had up to three waiting pedestrians. MG Road had up to five near metro access and Whitefield had up to four near rail. Koramangala had up to six browsing. Cubbon Park had up to seven stretching and four photographing. No simulated transit waits appeared at the sampled Cubbon Park and Koramangala pins. These are peak counts at fixed coordinates, not real passenger estimates. Moving the player or changing the device tier can change the sample.

## Weather wear and shelter

- **Winter** season adds sleeves, full-length legs, a muffler and a thicker knitted top through the [wardrobe shader](../src/features/atlas/engine/living/wardrobe.ts). Courier jerseys keep their brand colours.
- In **Rain**, about six in ten walkers raise an [umbrella](../src/features/atlas/engine/living/umbrellas.ts), in either hand. Shoppers use the left because their bag fills the right. Couriers and milk or newspaper rounds carry on working.
- The others hurry to [cover](../src/features/atlas/engine/living/shelter.ts): the footway beside a mapped shopfront, a transit stop, or a shopping or dining block. They wait there until the rain stops. A walker on a street with none of these keeps running. They stand on the footway, not under a modelled roof, and only walkers near the view look for cover.
- Your own [walking character](../src/features/atlas/engine/living/player-wear.ts) adds a knitted cap in Winter and holds an umbrella in Rain, except while swimming. The flying character is unchanged.

## Traffic controls and queues

Use **Walk → 19th Main Road → Environment → Street life**. Replay at 08:35 on a December weekday. Watch the approaches for at least 52 seconds. The waiting count includes vehicles stationary for over half a second, excluding scheduled pickups and parked vehicles. The signal subset counts those on controlled approaches during a stop phase. These are local simulation totals, including vehicles outside the camera frame.

### Data and model

The road compiler uses Overture direction and access, road class, and clearance around barriers. Narrowed usable width can differ from the original road class. The [day profiles](day_cycle.md) set demand by hour, calendar, land use and weather. Longer continuous arterial corridors receive more peak traffic. The [Bengaluru Traffic Index](https://www.tomtom.com/traffic-index/city/bengaluru/) provides context for rush periods. The model has no live counts or calibration for individual streets.

- [Traffic controls](../src/features/atlas/engine/living/signals.ts) group incoming arms that share legal exits. Crossing lines alone cannot create a junction. At least three arms, two approaches at least 7 m wide and 8 m long, and two distinct axes are required. A locally hashed offset starts a 52-second cycle with 25 and 17 seconds of green, each followed by 3 seconds of amber and 2 seconds of all red. These inferred controls affect motion. The scene has no matching roadside signal heads. Replay restarts the motion clock. Holding the selected civil time leaves traffic moving.
- [Following](../src/features/atlas/engine/living/spacing.ts) reserves reaction travel and compares available bumper clearance plus leader braking distance with the follower's stopping distance. Seed, body class and rain modify headway. [Junctions](../src/features/atlas/engine/living/junctions.ts) retain swept turn reservations, crosswalk checks and downstream space checks. Ambulances get three seconds of priority near a competing approach. They still obey signals and committed traffic. Shallow merges with close endpoints use up to 7 m of setback.
- The local graph supplies a single traversable path per permitted direction. Narrow riders can move laterally around kerb stops within the exported clearance. Arbitrary parallel lane changes would require adjacent same-direction lane geometry and permissions. Some two-wheelers park for 12–25 seconds off peak. Hired autos match nearby stop lines by heading and position on their separate continuous itinerary. Curved or parallel roads can make that match ambiguous.
- The current engine already provides 20 Hz footprint checks, spatial bins, pooled actors, reduced steering frequency with distance and aggregate aerial traffic. [SUMO car following](https://sumo.dlr.de/docs/Car-Following-Models/index.html), [signal programs](https://sumo.dlr.de/docs/Simulation/Traffic_Lights.html) and [sublane movement](https://sumo.dlr.de/docs/Simulation/SublaneModel.html) informed the design. Using these ideas locally avoids shipping a second simulation engine, converting the network at runtime or synchronizing two sets of vehicle positions.

### Validation

Run `sh e2e/traffic.sh /tmp/atlas-traffic` from the root with a fresh output directory and the production server on port 3130. Set `ATLAS_URL` to override the address. The script uses agent-browser to capture WebGL metrics, screenshots, local activity, post-GC JS heap, console and request failures. Set `TRAFFIC_CYCLE=0` for the original seven-stop performance route.

At 19th Main the five browser samples over roughly one minute showed 2, 6, 9, 11 and 3 vehicles waiting on signal approaches. The pool remained at 318 slots. The longer browser tour reached 54 FPS and 281 MiB post-GC JS heap at Indiranagar. Sampling is sensitive to asset loading and visit order.

On the matched seven-stop route, agent-browser at 1280 × 800 returned 59–60 FPS before and after. The P95 frame interval after the change was 16.7–16.8 ms. Post-GC heap ranged from 174–236 MiB before and 141–241 MiB after. This measures the whole JS application, excludes GPU memory and cannot establish a leak trend. No failed resource responses or console errors were recorded. A separate 390 × 844 development check showed the queue counts under Street life.

| Browser stop          | Active vehicles | FPS | Post-GC heap (MiB) |
| --------------------- | --------------: | --: | -----------------: |
| Service Road crossing |              95 |  59 |                141 |
| Residential zebra     |              69 |  60 |                202 |
| Outer Ring Road       |              95 |  60 |                179 |
| 19th Main cafés       |              95 |  60 |                201 |
| Indiranagar           |              95 |  60 |                241 |
| Hebbal                |              94 |  60 |                197 |
| Electronic City       |              29 |  60 |                234 |

A separate deterministic run sampled motor-related footprint overlap every 200 ms for two minutes per location at 08:35 IST on 18 December 2026, clear weather and 100% density. The camera was at 1.7 m without a player obstacle in the junction. No overlaps appeared at those sample times. The moving share counts vehicle samples above 0.5 m/s. Peak queue counts vehicles waiting for two seconds or more on one directed edge outside scheduled pauses. Long waits remain possible. The Hebbal regression fell from 113 s to 37 s after moving the merge line upstream.

| Site            | District metres (x, y) | Moving share | Peak queue | Longest wait |
| --------------- | ---------------------- | -----------: | ---------: | -----------: |
| HSR 19th Main   | 522.66, 236.39         |          80% |          7 |         32 s |
| Jayanagar       | -6545, 1522            |          68% |          8 |         36 s |
| Indiranagar     | 1134, 5857             |          68% |          8 |         63 s |
| Whitefield      | 12827, 9156            |          76% |          9 |         36 s |
| Hebbal          | -5370, 14128           |          64% |          8 |         37 s |
| Koramangala     | -2872, 1938            |          70% |         17 |         39 s |
| Electronic City | 3492, -8356            |          88% |          9 |         28 s |

## Remaining limits

Lane widths, access, crossings, destinations, family groupings, curb stops and hours are approximations. There is no verified traffic-signal phase data, dispatch feed, continuous door-to-interior navigation, dedicated parking manoeuvre model or individual long-distance itinerary. Emergency dispatch and signal preemption are outside the model. People can split from groups, and pedestrian paths can end at incomplete sidewalks. The simplified faces, garment shapes, distant cards, repeated plates, train lighting and sparse side streets remain visible limitations. See the [measurements](implementation_progress.md) and [priorities](implementation_roadmap.md).
