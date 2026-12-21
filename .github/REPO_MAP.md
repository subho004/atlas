---
verified_commit: 714feed
verified_date: 2026-12-21
---

# Atlas repository map

Atlas is a Bengaluru 3D explorer with a detailed HSR core and streamed regional streets. The implementation and measured limitations are in [runtime notes](../docs/runtime.md). The [engineering guide](copilot-instructions.md) covers workflow.

| Looking for                                           | Go to                                                                                                                                                                                              |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Static public route `/` and page shell                | `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`                                                                                                                                    |
| Bengaluru arrival missions and reload checks          | `src/features/atlas/missions/regional.ts`, `e2e/regional-missions.sh`                                                                                                                              |
| Mission assistance and continuous route replay        | `src/features/atlas/missions/travel.ts`, `src/features/atlas/components/mission-travel.tsx`, `e2e/my-missions.sh` with `ATLAS_ROUTE_REPLAY=1`                                                      |
| Mission builder and JSON exchange                     | `src/features/atlas/components/my-missions.tsx`, `src/features/atlas/components/mission-editor.tsx`, `e2e/my-missions.sh`, `docs/my_missions.md`                                                   |
| User mission validation and browser storage           | `src/features/atlas/missions/custom.ts`, `src/features/atlas/missions/library.ts`, `src/features/atlas/missions/session.ts`                                                                        |
| Session missions, objectives and discovery profile    | `src/features/atlas/missions/`, `src/features/atlas/components/missions*.tsx`, `docs/mission_system_architecture.md`                                                                               |
| Explorer UI, map, credits and weather controls        | `src/features/atlas/components/`                                                                                                                                                                   |
| Reviewed audio, credits and score source              | `src/features/atlas/radio/catalogue.json`, `src/features/atlas/radio/catalogue.ts`, `public/radio/`, `pipeline/radio.py`                                                                           |
| Route-assisted driving, boarding and brake controls   | `src/features/atlas/engine/navigation/ride.ts`, `src/features/atlas/components/ride-controls.tsx`, `src/features/atlas/engine/living/simulation.ts`                                                |
| Gesture-driven audio and spatial mixing               | `src/features/atlas/radio/receiver.ts`, `src/features/atlas/radio/playback.ts`, `src/features/atlas/radio/media.ts`, `src/features/atlas/radio/spatial.ts`, `src/features/atlas/radio/city-bed.ts` |
| In-world radio, personal playback and presets         | `src/features/atlas/components/radio/`, `docs/radio_research.md`, `docs/radio_licensing_matrix.md`                                                                                                 |
| FM guide, personal frequency mappings, USB receiver   | `src/features/atlas/radio/fm-guide.ts`, `fm-dial.ts`, `fm-hardware.ts`, `src/features/atlas/components/radio/fm-tuner.tsx`, `public/radio/apache-2.0.txt`                                          |
| Audio evidence and production browser checks          | `docs/radio_implementation.md`, `docs/radio_architecture.md`, `docs/visuals/radio/`, `e2e/radio-probe.js`                                                                                          |
| Shared scene state, preferences and Indian time       | `src/features/atlas/store.ts`, `src/features/atlas/preferences.ts`, `src/features/atlas/climate.ts`                                                                                                |
| Local district validation and coordinates             | `src/features/atlas/data.ts`                                                                                                                                                                       |
| Cesium streaming, camera updates and adaptive quality | `src/features/atlas/engine/scene.ts`, `src/features/atlas/engine/quality.ts`                                                                                                                       |
| Sun, lake, vegetation and materials                   | `src/features/atlas/engine/environment.ts`, `src/features/atlas/engine/foliage.ts`, `src/features/atlas/engine/canopy.ts`, `src/features/atlas/engine/surfaces.ts`                                 |
| Rapier, input and terrain sampling                    | `src/features/atlas/engine/navigation/`, `src/features/atlas/engine/terrain.ts`                                                                                                                    |
| Pedestrian and traffic simulation, rail, LOD          | `src/features/atlas/engine/living/`, `pipeline/life.py`, `pipeline/metro.py`, `docs/living_city.md`                                                                                                |
| Pedestrian detours and third-person framing           | `src/features/atlas/engine/living/passing.ts`, `src/features/atlas/engine/navigation/obstacles.ts`, `src/features/atlas/engine/navigation/walk-camera.ts`                                          |
| Walk rigs, portrait atlases and camera presets        | `pipeline/people.py`, `pipeline/portraits.py`, `pipeline/garments.py`, `pipeline/face_targets.py`, `pipeline/facial_surface.py`, `src/features/atlas/walk-views.ts`                                |
| Bone hierarchies and contact                          | `src/features/atlas/engine/gait.ts`, `src/features/atlas/engine/rig.ts`, `src/features/atlas/engine/living/support.ts`, `pipeline/human_rig.py`                                                    |
| Player and pedestrian steps                           | `src/features/atlas/engine/navigation/footwork.ts`, `src/features/atlas/engine/living/biped.ts`, `src/features/atlas/engine/living/poses.ts`                                                       |
| Social cues, avoidance and crossing clearance         | `src/features/atlas/engine/living/` → `encounters.ts`, `seating.ts`, `simulation.ts`, `routing.ts`, `spacing.ts`                                                                                   |
| Bird skeletons, perches and bounded flight            | `pipeline/birds.py`, `pipeline/birds_sites.py`, `src/features/atlas/engine/living/` → `birds.ts`, `birds-flight.ts`, `birds-sites.ts`, `birds-pose.ts`                                             |
| Animal models                                         | `pipeline/canine.py`, `pipeline/feline.py`, `pipeline/bovid.py`, `pipeline/canine_mesh.py`                                                                                                         |
| Species, steering, gait and model pool                | `src/features/atlas/engine/living/` → `animals.ts`, `animal-motion.ts`, `quadruped-gait.ts`, `quadrupeds.ts`, `animal-sprite.ts`                                                                   |
| Seeded vehicles, parked cars and distant views        | `src/features/atlas/engine/living/vehicle-model.ts`, `pipeline/parked.py`, `pipeline/fleet-views.mjs`, `src/features/atlas/engine/living/vehicle-batch.ts`                                         |
| Passenger bodies, glazing and seating                 | `pipeline/fleet.py`, `pipeline/fleet_parts.py`, `pipeline/car_panels.py`, `src/features/atlas/engine/living/cabin.ts`, `src/features/atlas/engine/living/fleet-shader.ts`                          |
| Local observation notebook and metadata export        | `src/features/atlas/field-notes.ts`, `src/features/atlas/components/intelligence-notebook.tsx`                                                                                                     |
| City Intelligence viewer and validation               | `src/features/atlas/components/intelligence.tsx`, `src/features/atlas/engine/intel-overlay.ts`, `e2e/intelligence.sh`, `docs/city_intelligence.md`                                                 |
| City Intelligence grid and local building index       | `pipeline/intelligence.py`, `pipeline/indicators.py`, `pipeline/land_activity.py`, `src/features/atlas/intelligence.ts`, `src/features/atlas/engine/height-field.ts`                               |
| Simulated construction stages and worker shifts       | `pipeline/construction-sites.json`, `pipeline/worksite.py`, `pipeline/crew.py`, `src/features/atlas/engine/worksites.ts`, `docs/construction.md`                                                   |
| Vehicle mechanics and nearby lighting                 | `src/features/atlas/engine/living/` → `dynamics.ts`, `chassis.ts`, `steering.ts`, `wheel-rig.ts`, `wipers.ts`, `skyline.ts`, `street-light.ts`, `contact.ts`                                       |
| Moving shopfronts and hours                           | `pipeline/frontages.py`, `pipeline/street_hardware.py`, `src/features/atlas/engine/` → `roller.ts`, `storefront.ts`, `shop-hours.ts`                                                               |
| Living world anatomy and motion                       | `docs/living_world_anatomy.md`, `docs/character_animation_architecture.md`, `docs/entity_interaction_system.md`, `docs/vehicle_physics_architecture.md`, `docs/living_world_asset_catalogue.md`    |
| Living world camera checks and measurements           | `docs/living_world_quality_tracker.md`, `docs/visuals/world/`, `e2e/realism.sh`, `e2e/gpu-sample.js`, `e2e/world-soak.sh`                                                                          |
| Matched car and pedestrian captures                   | `docs/realism_benchmark.md`, `docs/visuals/realism/index.html`, `e2e/replay-clock.js`                                                                                                              |
| Offline data and tile preparation                     | `pipeline/`, `docs/data.md`, `docs/mesh.md`                                                                                                                                                        |
| Bengaluru business and district identity resolution   | `pipeline/discovery_source.py`, `pipeline/discovery.py`, `data/`, `docs/place_search_audit.md`, `public/atlas/places/`                                                                             |
| Cloudflare static export and in-browser place search  | `docs/cloudflare.md`, `wrangler.jsonc`, `scripts/build-cloudflare.ts`, `pipeline/static-search.mjs`, `src/features/atlas/search/static.worker.ts`                                                  |
| Public GET `/api/v1/places` and search relevance      | `src/app/api/v1/places/route.ts`, `src/features/atlas/search/`, `docs/place_search_architecture.md`                                                                                                |
| Place selection, 3D marker and projected bounds       | `src/features/atlas/components/places.tsx`, `src/features/atlas/engine/place-marker.ts`, `docs/place_search_implementation.md`, `docs/place_search_evaluation.md`                                  |
| Same-origin map release                               | `public/atlas/`                                                                                                                                                                                    |
| Browser policy and runtime dependencies               | `next.config.ts`, `package.json`                                                                                                                                                                   |
| Metro network, station discovery and entrance access  | `src/features/atlas/components/metro.ts`, `pipeline/regional_metro.py`, `docs/metro_and_transportation_plan.md`                                                                                    |
| City auto trips and pickups                           | `src/features/atlas/engine/living/city-drive.ts`, `src/features/atlas/engine/navigation/passenger-access.ts`, `src/features/atlas/components/ride-map.ts`                                          |
| Paint, curb checks and shop envelopes                 | `pipeline/painted_crossings.py`, `src/features/atlas/engine/living/stop-clearance.ts`, `src/features/atlas/engine/navigation/kerb-exit.ts`, `src/features/atlas/engine/shopfronts.ts`              |
| Passenger road graph and release checks               | `pipeline/regional_auto.py`, `src/features/atlas/engine/living/city-route.ts`, `docs/road_connectivity_audit.md`                                                                                   |
| Regional activity graphs and population switching     | `pipeline/regional_life.py`, `src/features/atlas/engine/living/regions.ts`, `docs/regional_simulation_profiles.md`                                                                                 |
| Outskirts, town coordinates and land cover            | `pipeline/regional_places.py`, `pipeline/regional_cover.py`, `docs/bengaluru_coverage_matrix.md`                                                                                                   |
| Bengaluru release evidence                            | `docs/bengaluru_implementation_progress.md`, `docs/bengaluru_quality_tracker.md`, `docs/bengaluru_coverage_matrix.md`                                                                              |
| Rooftop equipment, use hints and visual checks        | `pipeline/roof_profiles.py`, `src/features/atlas/engine/roof-layer.ts`, `src/features/atlas/engine/roof-layout.ts`, `e2e/rooftops.sh`                                                              |
| Regional street detail and collision sites            | `src/features/atlas/engine/street-detail.ts`, `src/features/atlas/engine/street-detail-sites.ts`, `docs/city_streaming_architecture.md`                                                            |
| Regional Walk continuity and verification             | `src/features/atlas/engine/navigation/walk-window.ts`, `e2e/bengaluru.sh` with `WALK_SEAM=1`                                                                                                       |
| Park terrain facets, crowns and Walk trunk export     | `pipeline/park_canopy.py`, `pipeline/regional_mesh.py`, `e2e/frontage.sh`                                                                                                                          |
| Regional terrain, streaming, Walk and route audit     | `src/features/atlas/coverage.ts`, `pipeline/regional_source.py`, `pipeline/regional_mesh.py`, `docs/city_streaming_architecture.md`, `e2e/bengaluru.sh`                                            |
| Implementation evidence and open gates                | `docs/implementation/README.md`, `docs/implementation/TASK_REGISTRY.md`                                                                                                                            |
| Unit, pipeline and browser checks                     | `vitest.config.mts`, `pipeline/prepare_test.py`, `pipeline/mesh_test.py`, `e2e/explore.sh`, `e2e/visual.sh`                                                                                        |

