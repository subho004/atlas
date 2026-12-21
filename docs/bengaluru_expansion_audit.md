# Bengaluru expansion audit

This audit describes the starting point before expansion. For current citywide coverage and remaining limits, see the [coverage matrix](bengaluru_coverage_matrix.md).

Baseline on v2 at 5ec55c6. The [original plan](initial_plan.txt) and [research](technical_research_and_architecture.md) considered a backend and multiple engines. The running release uses Cesium, prebuilt GLBs, Rapier on demand and a local or browser search index. Preserve these choices and [shared simulation systems](technical_decisions.md).

## Spatial contracts

- [HSR data](data.md) covers 4,096 × 4,096 m (16.78 km²). The extent is a render crop. The renderer anchors at 77.64° E, 12.915° N, 900 m. Longitude and latitude deltas use 108540 and 110640 m per degree. These linear coordinates have increasing projection error with distance.
- The district uses Overture footprints and roads. Of 27,154 retained building rings, 26,924 use seeded height priors. Facades, fixtures, foliage, activity and some path placements are inferred. There are 6,370 road and path segments. Copernicus terrain is filtered on a 129 × 129 grid.
- The [tile pipeline](mesh.md) builds an additive root with 64 cells at 512 m, near geometry and shared textures. The quality governor sets screen space error to 8, 12 or 18 pixels and targets 96 MiB on narrow screens or 192 MiB on desktop. These budgets cover tile caches only.
- The search release contains 225,468 records. Counting centres in SQLite gives 10,895 inside the HSR square. The source POI crop spans 77.44–77.77 E and 12.81–13.13 N. Search can reach beyond the scene. The browser returned Whitefield Railway Station at 16.8 km with an outside-coverage warning. See [baseline](visuals/bengaluru/whitefield-before.jpg).

## Dependencies to unlock

Navigation clamps to ±2,046 m. Terrain outside clamps to the last sample. Landing, walking, Rapier obstacles, nearby picking, the district map, viewport and search eligibility use district limits. The scene captures a single district at mount. Changing only the clamp would create false elevations and unsafe landings.

The [living simulation](living_city.md) loads 35,082 path rows and validates coordinates within ±2,100 m. The directed auto graph, animal paths, street fixtures, bird sites, bridge deck and train alignment have district-specific inputs. Existing weather and clock inputs can drive other graphs. Preserve traffic state during rides. The [mission tracker](mission_system_architecture.md) samples real motion, checks named targets and persists versioned tab progress. Teleporting cannot count toward travelled metres.

## Baseline measurement

Production Next server, agent-browser Chromium, 1280 × 800, default Fly viewpoint. [HSR screenshot](visuals/bengaluru/hsr-before.jpg). The 210-frame sample in e2e/frame-sample.js reported 60 FPS, p95 16.8 ms, 102 MiB JS heap, 245 submissions, 7,430,027 triangles, 27 GLB requests, p95 98.5 ms and 21.1 MiB transfer. No failed resources. This is one local run with no hardware-independent performance claim.
