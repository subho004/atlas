# Atlas — street-level realism and physical simulation

Implement a substantial realism and physics upgrade in the existing Atlas repository. Make Bengaluru and its outskirts feel believable when someone stops to examine a drain from a metre away, walks along a lake, crosses a busy street in the rain, then takes off and looks back at the district. Deliver a working application, reproducible measurements and visual evidence.

Use HSR Layout as a repeatable starting point. Repeat the street and aerial checks in the [other regions](README.md), matching each location to its own references.

## Start with one continuous journey

Use this journey as the first end-to-end demonstration and return to it after every major change.

1. Start on 19th Main Road at 15:20 IST on 21 June. Walk from a doorway to the kerb. Inspect the paving joints, threshold, tyre contact, gutter, ramp and crossing. Step down, sprint, brake, crouch and jump. Check the position of the feet and camera relative to the actual surfaces.
2. Turn on monsoon rain. Follow water from an awning to a downpipe, across the sloped verge and toward a drain. Move under shelter. Watch passing tyres displace water and a driver slow for a pedestrian. Stop the rain and return to the junction while it dries.
3. Switch to Fly. Climb above the roofline, bank around a building, orbit the original Kestrel pilot, cut thrust and recover. Fly to Agara Lake Trail. Land at a clear point. Walk beside the railing, brush against a post and follow the path past an opening. Watch wind move reeds, tree crowns and ripples in the same direction.
4. Press B in Walk. Orbit a realistically proportioned human with original or supplied artwork. Inspect the face, hands, cloth and footwear from every side. Check that the boots stay planted when stopping on a slope and that the camera retracts before a wall. Inspect an entrance from 50 cm and two metres away under raking light. Look for real reveals, recessed panels, fasteners, threshold wear and contact shadows.
5. Choose Agara Lake · swim. Test a still float, crosswind drift, entry from land, wading and exit. Record the waterline against the pelvis and compare it to a 0.9 m equilibrium draft. Test gravity, buoyancy and damping at several frame rates. Check that waves, avatar wake and current follow consistent wind and elapsed time. Label estimated bed elevations and verify another shore.
6. Advance to dusk. Return to the same junction. Check lamp pools, wet highlights, shop interiors, headlights, brake lights and pedestrian visibility. Confirm that changing the astronomical clock did not fast-forward the physics.

Use real mapped locations. Choose and record exact start positions, headings and safe routes after inspection. Where a particular feature is absent, find a legitimate example nearby and record the change. Apply the underlying rules across the district and verify additional locations the implementer did not use for tuning.

## Establish the baseline and divide ownership

Read `AGENTS.md`, `.github/copilot-instructions.md`, `.github/AGENT_GUIDE.md`, `.github/REPO_MAP.md`, applicable scoped rules and the relevant installed Next.js guides. Read `docs/initial_plan.txt`, `docs/technical_research_and_architecture.md`, `docs/data.md`, `docs/mesh.md` and `docs/runtime.md`. Resolve differences against the current checkout and the user's latest instructions.

Use a planner to define dependencies and acceptance checks. The supervisor owns integration and verifies each result. Assign independent specialists only after agreeing on interfaces. Use one writer for shared files and generated releases. Give a read-only reviewer the actual changes, running build and acceptance criteria at each major milestone. Follow the repository's approval workflow. Once approved, continue through implementation and verification.

Preserve Next.js, React, strict TypeScript, CesiumJS, Rapier, Zustand, the static Python/Node data pipeline and the local east-north-up frame. Keep one scene mounted across Fly and Walk. Preserve first- and third-person flight, existing shortcuts, touch controls, saved preferences, map search, compact HUD, source credits and the live Bengaluru clock. Profile any proposed new dependency or service first.

Before editing, use the installed **agent-browser** to drive the current production app. Record location, orientation, field of view, viewport, quality, random seed, weather, time and build for matched comparisons. Include 17th Cross Road, 19th Main Road, a residential lane, Swabhiman Park, Agara Lake Trail and ITI Layout Lake. Capture eye level, low flight and district views.

Inspect real HSR photographs at a comparable angle and scale. Start with the reference links in `docs/mesh.md`. Record the links and specific observations that drive changes. Keep mapped, inferred and simulated information distinct. Use original or appropriately licensed assets. Preserve attribution, source footprints, roads and shorelines. Never invent measured heights, real business names, signs, traffic counts or survey precision.

## Milestone 1 — make geometry and physics agree

Inspect `src/features/atlas/engine/navigation/`, `engine/scene.ts` within that feature, `pipeline/mesh_city.py`, `pipeline/amenities.py` and `pipeline/fixtures.py`. Trace how a visible kerb becomes a collider. The current horizontal sweep and separate eye-height offsets are the first limitations to address.