## Key flows

1. `src/app/page.tsx` → `src/features/atlas/components/explorer.tsx` → `src/features/atlas/engine/scene.ts` → `public/atlas/tiles/tileset.json`. The shell loads the installed Cesium browser bundle and the streaming scene uses a local ENU transform.
2. `src/features/atlas/store.ts` → `src/features/atlas/engine/navigation/index.ts` → `src/features/atlas/engine/navigation/collision.ts`. Switching to walking loads Rapier and builds nearby collision meshes.
3. `pipeline/sources.py` → `pipeline/prepare.py` with `pipeline/hsr_refresh.py` → `pipeline/mesh.py` → `pipeline/amenities.py` → `pipeline/mesh-compress.mjs` → `pipeline/occlusion.py` → `pipeline/skyline.py`. See `docs/mesh.md` for traffic and surface assets. The offline build consumes Overture and Copernicus. The 3D release is static. Place search uses a local server index.

The offline refresh combines OSM building ways and a Google Research height crop via `pipeline/osm_buildings.sh` and `pipeline/hsr_crop.py`. See [source rules](../docs/data.md). Search is built separately.

4. `pipeline/metro.py` → `pipeline/life.py` → `public/atlas/{metro,life}.json` → `src/features/atlas/engine/living/`. The simulation owns path decisions, fixed steps and pooling. The scene supplies the camera, time, weather and preferences. Models are generated by `people.py`, `canine.py`, `fleet.py`, `rickshaw.py` and `metro.py`.

