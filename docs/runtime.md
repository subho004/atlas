# Bengaluru runtime and verification

## Architecture

The implementation brief supersedes the engine and physics recommendations in the [research baseline](technical_research_and_architecture.md). A single [CesiumJS](https://cesium.com/learn/cesiumjs/ref-doc/Cesium3DTileset.html) widget handles camera, sky, streaming, LOD and shadows. The static Next.js shell loads the browser build locally. The 3D scene uses local assets. Place search uses either the Next.js route or a static browser index. Zustand holds mode, controls and low-frequency HUD updates. Camera frames and physics stay outside React. The same scene stays mounted when changing mode.

The offline Python pipeline and Node meshopt encoder produce 3D Tiles 1.1. The shared east-north-up frame anchors the 64 HSR detail tiles at 77.64° E, 12.915° N, 900 m. Cesium loads visible meshes and adds detail by screen error. The app reads and validates the 5 MB footprint, road, place and terrain database and the tree, pole and fixture indexes up front. This improves collision availability but adds initial CPU and memory costs. Beyond the HSR core, Atlas streams regional meshes and nearby collision cells. See [regional streaming](city_streaming_architecture.md) for the tile hierarchy and [simulation profiles](regional_simulation_profiles.md) for traffic and pedestrians. The site uses ordinary Next public asset revalidation, without a persistent service worker or immutable build IDs.

Auto quality samples actual render throughput each second. It reduces resolution and relaxes screen error below 34 FPS, on p95 frames over 42 ms or below 46 FPS at the highest tier. Returning to a higher tier requires ten samples above 52 FPS with p95 below 29 ms. The tile cache target is 96 MiB on small screens and 192 MiB on large ones, plus 32 MiB overflow. Required visible tiles and other GPU resources can exceed these targets. Eco caps rendering at 30 FPS. WebGL loss or failed initial loading shows a retry action.

Walking loads [Rapier](https://rapier.rs/docs/user_guides/javascript/getting_started_js/) on demand. A kinematic capsule sweeps against nearby vertical boundary meshes. A 64 m spatial index limits collider construction. The app samples the same triangulated terrain as the renderer for a standing eye height of 1.7 m, with vertical offsets for crouching and jumping. Roads have small visual offsets. Stair traversal, raised flyovers and interiors are absent. The [local street simulation](living_city.md) shares player contact checks and terrain samples with navigation. The HSR core includes an inferred elevated rail deck. The station platforms are inaccessible. Moving beyond the survey edge is blocked, though looking past it can reveal the edge of the model.

## Solar time

Open **Environment** with **T**. **Live time** maps the browser’s local date and hour onto the simulated Bengaluru day (IST). Editing the date, time or slider pauses the clock. **1×** runs from there at normal speed. **60×**, **600×** and **3600×** advance a minute, ten minutes and an hour per real second respectively. Playback continues with the panel closed and pauses at the end of 2100. **Live time** returns to the browser’s wall time.

The [clock](../src/features/atlas/clock.ts) anchors each speed change to elapsed time. The renderer samples it once per frame for the sky, light, water, shops, train service and neighbourhood demand. The HUD samples the result at its usual lower frequency. Walking, driving, waves and individual animation keep their original time steps. Speed changes preserve traffic. Manual jumps use [gradual turnover](day_cycle.md). **Replay** explicitly restarts local activity. The season preset follows explicit date selection and can be overridden separately.

The [solar tracker](../src/features/atlas/engine/solar.ts) uses the same instant and Simon 1994 solar position as Cesium's sunlight and shadow maps. It rotates the Earth-fixed vector into the district's east, north and up axes. Environment reports geometric altitude and bearing clockwise from true north. While the Earth orientation tables load, Cesium and the tracker both use the approximate rotation. A fixed clock is evaluated again once the tables arrive.

The sky pass draws a single disc at the solar direction, clipped at the local horizon. Its 16 arcminute radius and 34 arcminute limit on atmospheric bending follow the [US Naval Observatory sunrise convention](https://aa.usno.navy.mil/faq/RST_defs). The bend above the horizon follows the [NOAA approximation](https://gml.noaa.gov/grad/solcalc/calcdetails.html). This assumes a level horizon. Local weather, viewing height above the city and distant hills can change the observed rise and set. Atlas keeps its own distance haze and disables [Cesium fog rendering](https://cesium.com/learn/cesiumjs/ref-doc/Fog.html#renderable) to prevent a second pass colouring buildings at low sun angles.

Sunlight, wet surfaces, cloud cover, rain streaks, canopy sway and distant haze share the same settings in both modes. Lake shading uses scrolling normals, an angle-dependent sky contribution and a solar highlight. These are visual approximations. Outside Eco, a height field adds local building and tree silhouettes to the reflected sky. No live weather service is consulted.

## Third-person walking and water

Press B in Walk to load the local 34,916-triangle hiker. Rebuild it with `python pipeline/walker.py /path/to/base.obj` using the pinned [MakeHuman CC0 mesh](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj) for head geometry. The generator checks the source digest. Travel distance drives a two-link knee solver. Crouching, jumping and treading water adjust the pose. The camera checks clearance every 16 cm and switches to the eye position in confined spaces.

Lake rendering and movement share a level derived from the terrain at the polygon boundary. On lakes above 1,000 m² the simulated bed descends from 0.22 m to 1.45 m over the first four metres from shore. The physical bed can sit below the opaque surface mesh. Depth is inferred and unsuitable for navigation. Gravity acts at 9.81 m/s² with displacement-dependent lift and vertical drag. The swimmer settles at about 0.9 m draft. Wind contributes eastward drift at two percent of wind speed, modulated by immersion. The lake shader follows that drift and adds a decaying disturbance from motion. These approximations omit local currents, hydraulic runoff and underwater visibility. Rain wetting and evaporation run on accelerated time.

## Flight

The camera and flight suit share one navigation position. Horizontal controls follow the heading while vertical thrust is independent of pitch. The lift controller smooths changes in vertical speed and models free fall at 9.81 m/s² with a 62 m/s limit. Altitude follows terrain. Flight holds at least 4 m above the terrain and uses a conservative height envelope over structures. The chase camera samples clearance at six points behind the pilot and rises when the line of sight crosses a roof. Sudden changes in cover can still cause abrupt camera movement.

The first third-person switch loads a local [Cesium Model](https://cesium.com/learn/cesiumjs/ref-doc/Model.html) with 23,832 triangles. The original Kestrel suit uses separate [joint transforms](https://cesium.com/learn/cesiumjs/ref-doc/ModelNode.html) for the helmet, arms, legs and jets. To regenerate the asset, run `python pipeline/pilot.py` with NumPy installed. This writes `public/atlas/pilot.glb` in metres with Z up. The model stays hidden during Walk and map transitions.

## Local observations on 18 December 2026

Used agent-browser 0.45.0 with Chromium on Apple M4 Metal at 1280 × 760, a local production Next server, automatic quality and a manual 15:20 IST clock. The following are historical samples before the street, canopy and scenery revisions. Frame intervals use browser animation callbacks. The app FPS counter separately read 60 in each mode. Heap samples use Chromium's approximate JS heap readings every 30 callbacks. Tile memory is the Cesium estimate at the end of each segment.

| Segment                      | Frames | Mean FPS | p95 interval |     JS heap | Tile memory |
| ---------------------------- | -----: | -------: | -----------: | ----------: | ----------: |
| Fly forward, turn and strafe |    376 |     60.0 |      16.7 ms | 104–151 MiB |      54 MiB |
| Walk and strafe              |    350 |     60.0 |      16.7 ms | 118–140 MiB |      57 MiB |

The first visible view was present by the 0.89 s local sample, with 12.9 MB of recorded resource transfer. This exceeds the research first-view budget. Neither local timing nor device emulation predicts network or physical mobile performance. The historical 112.1 MB tiles directory also exceeds the 25 MB design goal after the street, canopy and scenery revisions.

After the street and canopy changes, two 3.5 s production samples at 1280 × 760 and 15:20 IST on 21 June yielded 211 browser callbacks while flying forward and 212 while walking on 19th Main Road. The p95 intervals were 16.7 ms and 16.8 ms respectively. These measure callback timing and cannot establish sustained GPU throughput.

The new browser regression changes night to a June monsoon, leaves the scene running for a second and switches back to clear skies. Two procedural cloud layers render in the sky pass. Check Cloudy weather next to the moving three-wheeler as well as in flight to catch sorting regressions. The browser checks also cover speed persistence after reload, restoring defaults, hiding and showing controls, crouching and keyboard mode changes.

## Checks and gaps

- Ran the dev and production app with agent-browser. Inspected terrain, streets, roofs, mapped lake, parks and building selection. Checked flight altitude, drag, turn, movement, walk transitions, re-ascent and clock persistence. On a collision test the camera slid along a wall at 77.63789° E while the HUD showed Path blocked.
- Tested manual date and time, live reset, the June noon sun at 79°, seasonal weather, shadow and water toggles, wind from 3 to 18 m/s, rain, Eco and the sources panel. Verified water and daylight visually. No unexpected external requests or errors appeared in normal navigation.
- Tested 390 × 844 iPhone emulation with taps and touch gestures dispatched through the agent-browser session's Chromium protocol. Checked 667 × 320 landscape after correcting an overlap. Aborting GLB requests in a separate session exposed a retry screen.
- Independent review covered ingestion, tile transforms, flight clearance, collision geometry, vegetation, responsive controls and failure handling. Regression tests include buffer strides, sloping roofs and trunks.
- Outstanding research gates include physical phone and tablet measurements, throttled performance, a ten-minute leak run, independent imagery and height calibration, and public distribution review. The implementation uses one explorer route with a map picker. Dedicated sharing URLs, geolocation and an offline map fallback are absent. Keep this release local pending the review described in the research.

See [latest performance samples](implementation_progress.md) and [rendering decisions](technical_decisions.md).
