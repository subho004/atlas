---
verified_commit: 0c35c06
verified_date: 2026-12-19
---

# Atlas repository map

Atlas is a single-district 3D explorer. The implementation and measured limitations are in [runtime notes](../docs/runtime.md). The [engineering guide](copilot-instructions.md) covers workflow.

| Looking for                                           | Go to                                                                                                                                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Static public route `/` and page shell                | `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`                                                                                                           |
| Explorer UI, map, credits and weather controls        | `src/features/atlas/components/`                                                                                                                                          |
| Shared scene state, preferences and Indian time       | `src/features/atlas/store.ts`, `src/features/atlas/preferences.ts`, `src/features/atlas/climate.ts`                                                                       |
| Local district validation and coordinates             | `src/features/atlas/data.ts`                                                                                                                                              |
| Cesium streaming, camera updates and adaptive quality | `src/features/atlas/engine/scene.ts`, `src/features/atlas/engine/quality.ts`                                                                                              |
| Sun, lake, vegetation and materials                   | `src/features/atlas/engine/environment.ts`, `src/features/atlas/engine/foliage.ts`, `src/features/atlas/engine/canopy.ts`, `src/features/atlas/engine/surfaces.ts`        |
| Rapier, input and terrain sampling                    | `src/features/atlas/engine/navigation/`, `src/features/atlas/engine/terrain.ts`                                                                                           |
| Pedestrian and traffic simulation, rail, LOD          | `src/features/atlas/engine/living/`, `pipeline/life.py`, `pipeline/metro.py`, `docs/living_city.md`                                                                       |
| Pedestrian detours and third-person framing           | `src/features/atlas/engine/living/passing.ts`, `src/features/atlas/engine/navigation/obstacles.ts`, `src/features/atlas/engine/navigation/walk-camera.ts`                 |
| Walk rigs, portrait atlases and camera presets        | `pipeline/people.py`, `pipeline/portraits.py`, `pipeline/garments.py`, `pipeline/face_targets.py`, `src/features/atlas/walk-views.ts`                                     |
| Bone hierarchies and contact                          | `src/features/atlas/engine/gait.ts`, `src/features/atlas/engine/rig.ts`, `src/features/atlas/engine/living/support.ts`, `pipeline/human_rig.py`                           |
| Player and pedestrian steps                           | `src/features/atlas/engine/navigation/footwork.ts`, `src/features/atlas/engine/living/biped.ts`, `src/features/atlas/engine/living/poses.ts`                              |
| Animal models                                         | `pipeline/canine.py`, `pipeline/feline.py`, `pipeline/bovid.py`, `pipeline/canine_mesh.py`                                                                                |
| Species, steering, gait and model pool                | `src/features/atlas/engine/living/` → `animals.ts`, `animal-motion.ts`, `quadruped-gait.ts`, `quadrupeds.ts`, `animal-sprite.ts`                                          |
| Passenger bodies, glazing and seating                 | `pipeline/fleet.py`, `pipeline/fleet_parts.py`, `pipeline/car_panels.py`, `src/features/atlas/engine/living/cabin.ts`, `src/features/atlas/engine/living/fleet-shader.ts` |
| Vehicle mechanics and nearby lighting                 | `src/features/atlas/engine/living/` → `chassis.ts`, `steering.ts`, `wheel-rig.ts`, `wipers.ts`, `skyline.ts`, `street-light.ts`, `contact.ts`                             |
| Moving shopfronts and hours                           | `pipeline/frontages.py`, `pipeline/street_hardware.py`, `src/features/atlas/engine/` → `roller.ts`, `storefront.ts`, `shop-hours.ts`                                      |
| Matched car and pedestrian captures                   | `docs/realism_benchmark.md`, `docs/visuals/realism/index.html`, `e2e/replay-clock.js`                                                                                     |
| Offline data and tile preparation                     | `pipeline/`, `docs/data.md`, `docs/mesh.md`                                                                                                                               |
| Same-origin map release                               | `public/atlas/`                                                                                                                                                           |
| Browser policy and runtime dependencies               | `next.config.ts`, `package.json`                                                                                                                                          |
| Unit, pipeline and browser checks                     | `vitest.config.mts`, `pipeline/prepare_test.py`, `pipeline/mesh_test.py`, `e2e/explore.sh`, `e2e/visual.sh`                                                               |

## Key flows

1. `src/app/page.tsx` → `src/features/atlas/components/explorer.tsx` → `src/features/atlas/engine/scene.ts` → `public/atlas/tiles/tileset.json`. The shell loads the installed Cesium browser bundle and the streaming scene uses a local ENU transform.
2. `src/features/atlas/store.ts` → `src/features/atlas/engine/navigation/index.ts` → `src/features/atlas/engine/navigation/collision.ts`. Switching to walking loads Rapier and builds nearby collision meshes.
3. `pipeline/sources.py` → `pipeline/prepare.py` → `pipeline/mesh.py` → `pipeline/amenities.py` → `pipeline/mesh-compress.mjs` → `pipeline/occlusion.py` → `pipeline/skyline.py`. See `docs/mesh.md` for traffic and surface assets. The offline build consumes Overture and Copernicus. No backend runs during a visit.

4. `pipeline/metro.py` → `pipeline/life.py` → `public/atlas/{metro,life}.json` → `src/features/atlas/engine/living/`. The simulation owns path decisions, fixed steps and pooling. The scene supplies the camera, time, weather and preferences. Models are generated by `people.py`, `canine.py`, `fleet.py`, `rickshaw.py` and `metro.py`.

## Essential scripts

| Script                    | Purpose                                                                              | Invocation                                        |
| ------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `scripts/stage-cesium.ts` | Copy the installed engine, assets, workers and licence before development and builds | `node scripts/stage-cesium.ts` via `package.json` |
| `e2e/explore.sh`          | Drive an existing server with agent-browser                                          | `pnpm test:e2e`                                   |