5. `src/features/atlas/radio/receiver.ts` → `playback.ts` → `media.ts` → `spatial.ts`. The receiver follows the ride snapshot in `store.ts`, plays approved recordings from `public/radio/` or an explicitly selected personal source, and mixes local ambience independently.

6. `src/features/atlas/components/radio/fm-location.tsx` → `src/features/atlas/radio/fm-guide.ts` chooses local station names without sending coordinates to a directory. An explicit USB connection imports `@jtarrio/webrtlsdr` and `@jtarrio/signals` in `src/features/atlas/radio/fm-hardware.ts`. No station audio comes from the guide.

7. `pipeline/discovery_source.py` reads Overture Places in a separate city crop. `pipeline/discovery.py` joins district sources and produces `data/places.ndjson.gz`. Contributor terms live in `data/README.md`.

8. `pipeline/place-index.mjs` combines the release with `data/place-supplement.json` and materializes `.atlas/places.sqlite` for dev, build and tests. The public Next.js route calls the server-only retrieval layer. In the Cloudflare export, `search/client.ts` uses `worker-client.ts` → `static.worker.ts` → `static-engine.ts` with lazy versioned files from `static-store.ts`. Both paths use `search/plan.ts` and `rank.ts`. The browser caches successful result pages for 60 seconds.