- Define a shared record for stable ID, world transform, surface class, elevation, render geometry, collision proxy, source confidence and lifetime. Use metres, seconds and explicit axis conversions. Generate physical surfaces and visible surfaces from the same dimensions.
- Use a bounded fixed step near 60 Hz, interpolated rendering, swept tests for fast objects and a cap on catch-up after stalls. Separate elapsed simulation time from the date and sun clock. Clear held input on focus loss. Keep per-frame work outside React.
- Stream nearby colliders independently of visible mesh detail. Load ahead of fast travel, overlap adjacent regions during handoff and release stale resources. Maintain collision coverage during tile changes. Prevent invisible barriers caused by missing visual assets.
- Build a deterministic test course with a 15 cm kerb, stairs, ramp, steep slope, thin fence, low beam, balcony, narrow passage, roof edge, water boundary and tile seam. Keep test geometry outside the real district.

**Pass when** the same recorded inputs at 30, 60 and 120 render FPS produce matching contact outcomes. Aim for final positions within 5 cm on the short walking course. Verify that a simulated stall and tab suspension cause no teleport, extra jump or stuck key.

## Milestone 2 — give the player weight and momentum

- Implement a height-aware walking capsule with grounded detection, step-up and step-down, slope limits, wall sliding, ceiling checks, jump takeoff, airborne steering, landing and fall recovery. Crouching must change the collision shape. Require clearance before standing. Test under a low beam and on a staircase.
- Tune acceleration, braking and traction by material and wetness. Keep controls predictable. Couple optional footsteps, impacts and subtle camera motion to ground contact and speed. Provide mute and reduced-motion controls.
- Model flight using thrust, gravity, drag, bounded acceleration, lateral inertia, braking and wind disturbance. Separate intentional free fall from automatic hover. Keep manual overrides and selectable levels. Use actual velocity and acceleration to drive banking, limb poses, stabilisers, jet direction and intensity.
- Sweep the pilot and chase camera independently. Handle fast approaches to roofs, walls, poles, trees and overhangs without clipping or instant vertical jumps. Allow safe overflight of low obstacles. Validate landing radius, slope, ground support and headroom before handing control to Walk. Give clear feedback when a landing is unsafe.
- For movable objects, use plausible masses, friction, restitution, sleeping and impact limits. Start with lightweight litter or a loose ball. Keep anchored railings, buildings, parked cars and poles fixed. Match response to object size and material.

**Pass when** the player steps over a kerb, stops at a railing, clears a genuinely low obstacle, cannot stand through a ceiling, cannot jump again in midair and can recover from a fast descent. Repeat ten Fly–Walk transitions without losing settings, camera control or collision state.

## Milestone 3 — make the district convincing at every distance

Use procedural rules with stable variation by building, street and neighbourhood. Review at 1–3 m, 10–30 m, 100 m and aerial scale. Keep silhouettes and material identity consistent through each transition.

| Setting                | Details to implement                                                                                                                                         | Physical or placement check                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Residential lanes      | Setbacks, compound walls, slatted gates, recessed doors, thresholds, meter boxes, grills, balcony rails, drying racks, tanks, pipes, cable anchors and shade | A driveway meets the road. A gate has a usable opening. Pipes terminate at a plausible outlet.                                             |
| Shops and institutions | Deeper storefronts, shutters, awnings, steps, ramps, glazing, varied interior depth and locally appropriate Kannada and English lettering where supported    | Avoid cloned storefronts, false business identities and doors opening into obstructions.                                                   |
| Roads and junctions    | Kerb cuts, asphalt repairs, manholes, gutter channels, drain slots, tyre wear, faded paint, utility cabinets, parked scooters and cars                       | Keep crossings, driveways and ramps clear. Align wheels to local slopes. Keep cables supported.                                            |
| Parks and lake paths   | Handrails with caps and joints, clear entrances, retaining edges, seating, bins, lamps, roots, leaf litter, rock clusters and reed beds                      | Respect path width and terrain. Keep access points open. Use railings where the path or drop warrants them and leave natural banks open.   |
| Trees and ground       | Species-like variation in branching, irregular crowns, bark, understory, dry patches, root flare and leaf backlighting                                       | Keep roots grounded, trunks anchored and distant tree outlines irregular. Check all angles for square cards, popping and detached shadows. |
| Roofs and aerial views | Parapets, service enclosures, solar arrays where plausible, drainage, tank supports, weathering and roof access                                              | Keep equipment supported and within roof boundaries. Maintain readable forms from 15, 60, 245 and 700 m.                                   |

Use real-world texture scale, coherent material roughness, restrained normal detail, contact shading and varied weathering. Put stains below runoff, dust at edges and wear where people or tyres actually travel. Check grazing angles for stretched textures, seams, flickering paint, repeated grids and floating props. Prefer shared materials and instances over baking thousands of duplicate meshes.

## Milestone 4 — connect weather, light, vegetation and water

