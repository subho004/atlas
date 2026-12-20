# What Atlas can learn from open worlds

Audit of Atlas 8655af4, 20 December 2026. [Capability matrix](ATLAS_COMPETITOR_FEATURE_MATRIX.md) · [Audit](README.md)

The strongest opportunity is **a trip that changes how you understand a real place**. Someone who searches for a station should be able to follow its mapped entrance, observe a simulated commute, then compare the surrounding blocks with another station. That connects three systems Atlas already has. A high-resolution mesh alone would not provide that experience.

## How to read the comparisons

These are 15 comparison entries across eight games and seven platforms or tools. CesiumJS, ion and the Unreal integration have separate roles. GTA Online is considered within the GTA V package. Evidence comes from public descriptions, release notes, technical documentation and developer accounts. No competitor build was benchmarked. Performance, implementation internals and feature parity outside the cited material remain unknown. Examples below are design hypotheses for Atlas. The [functional audit](FUNCTIONAL_AUDIT.md) and [visual audit](VISUAL_AUDIT.md) carry the Atlas test evidence.

## Eight games, eight decisions

### Grand Theft Auto V Enhanced — let the street explain movement

The [publisher's PC listing](https://store.steampowered.com/app/3240220/Grand_Theft_Auto_V_Enhanced/) describes surface-sensitive controller feedback, positional audio, ray-traced lighting modes and faster loading using supported storage. It also distinguishes a solo story from online sessions. A console or native PC performance comparison would be misleading for browser Atlas.

Atlas already has vehicle dynamics, wet surfaces and an independent [radio receiver](../radio_architecture.md). Start with an audible test of whether a nearby vehicle is approaching, passing or receding. Use a small number of nearest audible sources and respect mute. Reject an always-on voice for every distant motor actor. If a blind listener cannot distinguish the direction at the same volume, adding more sound assets has missed the problem.

### Grand Theft Auto VI — make places memorable across scales

[Take-Two's trailer disclosure](https://www.take2games.com/ir/news/adding-multimedia-rockstar-games-releases-trailer-2-grand-theft) anchors a character story in Vice City and the larger state of Leonida and identifies the PS5 capture platform. [Rockstar's presentation](https://www.rockstargames.com/VI) separates radio, soundtrack and score. This evidence supports studying regional identity and sound roles. It cannot establish playable crowd density, NPC persistence, streaming methods or frame rates.

Atlas has [regional activity profiles](../regional_simulation_profiles.md). Give a selected neighbourhood a sequence of three recognizable views, from skyline through a junction to an everyday street detail. Select details from verified local records and photography, and mark reconstructions. Test recognition with district labels hidden at the same clock time and weather. If participants rely on the label alone, additional generic props are unlikely to solve the problem.

### Red Dead Redemption 2 — make contact and attention visible

[PlayStation's hands-on account](https://blog.playstation.com/?p=204745) describes moving equipment, camera distance choices, track-following cinematic riding and trust built through care. [Rockstar's GDC session abstract](https://gdcvault.com/play/1027230/) explains the design importance of a believable animal partner. No private animation algorithms are assumed.

For Atlas, first film a start, reversal and stop at a marked crossing. Compare ankle travel against a fixed kerb, then evaluate whether the torso and pack settle after the feet. A [player-only correction](../../src/features/atlas/engine/navigation/footwork.ts) should leave the crowd budget unchanged. Test camera widening only while the collision sweep has room. Wildlife interactions should reward observing a natural departure or return from a distance.

### Forza Horizon 5 — author the conditions, then replay them

[EventLab 2.0](https://forza.net/news/forza-horizon-5-horizon-creatives) supports reusable prop groups and setting time and weather while authoring. Atlas [already shares ordered missions](../my_missions.md) and lets creators specify weather-changing objectives. The missing distinction is between the conditions a trip starts in and an action the participant must perform.

A small versioned preset could specify a simulated sunrise or rain, preview the effects and ask the participant to apply it. Keep earlier JSON readable. Restore prior settings on exit and never award a weather-change objective just for applying a preset. Defer shared geometry uploads until there is a moderation and asset-rights model.

### The Crew Motorfest — offer navigation as a choice

[Ubisoft's Street Riders description](https://news.ubisoft.com/en-gb/article/36qPmUX8trBCwUDoaMHihy/the-crew-motorfest-green-lights-street-racing-and-bmw-playlists) pairs themed music and street art with an event mode displaying a destination without a prescribed path. Atlas already gives a bearing and distance in its [HUD](../../src/features/atlas/components/missions-hud.tsx). Hiding a route line would add very little by itself.

Instead compare an assisted visit with a self-navigated trip. Let a participant follow a mapped lake edge or recognize a junction from a clue. Record continuous progress rather than awarding the latter for a camera jump. Preserve assisted navigation and never require an unverified shortcut through private property.

### Cyberpunk 2077 — commuting can be an activity

[Update 2.1](https://www.cyberpunk.net/en/news/49597/update-2-1-patch-notes) offers seated subway travel or fast travel, transfers radio playback across transport modes and exposes bike lean controls. Atlas has [mapped metro stations, entrances and simulated Yellow Line movements](../metro_and_transportation_plan.md). Station selection is not evidence that a rider boarded a train.

A viable first milestone is a walk to a verified entrance followed by a clearly simulated departure preview. Only attempt a passenger ride when usable alignment elevations, boarding points, interruption handling and exit placement are available. Treat audio continuity as part of the journey test. The existing auto controls do not justify exposing motorcycle lean.

### Watch Dogs Legion — give people a reason to move

[Ubisoft's design account](https://news.ubisoft.com/en-us/article/25xKrmRKsp9HMd8ML5wAtF/watch-dogs-legion--hack-fight-and-sneak-as-anyone-to-take-back-london--e3-2019) describes daily schedules, meeting friends and recruitment. It does not establish that every character is fully simulated off screen. Atlas already [changes local demand over time](../day_cycle.md) and simulates [encounters](../entity_interaction_system.md).

For a single visible outing, preserve the link between arrival, wait, service and departure. Check whether one shopper rejoins the pavement after a shutter closes and whether a companion waits. Keep only bounded context for a return visit. Do not attach imagined routines or personal identities to real people.

### Microsoft Flight Simulator 2024 — make the change of scale the experience

[Microsoft's product description](https://www.flightsimulator.com/microsoft-flight-simulator-2024/) covers terrain, hand-built points of interest among procedural content, seasonal biomes, leaving an aircraft, photometric lighting and photography challenges. Its [developer feature](https://www.flightsimulator.com/msfs2024-preorder-now-available/) discusses cloud streaming, dawn and dusk lighting and animal distribution informed by habitat records and detected agricultural fields.

Atlas can combine [dated tree cover](../city_intelligence.md), terrain and mapped park or water polygons to select observation sites. Use coarse occurrence constraints, avoid claims about animal abundance and exclude sensitive nesting sites. A useful photography challenge should require framing a visible landmark in suitable light. Merely being near the coordinate is insufficient. Evaluate transfer cost from Fly to Walk before enlarging the region.

## Geospatial and simulation comparisons

| Entry and evidence                                                                     | Demonstrated capability                                                                                                                                                                                                                                        | Atlas decision and guardrail                                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [CesiumJS](https://cesium.com/learn/cesiumjs/ref-doc/Cesium3DTileset.html)             | Screen-space error controls detail selection and tile cache controls affect residency.                                                                                                                                                                         | Keep the renderer. Compare per-tileset load failures, visible refinement and frame times on the same descent before changing [current budgets](../../src/features/atlas/engine/scene.ts).                                                                     |
| [Cesium ion](https://cesium.com/learn/ion/ion-upload-rest/)                            | Upload, convert heterogeneous sources to tiles and monitor processing.                                                                                                                                                                                         | Adapt the processing-status pattern to local releases. Track extent, licence, version, rejected features, size and seam checks per batch. No hosted service requirement.                                                                                      |
| [Google Earth](https://support.google.com/earth/answer/148094?hl=en)                   | A timeline exposes dated imagery and changing dataset coverage.                                                                                                                                                                                                | Distinguish simulation time from source year in City Intelligence. Offer before/after only for comparable observations of the same variable, geography and resolution.                                                                                        |
| [Google Maps Platform](https://developers.google.com/maps/documentation/tile/3d-tiles) | High-resolution imagery textured onto meshes and [explicit search bias or restriction](https://developers.google.com/maps/documentation/places/web-service/place-autocomplete).                                                                                | Test a licensed local landmark reconstruction and scope labels separately. [Tile policies](https://developers.google.com/maps/documentation/tile/policies) constrain reuse and attribution. Do not ingest those meshes or derive a routing network from them. |
| [Cesium for Unreal](https://cesium.com/learn/unreal/unreal-placing-objects/)           | Globe anchors maintain registered objects when the local origin moves. The guide also discusses physics and culling.                                                                                                                                           | Validate the existing Atlas metric frame by round trips between HSR and the edge. Require measured drift before attempting origin rebasing. Keep walk collision independent from rendered tile visibility.                                                    |
| [3DCityDB](https://docs.3dcitydb.org/1.4/citydb-3dtiler/)                              | A feature database can generate multiple versions of 3D Tiles with semantic metadata.                                                                                                                                                                          | Preserve source identity from footprint through mesh and inspection. Test multipart buildings crossing tile borders before contemplating a live spatial database.                                                                                             |
| [SUMO](https://sumo.dlr.de/docs/Simulation/Public_Transport.html)                      | Stop positions, dwell, boarding eligibility and passenger flows are explicit. [Junction rules](https://sumo.dlr.de/docs/Simulation/Intersections.html) and [pedestrian lanes](https://sumo.dlr.de/docs/Simulation/Pedestrians.html) are separately documented. | Use a small synthetic junction for offline comparison of queue discharge and pedestrian wait. An external simulator cannot establish actual Bengaluru traffic without observations. Do not run two simulators in the browser.                                 |

## What to evaluate together

1. **Service Road crossing.** Compare camera, planted feet, a turning vehicle, pedestrian waiting time and audio direction in one replay. This checks whether independently convincing systems agree.
2. **MG Road to Whitefield.** Compare the visible station, search hit, map entrance and simulated activity. A commuter should be able to tell whether a ride is available before accepting an objective.
3. **A lake at dawn and after rain.** Capture the same angle twice with a clearly stated simulation time. Inspect reflections, occlusion, tree distribution and wildlife together. Separately identify when imagery or land cover was acquired.
4. **Northern approach.** Start in HSR and travel toward Nandigunda. The [coverage record](../bengaluru_coverage_matrix.md) distinguishes the approach from the summit. A loaded destination must have visible terrain, a valid ground surface and a usable return route before it is advertised as a climb.

These are proposed comparison tests. They are not claims of completed journeys. No proprietary media, executable code or competitor datasets are included.