9. `components/places.tsx` and `engine/pick.ts` use the typed search client. `store.ts` keeps selection independent of camera motion. Results inside HSR drive the existing navigation controller and highlight the target in the mini-map and 3D scene.

10. The mission packs in `src/features/atlas/missions/catalogue.ts` use `define.ts` and `types.ts`. Scene producers feed `events.ts` → `engine.ts` → `session.ts` (tab history and active objective). `discovery.ts` ranks the collections in `components/mission-browser.tsx`. See [mission coverage](../docs/mission_category_coverage.md).

## Essential scripts

Build and verification run locally through `package.json`. This repository has no GitHub Actions workflows.

| Script                              | Purpose                                                                               | Invocation                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `pipeline/discovery.py`             | Reconcile city POIs and named district geometry offline                               | `python pipeline/discovery_source.py && python pipeline/discovery.py` |
| `scripts/build-cloudflare.ts`       | Export the browser app and check Workers Free asset limits                            | `pnpm build:cloudflare`                                               |
| `pipeline/place-index.mjs`          | Stage validated search postings and spatial index                                     | `node pipeline/place-index.mjs` via `package.json`                    |
| `e2e/place-reasons.mjs`             | Compare 50 names and numeric fallback labels on foot and in an auto                   | `node e2e/place-reasons.mjs` against the API build                    |
| `e2e/place-benchmark.mjs`           | Measure recall, ranking, duplicate rate and HTTP timings                              | `node e2e/place-benchmark.mjs` against port 3130                      |
| `e2e/place-search.sh`               | Capture Fly, Walk, picking, number mismatch and phone layouts                         | `sh e2e/place-search.sh /tmp/atlas-places-run`                        |
| `e2e/place-coverage.mjs`            | Verify all original labels through HTTP on port 3130                                  | `node e2e/place-coverage.mjs`                                         |
| `scripts/stage-cesium.ts`           | Copy the installed engine, assets, workers and licence before development and builds  | `node scripts/stage-cesium.ts` via `package.json`                     |
| `e2e/missions.sh`                   | Check discovery, search and tab recovery with agent-browser                           | `sh e2e/missions.sh`                                                  |
| `e2e/explore.sh`                    | Drive an existing server with agent-browser                                           | `pnpm test:e2e`                                                       |
| `pipeline/radio.py`                 | Render the three original scores with the mesh environment and FFmpeg                 | `python pipeline/radio.py`                                            |
| `e2e/radio.sh`                      | Exercise radio, USB cancellation, geo guide, ride and spatial gain with optional soak | `ATLAS_SOAK=1 sh e2e/radio.sh /tmp/atlas-radio-run`                   |
| `e2e/visual.sh`                     | Capture repeatable views and sample WebGL calls                                       | `sh e2e/visual.sh /tmp/atlas-capture`                                 |
| `e2e/living.sh`                     | Record street population and performance at six locations and four times              | `sh e2e/living.sh /tmp/atlas-life`                                    |
| `e2e/people.sh`                     | Capture contact, expressions, traffic and JS heap on Walk replays                     | `ATLAS_RECORD=1 sh e2e/people.sh /tmp/atlas-people`                   |
| `e2e/passing.sh`                    | Replay opposing walkers at Swabhiman Park                                             | `ATLAS_RECORD=1 sh e2e/passing.sh /tmp/atlas-pass`                    |
| `e2e/construction.sh`               | Check demo sites, shifts and the two-view survey                                      | `sh e2e/construction.sh /tmp/atlas-worksite`                          |
| `e2e/vegetation.sh`                 | Check park vegetation in different weather and lighting                               | `sh e2e/vegetation.sh /tmp/atlas-trees`                               |
| `e2e/motion.sh`                     | Record two park dogs and third-person movement                                        | `sh e2e/motion.sh /tmp/atlas-motion`                                  |
| `e2e/animals.sh`                    | Record and measure the cat, goat and cow at two street views                          | `sh e2e/animals.sh /tmp/atlas-animals`                                |
| `e2e/street.sh`                     | Record shutter travel, display light and wet roads                                    | `sh e2e/street.sh /tmp/atlas-shops`                                   |
| `e2e/steering.sh`                   | Capture three junction approaches                                                     | `sh e2e/steering.sh /tmp/atlas-steering`                              |
| `e2e/realism.sh`                    | Record four Walk views, native timings and fixed replay frames                        | `sh e2e/realism.sh /tmp/atlas-walk`                                   |
| `e2e/realism-report.mjs`            | Validate a capture and export it for comparison                                       | `node e2e/realism-report.mjs /tmp/atlas-walk /tmp/atlas-export`       |
| `e2e/descent.sh`                    | Cold and repeat Walk latency across tiers                                             | `sh e2e/descent.sh /tmp/atlas-descent`                                |
| `e2e/retention.sh`                  | Twenty laps, tab resume and scene checks                                              | `sh e2e/retention.sh /tmp/atlas-retention`                            |
| `e2e/ride-hud.sh`, `e2e/arrival.sh` | Pointer hit tests, shop and passenger replay                                          | Run each with a fresh output directory                                |
| `e2e/tour.sh`                       | Inspect memory across three circuits with optional `ATLAS_COLLECT=1`                  | `sh e2e/tour.sh`                                                      |
