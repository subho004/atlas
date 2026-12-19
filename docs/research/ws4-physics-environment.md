# WS4: Physics and environmental simulation

- Local transcript: `raw/ws4-physics-environment.jsonl`
- Tool calls made: 34

## Brief given to the agent

You are workstream WS4 (physics and environmental simulation) for Project Atlas: a lightweight, realistic, browser-based 3D recreation of Bengaluru (HSR Layout first; ~12.91N, 77.64E, IST = UTC+5:30, no DST). Two modes: aerial flight and first-person walking. Shared environment state: time (default browser-local time, customisable), date, season, weather, wind, water, atmosphere; must stay consistent across modes. Today is 2026-12-17; record access dates and versions. Research only: write no files, install nothing. Use WebSearch/WebFetch extensively; VERIFIED = fetched and read. Direct URLs only. Read ./docs/research/ (01-supervisor-gate1.md, ws2-engine-rendering.md, ws7-open-source.md, ws8-ux-visual-design.md) first and build on them; do not repeat their research.

Provisional runtime: single Three.js r187 (WebGLRenderer baseline), 3d-tiles-renderer, local ENU frame, R3F only for UI. Walking collision candidate: custom capsule + three-mesh-bvh shapecast (WS7-09). Rapier is a candidate you must test, not assume.

Questions:

1. Sun/moon position: compare SunCalc, astronomy-engine, NREL SPA ports, others: accuracy, bundle size, licence, maintenance. Time-zone handling: browser-local time vs location-local (IST) when a user in another timezone views Bengaluru - recommend the semantics ("browser local default" per requirement, plus a clear label). Sunrise/sunset, twilight, moon phase, and day length at 13N through the year.
2. Seasons: how the sun path/declination, day length, sky and weather change for Bengaluru by season (verify IMD seasons and climatology with sources; note WS8's WeatherSpark data). What is astronomical (accurate) versus climatological defaults (plausible).
3. Lighting model: lightest credible approach (analytic sun + sky-derived hemisphere/IBL, shadow cascade policy, exposure by time of day). Day/night transition, stars, street lights, emissive windows: costs and techniques. Physically based vs physically plausible vs computationally accurate: draw the line for each effect.
4. Wind: cheap vertex-shader sway for trees/flags/grass, global wind vector, gust noise; no fluid sim. Cite implementations.
5. Water: lake wave animation (Gerstner/FFT/normal-map scroll), reflection and Fresnel, wind-coupled waves; mobile-appropriate technique; real examples.
6. Weather and atmosphere: rain (particles, screen-space streaks, wet-surface material), fog/haze (exp2 fog + aerial perspective), cloud movement (billboard vs raymarched), monsoon look; MVP versus Future split with costs.
7. Rapier: exactly where it is necessary versus a custom capsule + BVH controller. Rapier WASM size (check the actual npm package sizes: @dimforge/rapier3d, rapier3d-compat), init cost, memory, Next.js/Turbopack WASM loading, determinism, worker use. Rule out physics for flying/rendering. Where would dynamic objects (future: vehicles, doors, props) need it? Recommend: MVP physics stack and Future.
8. Collision data from the city: colliders per tile (merged simplified meshes, heightfield terrain, ground raycast), memory cost, on-demand BVH build in a worker, tunnelling, stairs/curbs/slopes, staying on sidewalks vs roads, grounding on terrain with a DSM-flattened terrain mesh.
9. Walk controller details: speeds (walk/run), eye height 1.7 m, head bob/accessibility, pointer-lock and touch input mapping at the physics layer, fixed timestep.
10. The state model: what the shared EnvironmentState contains (fields, units, update rates), what is derived each frame vs per minute, and how it is consistent when switching modes.

Deliverable (cap ~1,800 words, <= ~45 notes). Each note: [WS4-nn] CLAIM / EVIDENCE: direct URL (accessed date; version) / STATUS: VERIFIED|UNVERIFIED|ASSUMPTION / LICENCE: SPDX or terms / IMPACT: MVP|Future. Include an accuracy-classification table (effect | classification: accurate/plausible/faked | method | cost | MVP?). End with Recommendation (ranked, kill criterion), Rejected alternatives, Gaps, Handoffs. Do not present memory as fact. Finish by calling SubagentHandback only if that tool is available to you; otherwise return the report as your final message.

## Final report (verbatim)

# WS4 report: physics and environment simulation (accessed 2026-12-17)

No files written. I read 01-supervisor-gate1.md and grepped the ws2, ws7 and ws8 reports without repeating them. I did not spawn workers. Many of the pages I fetched were truncated or silent on the point I needed, so several claims below are UNVERIFIED.

## Recommendation (ranked)

1. **Sun and moon:** use `astronomy-engine` only if the moon or planets need to be accurate. Otherwise use SunCalc. Store the state as a UTC instant. The sun position and IST labels follow from the instant and the fixed lat/lon.
2. **MVP physics:** custom capsule plus three-mesh-bvh shapecast at a fixed 60 Hz step. Do not ship Rapier in the MVP. Rapier is Future, for dynamic props and vehicles.
3. **Lighting:** an analytic sky (the three.js Sky example or a LUT sky) drives the sun colour, a hemisphere light and a low-res sky probe. Use one PCF sun shadow around the player and baked AO. CSM is high tier only.
4. **Wind, water, weather:**
   - Wind is one global vector plus a vertex-shader sway and gust noise.
   - Water is scrolling normal maps plus Fresnel and a sky probe, with optional 3-4 Gerstner waves.
   - Rain is instanced streaks plus a wet-surface roughness uniform. Fog is exp2.
   - Clouds are billboards or a sky-shader layer. Volumetric clouds are Future.
5. **Seasons:** treat the sun as accurate and the weather as climatological defaults that the user can override.

**Kill criterion:** if the BVH capsule spike shows tunnelling or jitter on stairs, slopes or thin walls that substeps and clamping cannot fix within 3 days, or the controller costs more than 1 ms per frame on the target phone, run a Rapier KinematicCharacterController spike. Adopt it only if its init is under 300 ms and its client-chunk cost is under 1.5 MB gzipped. Neither threshold is measured yet.

## Notes

**Sun, moon and time**

[WS4-01] SunCalc 2.1.4 is a small (about 60 kB unpacked) library with typical errors of about 0.08 deg for the sun and 0.09 deg for the moon, and sunrise/sunset good to about 15 s. It returns dawn/dusk, nautical and night times, `getMoonIllumination` (phase, fraction, waxing) and custom twilight angles (`addTime`).
EVIDENCE: https://github.com/mourner/suncalc ; https://registry.npmjs.org/suncalc/latest (2026-12-17; v2.1.4)
STATUS: VERIFIED
LICENCE: BSD-2-Clause on GitHub. The npm page shows no licence field, so check the tarball.
IMPACT: MVP

[WS4-02] `astronomy-engine` 2.1.19 claims +/-1 arcminute against NOVAS. The minified build is 116 kB per the README. The npm unpacked size is 1.84 MB, but that includes the ESM, CJS and typings. It covers sun, moon and planets, rise/set, moon phases, equinoxes and solstices.
EVIDENCE: https://github.com/cosinekitty/astronomy ; https://registry.npmjs.org/astronomy-engine/latest (2026-12-17; v2.1.19)
STATUS: VERIFIED. The gzipped size and tree-shaking behaviour are UNVERIFIED.
LICENCE: MIT
IMPACT: MVP (optional)

[WS4-03] I did not evaluate NREL SPA ports (accuracy of about 0.0003 deg is from memory). The sun-only gain over SunCalc is invisible at our scale, because the sun disc is about 0.53 deg wide.
STATUS: UNVERIFIED (ASSUMPTION)
IMPACT: Future (rejected)

[WS4-04] Time semantics. Intl timezone formatting is Baseline for `formatToParts`. The IANA zone `Asia/Kolkata` is assumed to work like the documented examples but was not confirmed.
EVIDENCE: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/DateTimeFormat (2026-12-17)
STATUS: VERIFIED for general support; UNVERIFIED for Kolkata specifically
IMPACT: MVP

[WS4-05] Recommended semantics (design decision, no source):

- The canonical state is one UTC instant. The sun is computed from that instant, so it is time-zone independent.
- By default the clock shows the browser-local time. A permanent secondary label shows "Bengaluru 19:30 IST, night".
- A visitor in London at 14:00 GMT sees night in Bengaluru. Two buttons cover that case: "Bengaluru now" (same instant) and "Same time of day here" (maps local wall-clock to IST wall-clock).
- Surface this ambiguity to the user as a decision. "Browser-local default" can mean either the real instant or the wall-clock reading.
  STATUS: ASSUMPTION
  IMPACT: MVP

[WS4-06] Bengaluru day length is 12h50m on 1 Jun and 12h53m on 21 Jun 2026 (sunrise 05:54, sunset 18:48, bearings 66 and 294 deg). It is 11h25m on 1 Dec and 11h22m on 21 Dec (sunrise 06:36, sunset 17:58). This confirms the WS8-10 range of 11.4 to 12.9 h.
EVIDENCE: https://www.timeanddate.com/sun/india/bengaluru?month=6&year=2026 ; https://www.timeanddate.com/sun/india/bengaluru?month=12&year=2026 (2026-12-17)
STATUS: VERIFIED
LICENCE: facts. Use as a test oracle only. Do not scrape.
IMPACT: MVP

[WS4-07] Solar geometry at 12.91N (derived from noon altitude = 90 - |lat - declination|, not a cited source):

- Dec solstice: about 53.7 deg. Equinox: about 77.1 deg. Jun solstice: about 79.5 deg, with the sun north of zenith.
- The sun passes through the zenith when its declination equals the latitude, which is around late April and mid-August (approximate).
- From May to August, shadows at noon fall south. This must come out of the ephemeris, not be hard-coded.
- Twilight at this latitude is short (about 20 to 25 min for civil twilight, from memory).
  STATUS: ASSUMPTION (derived). Check against SunCalc output in a unit test.
  IMPACT: MVP

**Seasons**

[WS4-08] Season definitions disagree between sources. Wikipedia gives Dry Dec-Feb, Summer Mar-May, Monsoon Jun-Sep and Post-monsoon Oct-Nov. IMD's page shows only "winter Dec 2026 - Feb 2027". General sources say the IMD scheme is winter Dec-Feb, pre-monsoon Mar-May, SW monsoon Jun-Sep and post-monsoon Oct-Dec. I could not fetch an IMD page that defines the other seasons.
EVIDENCE: https://en.wikipedia.org/wiki/Bangalore ; https://mausam.imd.gov.in/ ; https://knowindia.india.gov.in/profile/climate.php (2026-12-17)
STATUS: VERIFIED that the sources disagree; IMD definitions UNVERIFIED
LICENCE: Wikipedia is CC BY-SA 4.0. Attribute it if the numbers are quoted.
IMPACT: MVP

[WS4-09] Monthly normals for Bengaluru (1991-2020, IMD via Wikipedia; Köppen Aw):

- Rain: Jan 1.6, Apr 61.7, May 128.7, Aug 162.7, Sep 208.3 (peak), Oct 186.4, Dec 15.4 mm. About 1,078 mm per year.
- Rainy days: peak of 10.2 in Aug.
- Daily max: 34.1 C in Apr (warmest), 26.9 C in Dec.
- Sunshine: 271 h in Mar, 112 h in Jul. This is NOAA 1971-1990.

October is wetter than the SW monsoon months June and July. That is the NE-monsoon influence on the southern peninsula, which is my inference, not stated by the sources.
EVIDENCE: https://en.wikipedia.org/wiki/Bangalore (2026-12-17)
STATUS: VERIFIED (secondary source)
IMPACT: MVP

[WS4-10] The WS8-10 cloud shares (WeatherSpark) are modelled data. They agree in shape with the sunshine-hours dip in Jun-Sep. I treat the two as consistent but not independent.
STATUS: VERIFIED consistency only
IMPACT: MVP

**Lighting**

[WS4-11] The three.js Sky example is a Preetham analytic sky (uniforms: rayleigh, mieCoefficient, sunPosition, and a cloud layer). `turbidity` is deprecated as of r188. The replacement is to scale `mieCoefficient` by turbidity/2. We pin r187, so the code must not depend on `turbidity`. The file has no licence header.
EVIDENCE: https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/objects/Sky.js (2026-12-17; dev branch, later than r187)
STATUS: VERIFIED
LICENCE: the three.js repository is MIT (not re-read). The Sky file itself has no header.
IMPACT: MVP

[WS4-12] Shadow policy, building on WS2:

- One 2048 PCF sun shadow that follows the player in walk mode.
- Baked AO and baked sun shading on buildings.
- CSM on high tier only.
- No shadows in aerial mode beyond the near ground.
- The shadow camera must be snapped to texel steps, with a cap on the sun elevation so low-sun shadows do not stretch.
  STATUS: ASSUMPTION (WS2 notes the +50% CSM figure is anecdotal)
  IMPACT: MVP

[WS4-13] Exposure and day/night. Drive these from sun altitude through a small keyframed curve:

- Sun colour and intensity.
- Hemisphere light.
- Exposure (EV).
- Sky probe, re-rendered at most every few game-minutes.

Between altitudes of -6 and 0 deg, blend towards a night preset. The curve values are tuned by eye against WS8 reference photos.
STATUS: ASSUMPTION
IMPACT: MVP

[WS4-14] Stars are a points cloud from a catalogue (about 5k stars of magnitude 6.5 or brighter), with opacity set by sun altitude and a rotation given by the local sidereal angle. The HYG database moved to Codeberg and its licence file was not read, so licence is UNVERIFIED. Use astronomy-engine data or a hand-authored list if the licence is incompatible. The moon is a textured sprite whose phase comes from `getMoonIllumination`.
EVIDENCE: https://github.com/astronexus/HYG-Database (2026-12-17; archived, moved to https://codeberg.org/astronexus/hyg)
STATUS: UNVERIFIED (licence)
IMPACT: MVP (stars), Future (a physically correct moon)

[WS4-15] Street lights and windows. Do not use real lights. Use emissive materials plus an instanced additive glow sprite (or light-cone decal), with a switch-on fade keyed to sun altitude below about -2 deg and a per-building random threshold. A `PointLight` budget of about 0 to 4 is reserved for the player in walk mode. Window emission is a per-building random flag in an atlas. No source was fetched.
STATUS: ASSUMPTION
IMPACT: MVP

**Wind**

[WS4-16] The Crysis model (GPU Gems 3, ch. 16) is the reference design:

- Whole-plant main bending along the wind direction, scaled by normalised height.
- Detail bending of edges and leaves, using vertex colours (R edge stiffness, G phase, B leaf stiffness).
- Triangle waves instead of sines, phase-offset per vertex.
- Per-vertex cost is constant, and the CPU only sums wind sources per instance.

EVIDENCE: https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-16-vegetation-procedural-animation-and-shading-crysis (2026-12-17)
STATUS: VERIFIED
LICENCE: concepts only. NVIDIA GPU Gems terms were not checked.
IMPACT: MVP

[WS4-17] Practitioner threads describe a multi-layer wind: a slow global sine along the wind direction, plus gust noise sampled at the instance's world position and scaled by height. Pitfalls with InstancedMesh: apply the wind offset after the instance matrix, and disable frustum culling or enlarge bounds. I did not open the example code.
EVIDENCE: https://discourse.threejs.org/t/simple-instanced-grass-example/26694 ; https://al-ro.github.io/projects/grass (2026-12-17; search snippets only)
STATUS: UNVERIFIED
LICENCE: unchecked
IMPACT: MVP

[WS4-18] The wind uniform set is `uWindDir` (vec2), `uWindSpeed`, `uGust` and `uTime`. This is a single global vector per tile, and weather presets set it. Water, flags, trees, grass and rain slant all read the same vector.
STATUS: ASSUMPTION
IMPACT: MVP

**Water**

[WS4-19] The GPU Gems ch. 1 Gerstner water model:

- 4 waves are enough.
- The steepness constraint is sum(Q*w*A) <= 1.
- Fine detail comes from a scrolling normal map of about 15 waves at 256x256, with negligible fill cost.
- Waves shorter than 2x the mesh edge length must be faded out.

EVIDENCE: https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP (normal-map scroll plus Fresnel plus sky probe), Future (vertex Gerstner)

[WS4-20] Wind coupling. Lake wave amplitude scales with wind speed and normal-map scroll follows the wind direction. FFT water is rejected on mobile for a small lake. WS2 already notes that planar reflection costs about one extra pass, so use a sky-probe reflection by default. I did not verify a mobile example.
EVIDENCE: https://threejs.org/docs/pages/Reflector.html (via WS2; 2026-12-17)
STATUS: ASSUMPTION
IMPACT: MVP

**Weather and atmosphere**

[WS4-21] Rain is instanced quad streaks with a capsule SDF in the fragment shader, plus a wet-surface roughness uniform that rises early and a ripple normal that arrives as rain gets heavy. This comes from a third-party agent skill document, not from primary documentation. I did not run or verify any of its shader code. The official three.js rain demo is WebGPU compute, so it is out of scope for the WebGL baseline.
EVIDENCE: https://raw.githubusercontent.com/linegel/threejs-complete-set-of-skill/main/threejs-rain-snow-and-wet-surfaces/SKILL.md ; https://tympanus.net/codrops/2021/03/17/tropical-particles-rain-animation-with-three-js (2026-12-17; search snippets only)
STATUS: UNVERIFIED
LICENCE: unchecked
IMPACT: MVP

[WS4-22] Fog and haze: exp2 fog tinted by the sky horizon colour, with a distance-based sky blend as a cheap aerial perspective. Monsoon uses a higher fog density, a lower sun intensity and a grey sky. Clouds are a handful of billboards or a sky-shader layer. A raymarched volume is Future and WS2 flags takram clouds as heavy.
STATUS: ASSUMPTION
IMPACT: MVP (fog and billboards), Future (volumetric clouds)

**Rapier and physics**

[WS4-23] Package sizes at 0.21.0 (Apache-2.0):

- `@dimforge/rapier3d`: 5.0 MB unpacked, 180 files. The WASM file is 3.08 MB uncompressed.
- `@dimforge/rapier3d-compat`: 15 MB unpacked, 54 files. It embeds the WASM as base64.

I did not measure gzip or Brotli sizes, init time or memory.
EVIDENCE: https://registry.npmjs.org/@dimforge/rapier3d/latest ; https://registry.npmjs.org/@dimforge/rapier3d-compat/latest ; https://app.unpkg.com/@dimforge/rapier3d@0.21.0/files/rapier_wasm3d_bg.wasm (2026-12-17; v0.21.0)
STATUS: VERIFIED (sizes); UNVERIFIED (init and memory)
LICENCE: Apache-2.0
IMPACT: Future

[WS4-24] Rapier loading and bundlers. The docs say the standard package must be imported asynchronously, and recommend the compat package if the bundler handles WASM poorly. The compat package needs `await RAPIER.init()`. I found a Next.js thread on webpack `asyncWebAssembly` and one anecdote of a different WASM and worker setup breaking under Turbopack. The Turbopack documentation page (lastUpdated 2026-11-25) does not mention WASM at all. Turbopack is the default in Next 16. Test compat first.
EVIDENCE: https://rapier.rs/docs/user_guides/javascript/getting_started_js ; https://nextjs.org/docs/app/api-reference/turbopack (2026-12-17)
STATUS: VERIFIED (docs); UNVERIFIED (Turbopack and WASM behaviour)
IMPACT: Future

[WS4-25] The Rapier JS build is documented as "fully cross-platform deterministic" given the same version, the same setup order and no `Math.sin` or `Math.cos` in the initial values. It does not cover worker use. Determinism only matters for multiplayer or replays, which are not in scope.
EVIDENCE: https://rapier.rs/docs/user_guides/javascript/determinism (2026-12-17)
STATUS: VERIFIED
IMPACT: Future

[WS4-26] The Rapier KinematicCharacterController offers autostep, a slope climb limit, a slide threshold, snap-to-ground and dynamic-body pushing. It supports translation only, and gravity must be added by hand. It works against Rapier colliders, so city tiles would need trimesh colliders in WASM memory. That duplicates the geometry already held in the BVH.
EVIDENCE: https://rapier.rs/docs/user_guides/javascript/character_controller (2026-12-17)
STATUS: VERIFIED (features); the duplicated-memory cost is an inference
IMPACT: Future

[WS4-27] The three-mesh-bvh character example is the reference for the capsule controller. Its capsule has radius 0.5 and a segment of length 1. The `shapecast` call finds the closest point between triangle and segment, then pushes the capsule out. Its defaults are gravity -30, player speed 10, jump 10 and 5 substeps per frame (delta clamped to 0.1 s). It is not a true fixed timestep. Grounding is "correction mostly vertical and upward". It resets the player if y falls below -25. three-mesh-bvh is 0.10.1, MIT, peer `three >= 0.159`.
EVIDENCE: https://raw.githubusercontent.com/gkjohnson/three-mesh-bvh/master/example/characterMovement.js ; https://registry.npmjs.org/three-mesh-bvh/latest (2026-12-17; v0.10.1)
STATUS: VERIFIED
LICENCE: MIT
IMPACT: MVP

[WS4-28] Rule out physics for flying and rendering. Flight is kinematic: a camera rig with velocity damping and a terrain/building clearance probe via BVH raycast. Wind, water and weather are shader and CPU functions of the shared state. None of these needs a rigid-body solver.
STATUS: ASSUMPTION (design)
IMPACT: MVP

[WS4-29] Where Rapier becomes necessary: many simultaneous dynamic rigid bodies with stacking, joints and restitution (vehicles with wheels, doors with hinges, props that tumble). A kinematic capsule is enough for the player. Parked cars and walls can be static BVH.
STATUS: ASSUMPTION
IMPACT: Future

**City collision data**

[WS4-30] Per-tile collision uses a separate simplified mesh. Merge the buildings of a tile into one position-only index buffer, with no UVs or normals. Terrain is the tile's DSM-flattened mesh. Build the BVH in a worker. three-mesh-bvh has worker utilities (not fetched here, so UNVERIFIED). Transfer buffers and store the BVH as a serialised buffer. A merged mesh of about 100k triangles at about 12 B/vertex plus about 12 B/triangle for the index and BVH nodes is on the order of several MB per tile (a rough estimate, not measured). Cap the live colliders at about 9 tiles around the player and dispose the rest.
STATUS: ASSUMPTION (memory figures are my estimate)
IMPACT: MVP

[WS4-31] Walkability. Mark sidewalks and roads in the ground mesh from OSM road classes (WS1). For free-walk MVP, allow roads. Add soft speed or camera cues, not hard blocks, because kerb heights are unknown at HSR. Stairs and kerbs: step-up of 0.3 m in the shapecast resolution. If the BVH capsule cannot step, add a "step probe" raycast from knee height. Treat tunnelling by substeps so per-step displacement is under capsule radius / 2. At run speed (about 5 m/s) and 60 Hz this is about 0.08 m, well under that.
STATUS: ASSUMPTION
IMPACT: MVP

[WS4-32] Grounding on terrain. Use a downward raycast against the terrain BVH only (WS7 hint: use the ground tiles' BVHs). Buildings are flattened into the DSM, so the terrain height under footprints is bare-earth or plinth height. Do not trust DSM heights near trees.
STATUS: ASSUMPTION
IMPACT: MVP

**Walk controller and state**

[WS4-33] Controller values (design defaults, not cited):

- Eye height 1.7 m. Walk about 1.4 m/s and run about 3.5 to 5 m/s.
- Capsule radius about 0.3 to 0.35 m (the three-mesh-bvh example uses 0.5).
- Fixed 60 Hz step with an accumulator and render interpolation. A delta clamp of 0.1 s as in the example.
- Head bob is off by default, with a reduced-motion toggle that follows `prefers-reduced-motion`.
- Pointer lock on desktop. On touch, a left virtual stick drives move and a right drag drives look. Input is mapped to a move vector in the fixed step, not applied per event.
  STATUS: ASSUMPTION
  IMPACT: MVP

[WS4-34] `EnvironmentState` fields and rates.

- Stored (changes on user input or on the clock): `instantUTC` (ms), `timeScale`, `season override`, `weatherPreset` or `weatherWeights`, `windDir` (rad), `windSpeed` (m/s), `rainIntensity` (0 to 1), `cloudCover` (0 to 1), `fogDensity`, `waterRoughness`.
- Derived each frame: `sunDir`, `moonDir`, `sunAltitude`, light colour and intensity, exposure, the wind gust phase, wetness easing.
- Derived per minute of sim time (or on date change): sunrise and sunset and twilight times, moon phase, day length, the sky probe, and the season preset blend.

Both modes read one immutable per-frame snapshot, so switching modes loses nothing. The state has no mode-specific fields. Physics and camera state are per mode.
STATUS: ASSUMPTION (design)
IMPACT: MVP

## Accuracy classification

| Effect                                      | Class                               | Method                               | Cost           | MVP? |
| ------------------------------------------- | ----------------------------------- | ------------------------------------ | -------------- | ---- |
| Sun/moon position, phase, rise/set          | accurate                            | SunCalc or astronomy-engine          | negligible CPU | yes  |
| Day length, noon altitude, shadow direction | accurate                            | ephemeris                            | negligible     | yes  |
| Sky colour                                  | plausible                           | Preetham/LUT analytic sky            | low GPU        | yes  |
| Sun shadow                                  | plausible                           | one PCF map, baked AO                | medium         | yes  |
| Stars and moon sprite                       | plausible (positions accurate)      | points cloud                         | low            | yes  |
| Street and window lights                    | faked                               | emissive plus glow sprites           | low            | yes  |
| Wind sway                                   | faked                               | vertex shader, global vector         | low            | yes  |
| Lake waves and reflection                   | plausible                           | normal scroll, Fresnel, sky probe    | low            | yes  |
| Rain and wet surfaces                       | faked                               | instanced streaks, roughness uniform | low to medium  | yes  |
| Fog and haze                                | plausible                           | exp2 plus sky tint                   | low            | yes  |
| Clouds                                      | faked                               | billboards or sky layer              | low            | yes  |
| Volumetric clouds, FFT water, SSR           | plausible to accurate               | raymarch, FFT                        | high           | no   |
| Seasonal weather                            | plausible (climatological defaults) | IMD/WeatherSpark-based presets       | none           | yes  |

## Rejected alternatives

- **NREL SPA:** gain not visible, and no port was evaluated.
- **Rapier for the MVP walker:** 3.08 MB WASM, an init step, duplicated geometry, and an unverified Turbopack path.
- **FFT water, SSR and volumetric clouds:** mobile cost, WebGPU-oriented.
- **Real point lights for street lights:** deferred shading cost, not worth it.

## Gaps

- No measured gzip size, init time or memory for Rapier.
- Rapier under Next 16 Turbopack is untested.
- No IMD-defined season dates and no IMD station normals read directly. Wikipedia figures are secondary.
- Twilight durations and zenith dates were not checked against an ephemeris.
- Licences are unchecked for the Sky file header, the HYG star catalogue, the wind and rain snippets, and SunCalc on npm.
- No mobile benchmark of the BVH capsule controller.
- I did not run SunCalc against the timeanddate values.

## Handoffs

- **WS2 (rendering):** the Sky `turbidity` deprecation at r188, the shadow policy, and the sky probe cadence.
- **WS1 (data):** road-class flags per tile for walkability, and the terrain mesh for grounding.
- **WS8 (UX):** the time label wording and the two time buttons, and the user decision on browser-local semantics.
- **Legal pass:** the SunCalc npm licence field, the HYG licence and the Sky file header.

Sources:

- https://github.com/mourner/suncalc
- https://registry.npmjs.org/suncalc/latest
- https://github.com/cosinekitty/astronomy
- https://registry.npmjs.org/astronomy-engine/latest
- https://www.timeanddate.com/sun/india/bengaluru?month=6&year=2026
- https://www.timeanddate.com/sun/india/bengaluru?month=12&year=2026
- https://en.wikipedia.org/wiki/Bangalore
- https://mausam.imd.gov.in/
- https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/objects/Sky.js
- https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-16-vegetation-procedural-animation-and-shading-crysis
- https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models
- https://registry.npmjs.org/@dimforge/rapier3d/latest
- https://registry.npmjs.org/@dimforge/rapier3d-compat/latest
- https://app.unpkg.com/@dimforge/rapier3d@0.21.0/files/rapier_wasm3d_bg.wasm
- https://rapier.rs/docs/user_guides/javascript/getting_started_js
- https://rapier.rs/docs/user_guides/javascript/determinism
- https://rapier.rs/docs/user_guides/javascript/character_controller
- https://nextjs.org/docs/app/api-reference/turbopack
- https://raw.githubusercontent.com/gkjohnson/three-mesh-bvh/master/example/characterMovement.js
- https://registry.npmjs.org/three-mesh-bvh/latest
- https://github.com/astronexus/HYG-Database

## Web lookups made (audit trail)

- WebFetch: https://registry.npmjs.org/@dimforge/rapier3d-compat/latest
- WebFetch: https://registry.npmjs.org/@dimforge/rapier3d/latest
- WebFetch: https://registry.npmjs.org/suncalc/latest
- WebFetch: https://registry.npmjs.org/astronomy-engine/latest
- WebFetch: https://github.com/mourner/suncalc
- WebFetch: https://github.com/cosinekitty/astronomy
- WebFetch: https://www.timeanddate.com/sun/india/bengaluru?month=6&year=2026
- WebFetch: https://rapier.rs/docs/user_guides/javascript/getting_started_js
- WebFetch: https://rapier.rs/docs/user_guides/javascript/determinism
- WebSearch: IMD seasons India winter pre-monsoon southwest monsoon post-monsoon definition months Bengaluru
- WebSearch: rapier3d-compat wasm Next.js Turbopack webpack asyncWebAssembly rapier wasm size gzip
- WebFetch: https://app.unpkg.com/@dimforge/rapier3d@0.21.0/files/rapier_wasm3d_bg.wasm
- WebFetch: https://app.unpkg.com/@dimforge/rapier3d-compat@0.21.0
- WebFetch: https://nextjs.org/docs/app/api-reference/turbopack
- WebFetch: https://threejs.org/examples/webgl_shaders_ocean.html
- WebSearch: three.js grass wind sway vertex shader instanced trees wind gust noise implementation
- WebFetch: https://rapier.rs/docs/user_guides/javascript/character_controller
- WebFetch: https://raw.githubusercontent.com/gkjohnson/three-mesh-bvh/master/example/characterMovement.js
- WebFetch: https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-16-vegetation-procedural-animation-and-shading-crysis
- WebFetch: https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models
- WebFetch: https://github.com/cosinekitty/astronomy/tree/master/source/js
- WebFetch: https://en.wikipedia.org/wiki/Bangalore
- WebFetch: https://www.timeanddate.com/sun/india/bengaluru?month=12&year=2026
- WebFetch: https://mausam.imd.gov.in/
- WebFetch: https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/objects/Sky.js
- WebSearch: Intl.DateTimeFormat timeZone "Asia/Kolkata" MDN formatToParts browser support
- WebFetch: https://registry.npmjs.org/three-mesh-bvh/latest
- WebFetch: https://github.com/astronexus/HYG-Database
- WebSearch: three.js rain effect instanced streak particles wet road shader roughness puddles screen-space raindrops implementation
- WebFetch: https://www.w3.org/TR/pointerevents/