Inspect `environment.ts`, `surfaces.ts`, `canopy.ts`, `foliage.ts`, `clouds.ts` and the weather overlay. Replace frame-count-driven motion and instantaneous wetness with shared elapsed-time state.

- Drive clouds, rain direction, branches, debris, reed movement, lake waves and flight with one wind field and spatially coherent gusts. Give each material its own response time. Keep branches attached and avoid moving rigid trunks.
- Accumulate surface moisture using rainfall, shelter, slope, absorption, drainage and evaporation. Keep exposed asphalt, sheltered concrete, soil, leaves and glass visually distinct. Use local flow and depression approximations for runoff and puddles. Add raindrop rings, tyre spray and foot splashes only where water is present.
- Preserve geographical sun direction. Balance direct light, sky fill, haze, exposure, soft shadows and contact shade. Use varied window occupancy and restrained lamp, vehicle and shop lighting at night. Keep the street readable during rain.
- At Agara and ITI Layout lakes, check water elevation, shore transitions, wave attenuation, shallow-water colour, angle-dependent reflections, glints and rain impacts. Use local reflection approximations within budget. Keep water and land boundaries aligned when viewed from both sides.
- Add spatial sound where feasible, including footsteps by surface, shelter-dependent rain, wind, traffic, water and thrust. Start audio only after user interaction. Respect mute and avoid repeating every sound in sync.

**Pass when** stopping rain leaves wet ground that drains and dries, shelter visibly changes exposure, wind direction agrees across systems, and changing render FPS leaves gust timing stable. Compare June and December midday shadows, low sun, night and monsoon conditions at the same coordinates.

## Milestone 5 — introduce a living city

Build a connected graph from mapped roads and accessible paths. Start with one verified junction and adjacent streets. Expand to valid connected routes across the district. Treat activity levels and journeys as simulation.

- Use left-hand travel with original or licensed cars, auto-rickshaws, two-wheelers and pedestrians. Give vehicles speed-dependent steering, rotating wheels, suspension response to uneven surfaces, following gaps, braking distance, brake lights, indicators and headlights.
- Handle junction priority, yielding, crosswalks, blocked lanes, parked vehicles, player obstruction and recovery from deadlocks. Test identical approaches in dry and wet conditions. Keep braking distance consistent with available grip.
- Give pedestrians plausible destinations, varied pace, stride matched to ground speed, obstacle avoidance and safe crossing decisions. Check feet on slopes and stop actors walking through walls, vehicles or water.
- Use bounded near-camera simulation, simplified distant movement and pooled assets. Preserve identity and progress across streaming boundaries. Avoid visible spawning, despawning or snapping between routes. Allow traffic and pedestrian density to be reduced independently.

**Pass when** multiple crossing cycles work with moving and stopped players, a queue recovers after an obstruction clears, and returning along the route reveals no growing pile-up, duplicate actors or obvious teleports.

## Performance, review and release

Treat the current roughly 90 MB tile directory as a baseline to remeasure. Keep the first view lightweight. Partition eager indexes, share meshes, cull distant detail and unload unused resources. Reduce reflection cost, shadow resolution, distant foliage and actor density before compromising input or collision safety. Account for intentional frame caps in adaptive quality.

Use these as proposed engineering targets. Report actual results and any misses.

- Aim for at least 55 rendered FPS on the reference desktop and 30 on a representative physical phone. Aim for p95 frame intervals around 20 ms and 33 ms respectively. Identify hardware, viewport, resolution scale and quality. Distinguish rendered frames from animation callbacks and physical devices from emulation.
- Run a ten-minute loop through walking, flight, weather and repeated returns to the same location. Record first-view transfer, time to usable controls, median FPS, p95 frame time, physics cost, peak and settled heap, tile memory, active colliders and actors. Investigate sustained growth after warm-up.
- Test desktop, tablet, portrait and landscape touch layouts, keyboard-only use, mouse lock and fallback, focus loss, reduced motion, hidden HUD, saved settings, failed tile requests and WebGL recovery. Inspect console, shader and network errors.

Run the repository checks with pnpm, including frozen installation, lint, formatting, type checking, unit tests, production dependency audit and build. Run the Python ingestion and mesh tests. Rebuild affected assets in staging, verify them, then replace the release as one consistent set. Check the existing format baseline separately from new regressions.

**After every application update**, restart the Atlas server, refresh the user's open [Atlas tab](http://localhost:3130/) and verify the new build is visible. Run `ATLAS_URL=http://localhost:3130 pnpm test:e2e` and use installed `agent-browser` for the complete interactive journey. Capture matched before/after views and motion evidence. Fix failures and rerun the affected routes. Leave the latest verified scene open.

Report what changed, what was physically simulated, what was approximated, what was measured, what remains unverified and where to see each result. Link the evidence. Update relevant documentation and the repository map when its triggers apply. Leave work uncommitted unless requested.
