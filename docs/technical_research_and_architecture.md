# Project Atlas: Technical Research and Architecture

> **Historical research.** This study scoped the HSR prototype. For the current Bengaluru release, see [the city guide](README.md), [streaming architecture](city_streaming_architecture.md) and [coverage matrix](bengaluru_coverage_matrix.md).

|              |                                                                                                                                                                                                             |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Research phase output. No application code written, no dependencies added.                                                                                                                                  |
| Date         | 2026-12-17 (all "accessed" dates in the evidence files are this date unless stated)                                                                                                                         |
| Scope        | Browser-based, realistic, explorable 3D Bengaluru, starting with HSR Layout                                                                                                                                 |
| Audit trail  | Every specialist report, its brief, its web lookups and its raw transcript are in [`docs/research/`](research/)                                                                                             |
| Evidence IDs | `[WSn-xx]` points at note `xx` of workstream `n` in `docs/research/ws<n>-*.md`. `VERIFIED` means the source page was fetched and read; `UNVERIFIED` and `ASSUMPTION` are marked wherever they carry weight. |

**How to read this document.** Sections 1-5 give the decisions and why. Sections 6-10 are the data and content pipeline. Sections 11-17 are the runtime (rendering, the two modes, physics, environment). Sections 18-21 are the application and storage. Sections 22-24 are performance and devices. Sections 25-26 are legal and reuse. Sections 27-32 are the plan, tests, risks, final recommendation, a readiness checklist and sources. Where a number has no source it is labelled an engineering target or assumption, never a measurement.

---

## 1. Executive Summary

**What we are building.** Atlas is a browser-based 3D recreation of Bengaluru, generated from open geographic data, explorable in two modes (aerial flight and first-person walking) under one shared, astronomically correct environment (time, date, season, sun, shadows, weather, wind, water). HSR Layout (about 12-14 km² around 12.91°N 77.64°E) is the first detailed region; the architecture must add neighbourhoods without changing the renderer.

**The architecture in one paragraph.** An _offline_ Python + Node pipeline turns Overture/OSM footprints, Copernicus terrain and tree/water data into compressed GLB tiles in a 3D Tiles 1.1 tileset on a fixed global 512 m grid. They are published as immutable static files on a CDN, next to a small `manifest.json`. The browser runs _one_ engine, Three.js, with `3d-tiles-renderer` streaming tiles into a local metric frame, a custom capsule controller on `three-mesh-bvh` for walking, a single shared `EnvironmentState` driven by one UTC instant, and a frame-time governor that moves the app between four quality tiers. Next.js 16 supplies only the shell, routing and one client-only engine leaf. There is no FastAPI call in the MVP; FastAPI is added when user state appears.

**The decisions that matter** (full records in section 30; rationale and evidence follow in sections 3-5):

| #   | Decision      | Choice                                                                                                                                            | Confidence                                 |
| --- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| D1  | Engine        | **Single engine: Three.js r187 + `3d-tiles-renderer` 0.5.5, no R3F.** CesiumJS dropped from the MVP.                                              | Medium. Needs a mobile streaming spike.    |
| D2  | Tile format   | **3D Tiles 1.1, GLB content, explicit hierarchy, fixed 512 m grid; meshopt geometry + KTX2 textures.**                                            | Medium                                     |
| D3  | Terrain       | **Self-built from Copernicus GLO-30 (a surface model), flattened under buildings.** Cesium World Terrain not used.                                | Medium                                     |
| D4  | Building data | **Overture buildings as footprint base; OSM overlay for height, levels, names, roads, water, trees; per-building source and confidence flags.**   | Medium. HSR completeness unmeasured.       |
| D5  | Physics       | **No Rapier in MVP.** Custom capsule + `three-mesh-bvh`. Rapier is a documented fallback and a Future option for vehicles and props.              | Medium-high                                |
| D6  | Data service  | **Static-first.** No backend calls in MVP; Cloudflare R2-style object storage + CDN for tiles.                                                    | Medium-high                                |
| D7  | Look          | **Faithful-realistic, Khronos PBR Neutral tone mapping, dark translucent HUD.** Scene colours are calibrated against photos, not chosen by taste. | Low-medium. No citable HSR palette exists. |
| D9  | WebGPU        | **WebGL2 baseline; WebGPU opt-in behind a flag after a benchmark.**                                                                               | High                                       |

**What is honestly unknown.** (1) How complete OSM/Overture are for HSR: every Overpass mirror failed during research, so no feature count is verified ([WS1-01]). (2) Whether `3d-tiles-renderer` holds 30 fps on a mid-range Android phone with our tiles ([WS2] gaps). (3) Building heights: open data has few, and India-specific validation of the ML height sources does not exist ([WS1-07], [WS3-09]). (4) India's geospatial-data rules: only secondary sources could be read in wave 1; see section 25 for what WS9 resolved. (5) Every performance number in section 22 is an engineering target to be measured in week 1, not a result.

**User decisions (answered 2026-12-17, recorded in section 31.1):** personal, non-commercial project; free tiers only; device floor is a standard 2026 phone or laptop (very old hardware is out of scope, so tier T1 is dropped); "browser-local time" means the real instant; stylised-realistic now with photoreal as a long-term goal; everything (tiles, data, ODbL offer) lives in this repo and website, with no separate service; the two-week P0 spikes are approved.

**Expected visual outcome, stated plainly.** The automatic pipeline produces a clean, plausible massing city: right footprints, believable heights with a flag where it guessed, flat roofs with water tanks and stair huts, roads, footpaths, instanced trees, lakes, lit by a correct sun. It will look _too tidy_ at street level compared with the real HSR: shop-front clutter, signage, wires and vehicles need hand-authored assets and are mostly post-MVP ([WS3-33]). "GTA-class" realism is a Future goal; the MVP target is a convincing, fast, correct digital twin that runs on a mid-range phone.

---

## 2. Project Vision and Scope

**Vision.** A living, geographically accurate 3D Bengaluru that people explore, not a GIS tool. Exploration comes first; the product has no combat, multiplayer or character animation in this phase.

### 2.1 MVP (first release)

| Area            | In scope                                                                                                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Region          | HSR Layout and a small margin; all seven sectors; Agara Lake edge                                                                                                             |
| Mode A: Flight  | Free aerial camera: orbit, pan, tilt, zoom, altitude change, preset viewpoints, fly-to a place, pick a building or feature, smooth descent into walking                       |
| Mode B: Walking | Pointer-lock + keyboard on desktop; virtual joystick + look-drag on touch; capsule collision with buildings and terrain; grounded on terrain and roads; ascent back to flight |
| Spawn           | User picks (map, search, landmark list) or random from a curated pool; "near me" is opt-in                                                                                    |
| Environment     | One shared state: time (default = browser clock), date, season preset, sun/moon, shadows, sky, fog, clouds (billboard), wind, lake water, rain                                |
| Data            | Footprints, heights (flagged), roads, footpaths, landuse, water, trees, terrain, POI names for search                                                                         |
| Quality         | Four device tiers, adaptive governor, user override, battery saver                                                                                                            |
| Platform        | Next.js 16 app, static tiles on a CDN, no required backend                                                                                                                    |

### 2.2 Future (explicitly not MVP)

City-wide coverage beyond HSR; volumetric clouds; real-time planar/SSR water; CSM shadows on all tiers; WebGPU-only effects; vehicles, pedestrians and Rapier physics; interiors; wires/pole clutter and shop-front signage at quality; FastAPI services (saved places, analytics, geocoder proxy); photoreal landmark models; transit (metro/bus) layers; multi-user features.

### 2.3 Non-goals

Photogrammetry-level realism from open data; navigation/routing; real-time traffic; a GIS editing tool; globe-scale rendering.

### 2.4 Assumptions used because no user answer exists yet

Non-commercial, early-stage, low budget; "realistic" means convincing stylised-realistic; "physics accurate" means astronomically correct sun, season and shadow, plausible visual models for the rest ([WS4] classification table, section 15); bounded city (tens of km²), not globe scale. If any is wrong, sections 7, 25 and 22 are the ones to revisit.

---

## 3. Existing Plan Assessment

Source: `docs/initial_plan.txt`. Each initial choice was treated as a hypothesis.

| Initial choice                                  | Verdict                              | Why (evidence)                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React + TypeScript frontend                     | **Keep** (now Next.js 16 / React 19) | Repo is already Next 16.5.3; engine is a client-only leaf ([WS2-19], [WS6-01]).                                                                                                                                                                                                                                                                                                                                                                                        |
| CesiumJS (geospatial engine)                    | **Drop for MVP**                     | Sharing one canvas with Three has no supported depth sharing and needs two loops and state resets ([WS2-09]); Cesium has no WebGPU support or roadmap ([WS2-10]); it needs four static asset directories in `public/` ([WS2-04]); Cesium World Terrain and OSM Buildings need Cesium ion, whose free plan is non-commercial ([WS7-17]). Its main advantage (globe-scale precision) is unnecessary for a bounded city rendered in a local frame ([WS2-06], assumption). |
| Three.js for custom 3D                          | **Keep, as the only engine**         | r187, MIT, 134 KB gzip for a minimal tree-shaken scene ([WS2-03]); `3d-tiles-renderer` gives 3D Tiles streaming without Cesium ([WS7-01]).                                                                                                                                                                                                                                                                                                                             |
| Camera: Cesium camera + custom FPS              | **Replace**                          | One custom camera rig (flight + walk) in the local frame.                                                                                                                                                                                                                                                                                                                                                                                                              |
| Rapier physics                                  | **Defer**                            | Walking needs only a kinematic capsule vs static triangles; Rapier adds a 3.08 MB WASM file, an init step, duplicated collision geometry and an unverified Turbopack path ([WS4-23..26]). Fallback criterion in section 14.                                                                                                                                                                                                                                            |
| Zustand scene state                             | **Keep, narrowly**                   | Low-rate UI/mode/environment state only; per-frame data stays in refs/engine objects ([WS6-14..16]).                                                                                                                                                                                                                                                                                                                                                                   |
| 3D Tiles + GLB/glTF                             | **Keep**                             | 3D Tiles 1.1 allows GLB tile content directly ([WS6-09]); `3d-tiles-renderer` supports meshopt/KTX2/Draco through app-supplied loaders ([WS5-18]).                                                                                                                                                                                                                                                                                                                     |
| OpenStreetMap buildings                         | **Keep, but not alone**              | OSM India coverage is uneven and heights are thin ([WS7-20], [WS1-04]); Overture merges OSM with ML footprints ([WS1-10]).                                                                                                                                                                                                                                                                                                                                             |
| Google Open Buildings / Microsoft footprints    | **Keep via Overture**                | Licences differ (CC-BY-4.0/ODbL; CDLA-Permissive-2.0) but Overture publishes a merged ODbL product ([WS1-06], [WS1-08], [WS1-10]).                                                                                                                                                                                                                                                                                                                                     |
| Cesium terrain                                  | **Replace** with Copernicus GLO-30   | Licence-locked to ion; no better source than GLO-30 for HSR ([WS1-20]).                                                                                                                                                                                                                                                                                                                                                                                                |
| FastAPI backend                                 | **Keep as Future**                   | Every MVP read can be a static file; a backend adds ops and a data-localisation question without adding capability ([WS6-17..20]).                                                                                                                                                                                                                                                                                                                                     |
| "Spatial database: in memory something"         | **Clarify**                          | Offline STRtree/DuckDB at build time; static indexes at runtime. In-memory server index only if dynamic queries appear ([WS6-20]).                                                                                                                                                                                                                                                                                                                                     |
| Procedural extrusion                            | **Keep**                             | Plus a height-inference chain and per-building flags ([WS3-13]).                                                                                                                                                                                                                                                                                                                                                                                                       |
| Own 3D Tiles pipeline                           | **Keep, custom writer**              | No off-the-shelf tiler fits a shared-atlas, instanced-props design ([WS3-25]).                                                                                                                                                                                                                                                                                                                                                                                         |
| Spawn: choose or random                         | **Keep**                             | Map-first screen, curated random pool ([WS8]).                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Validate every theme/colour choice via research | **Done as far as evidence exists**   | PBR Neutral and the HUD tokens are evidenced; the _scene palette_ has no citable source and is flagged ASSUMPTION until calibrated ([WS8] caveat).                                                                                                                                                                                                                                                                                                                     |

Net: the initial plan was sound in spirit and heavier than necessary in its engine layer. The simplification (one engine) is the largest change.

---

## 4. Recommended Technology Stack

Versions are the latest found on 2026-12-17 ([WS2-01]); pin them in the lockfile and re-verify at implementation time.

| Layer                | Technology                                                                                   | Version checked   | Licence                                             | Why                                                                                                                                                                    | Official docs                                                                        |
| -------------------- | -------------------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Framework            | Next.js (App Router, Turbopack)                                                              | 16.5.3 (in repo)  | MIT                                                 | Already the repo base; server shell + one client leaf                                                                                                                  | bundled: `node_modules/next/dist/docs/`                                              |
| UI                   | React                                                                                        | 19.3.1 (in repo)  | MIT                                                 |                                                                                                                                                                        | https://react.dev                                                                    |
| Language             | TypeScript strict                                                                            | repo              | Apache-2.0                                          |                                                                                                                                                                        |                                                                                      |
| 3D engine            | Three.js                                                                                     | 0.187.0           | MIT                                                 | Smallest credible engine; WebGL2 + optional WebGPU                                                                                                                     | https://threejs.org/docs/                                                            |
| Tile streaming       | `3d-tiles-renderer`                                                                          | 0.5.5             | Apache-2.0 (see section 25 for the NOTICE question) | Only maintained three-based 3D Tiles runtime; LRU byte caps; fade plugin                                                                                               | https://github.com/NASA-AMMOS/3DTilesRendererJS                                      |
| ~~React binding~~    | ~~`@react-three/fiber`~~                                                                     | 9.8.2             | MIT                                                 | **Not in the MVP stack** (review I12): with an imperative engine leaf and Zustand for UI it adds ~57.7 KB gzip and no capability. Reconsider only for a concrete need. | https://r3f.docs.pmnd.rs                                                             |
| Collision            | `three-mesh-bvh`                                                                             | 0.10.1            | MIT                                                 | Capsule shapecast; per-tile BVH                                                                                                                                        | https://github.com/gkjohnson/three-mesh-bvh                                          |
| State                | Zustand                                                                                      | 5.1.0             | MIT                                                 | Low-rate UI/mode/environment slices                                                                                                                                    | https://github.com/pmndrs/zustand                                                    |
| Sun/moon             | SunCalc                                                                                      | 2.1.4             | BSD-2-Clause (repo)                                 | ~60 kB, ~0.08° sun error ([WS4-01]); `astronomy-engine` (MIT) only if planets/precise moon are wanted                                                                  | https://github.com/mourner/suncalc                                                   |
| Sky                  | three.js `Sky` (analytic) or LUT sky                                                         | r187              | MIT (file has no header, see section 25)            | Cheap; `@takram/three-atmosphere` (MIT, Beta) evaluated, not default                                                                                                   | https://threejs.org/examples/#webgl_shaders_sky                                      |
| Geometry compression | meshopt (`EXT_meshopt_compression`) via gltfpack / glTF-Transform                            | gltfpack current  | MIT                                                 | Fast decode, small decoder; Draco kept as a bake-off candidate ([WS5-16])                                                                                              | https://meshoptimizer.org/gltf/                                                      |
| Texture compression  | KTX2 (UASTC normals/ORM, ETC1S albedo)                                                       | three r187 loader | Apache-2.0/MIT                                      | GPU-resident compression; ASTC/ETC2 on mobile, BC7 on desktop ([WS5-14])                                                                                               | https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXDeveloperGuide.md |
| Triangulation        | earcut                                                                                       | current           | ISC                                                 | 4 KB; `deviation()` as a CI check ([WS3-01/02])                                                                                                                        | https://github.com/mapbox/earcut                                                     |
| Geometry prep        | Shapely 2.x, DuckDB, GeoPandas                                                               | 2.1+              | BSD-3 / MIT                                         | `make_valid(method="structure")`, GeoParquet reads                                                                                                                     | https://shapely.readthedocs.io                                                       |
| GLB authoring        | glTF-Transform                                                                               | current           | MIT                                                 | dedup/weld/quantize/instance                                                                                                                                           | https://gltf-transform.dev                                                           |
| Tile assembly        | custom explicit `tileset.json` writer; `3d-tiles-tools` for merge/validate (build-time only) | 0.5.4             | Apache-2.0                                          |                                                                                                                                                                        | https://github.com/CesiumGS/3d-tiles-tools                                           |
| Data                 | Overture Maps (release 2026-12-16.0), OSM extract, Copernicus GLO-30, Meta canopy 1 m        |                   | ODbL / ODbL / Copernicus licence / see section 25   | See section 6                                                                                                                                                          | https://docs.overturemaps.org/guides/buildings/                                      |
| Hosting              | Static object storage + CDN (Cloudflare R2 + custom domain is the researched default)        |                   | n/a                                                 | Free egress, Range supported, Bangalore PoP ([WS6-11/12/21])                                                                                                           | https://developers.cloudflare.com/r2/                                                |
| Backend (Future)     | FastAPI per the existing template                                                            | repo              |                                                     | Only when user state arrives                                                                                                                                           |                                                                                      |
| Tests                | Vitest, Testing Library, Playwright                                                          | repo / add later  | MIT                                                 | Per repo rules                                                                                                                                                         |                                                                                      |

**Explicitly not in the stack:** CesiumJS and Cesium ion, Rapier (MVP), Google Photorealistic 3D Tiles (policy forbids caching and derived data, [WS7-18]), py3dtiles, pg2b3dm as primary tiler, PostGIS (MVP), deck.gl/MapLibre, Babylon.js, volumetric clouds, SSR, FFT water.

**Dependency discipline.** The MVP runtime adds roughly: three (~134 KB gzip tree-shaken baseline), 3d-tiles-renderer (core entry only; not measured), three-mesh-bvh, SunCalc, Zustand, plus loaders/decoders loaded lazily in workers (Basis transcoder 527 kB wasm, meshopt decoder small, Draco only if adopted; [WS5-15]). The initial JS budget is 350-450 KB gzip ([WS5] table); measure with the bundle analyser in week 1.

---

## 5. Technology Comparison and Trade-offs

### 5.1 Engine

|                          | Three + 3d-tiles-renderer                                          | CesiumJS                                                                    | Cesium + Three combined                         | Babylon.js                                        | deck.gl / MapLibre                  |
| ------------------------ | ------------------------------------------------------------------ | --------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------- | ----------------------------------- |
| Bundle (gzip)            | 134 KB min scene; R3F +57.7 KB; renderer not measured              | not obtained (old community figures 513-745 KB); npm package 81 MB unpacked | both                                            | 1.9 MB full package (tree-shakeable upper bound)  | maplibre 307 KB; deck.gl unmeasured |
| Large-world precision    | Local frame via `ReorientationPlugin` (assumption: fine at ~10 km) | Built in, globe scale                                                       | Cesium does it; Three must be synced            | Built-in floating-origin flags (usage unverified) | Mercator                            |
| 3D Tiles                 | "most of the spec"                                                 | Native                                                                      | Native                                          | via `3d-tiles-renderer` plugin                    | tile layers, not a walk engine      |
| WebGPU                   | Experimental, WebGL2 fallback                                      | None, no roadmap found                                                      | Cesium side none                                | Yes (unverified here)                             | WIP                                 |
| Custom ground-level look | Full control                                                       | Hard                                                                        | Hard                                            | Full control                                      | Poor                                |
| Verdict                  | **Chosen**                                                         | Rejected for MVP                                                            | Rejected: no supported depth sharing, two loops | Viable alternative; heavier                       | Rejected                            |

Evidence: [WS2-01..10], [WS2-20]. **Kill criterion for D1:** a 2-week spike must show `3d-tiles-renderer` streaming and refining real HSR tiles at 30 fps on a mid-tier Android phone; otherwise reconsider Cesium-first (and accept its constraints) or Babylon.

### 5.2 Rendering backend

WebGLRenderer is "still maintained" but gets no major new features; WebGPURenderer is described by its own manual as experimental, cannot run `ShaderMaterial`/`onBeforeCompile`, and one forum report measured ~2.2x CPU per frame on a many-mesh scene ([WS2-12]). caniuse reports 88% global WebGPU support, but Firefox Android and some Android GPUs lag ([WS2-11]). **Choice:** WebGL2 first; add a `WebGPURenderer` path behind a flag only if a benchmark on the real scene shows a win. All custom shaders must remain portable; TSL rewrite is a Future task.

### 5.3 Tilers and pipeline tools

| Tool                                                    | Licence    | Role                                                 | Verdict                                                            |
| ------------------------------------------------------- | ---------- | ---------------------------------------------------- | ------------------------------------------------------------------ |
| Custom Node writer + earcut + glTF-Transform + gltfpack | MIT/ISC    | Mesh, optimise, write explicit tileset               | **Primary** ([WS3-25..27])                                         |
| `3d-tiles-tools`                                        | Apache-2.0 | `merge` per-district tilesets, `upgrade`, validate   | Build-time only; compression not documented there                  |
| `pg2b3dm`                                               | MIT        | PostGIS to 3D Tiles 1.1, implicit tiling             | Not primary: needs PostGIS, no documented compression, ADD default |
| OSM2World                                               | MIT        | Roof/`building:part` rules reference; optional batch | Reference                                                          |
| py3dtiles                                               | unclear    |                                                      | Avoid                                                              |
| Tippecanoe                                              | BSD-2      | 2D vector tiles only                                 | At most a 2D overlay                                               |

### 5.4 Physics

|               | Custom capsule + BVH                    | Rapier (`@dimforge/rapier3d(-compat)` 0.21.0)     |
| ------------- | --------------------------------------- | ------------------------------------------------- |
| Size          | `three-mesh-bvh` only                   | 3.08 MB wasm (3-15 MB package)                    |
| Init          | none                                    | async WASM init; Turbopack path unverified        |
| City geometry | shares render geometry's BVH            | needs trimesh colliders duplicated in WASM memory |
| Features      | capsule vs triangles, gravity, substeps | autostep, slope limits, rigid bodies, joints      |
| MVP fit       | **Yes**                                 | Future (vehicles, props)                          |

Evidence: [WS4-23..29], [WS7-09/10]. Fallback trigger in section 14.

### 5.5 Sun/moon libraries

SunCalc: ~60 kB, ~0.08° sun and ~0.09° moon error, sunrise/sunset ~15 s ([WS4-01]). `astronomy-engine`: ±1 arcminute, 116 kB minified, sun+moon+planets ([WS4-02]). The sun disc is ~0.53° wide, so SunCalc's accuracy is invisible. **Choice:** SunCalc; use `timeanddate` day-length values only as a unit-test oracle ([WS4-06]).

### 5.6 Compression

|           | Meshopt                                                                         | Draco                                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| File size | larger than Draco (needs gzip/brotli on the wire); no meshopt measurement found | smaller than gzip (Cesium 2018 NYC test: 738 MB gzip vs 179 MB Draco; a vendor figure that does **not** compare against meshopt; WS5-16 is UNVERIFIED overall) |
| Decode    | faster (Elf3d tablet 1.10 s vs 2.45 s, unverified anecdote)                     | slower, variable on phones                                                                                                                                     |
| Decoder   | small wasm                                                                      | 286 kB wasm (+719 kB JS fallback)                                                                                                                              |
| Choice    | **Default**                                                                     | Bake-off candidate on real tiles                                                                                                                               |

Textures: ETC1S (smaller, artifacts on complex maps) for albedo only; UASTC for normal/ORM; one global atlas ([WS5-11..14], [WS3-17]). Note: `3d-tiles-tools` does not document meshopt/KTX2, so compress with gltfpack/glTF-Transform before tiling ([WS3-18]).

### 5.7 Tone mapping

ACES shows hue banding; AgX is deliberately low-contrast and a good grading base; Khronos PBR Neutral reproduces base colours faithfully (one forum user found it slightly oversaturated) ([WS8-12/13]). **Choice:** Neutral, with a time-boxed A/B against AgX on photo-sampled colours (section 28). Varying the look through sun colour/exposure rather than swapping operators is an assumption ([WS8-15]).

### 5.8 Spatial storage and hosting

See section 20 (storage table) and section 21 (hosting table); both are summarised from [WS6].

---

## 6. Bengaluru Data Source Inventory

Status legend: **V** = verified from a fetched primary page; **U** = unverified (snippet, secondary or unreachable); **A** = assumption. Licence rows are refined in section 25.

| Source                                             | Content                                                                                                                                        | Coverage / resolution                                                     | Licence (as researched)                                                                                                                                                    | Access                                                                             | Bulk + self-host?                                                                                  | Status                                            | Role                                                                          |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------- |
| **Overture Maps buildings** (release 2026-12-16.0) | Footprints merged from OSM (top priority), Microsoft, Google, Esri; `height`, `num_floors`, `roof_shape`, `has_parts`, per-feature `sources[]` | Global incl. India                                                        | ODbL-1.0                                                                                                                                                                   | GeoParquet on S3/Azure via DuckDB; https://docs.overturemaps.org/guides/buildings/ | Yes, ODbL share-alike on derived DB                                                                | V [WS1-10]                                        | **Footprint base**                                                            |
| **OpenStreetMap**                                  | Buildings with `height`/`building:levels`, roads, footpaths, landuse, water, trees (nodes), amenities, `building:part`                         | Global; Bengaluru: >500 km pedestrian ways, ~4,000 trees city-wide (wiki) | ODbL-1.0                                                                                                                                                                   | Geofabrik extract / Overpass; https://www.openstreetmap.org/copyright              | Yes; credit "OpenStreetMap contributors" + ODbL                                                    | V for licence [WS1-02]; **HSR counts U** [WS1-01] | Heights, roads, water, trees, names, POIs                                     |
| Google Open Buildings v3                           | Footprints, confidence 0.65-1.0                                                                                                                | India covered                                                             | CC-BY-4.0 or ODbL-1.0 (choice)                                                                                                                                             | per-tile CSV, HDX, Earth Engine, gsutil                                            | Yes with attribution                                                                               | V [WS1-06]                                        | Via Overture                                                                  |
| Google 2.5D Temporal                               | Annual building-height rasters 2016-2023, ~4 m effective resolution                                                                            | India included; validated only in N. America/Europe/Japan                 | CC-BY-4.0 or ODbL-1.0: read by WS1 and re-confirmed by the independent fact-check (`review-factcheck-urls.md` item 8); WS9 could not fetch its terms page                  | https://sites.research.google/gr/open-buildings/temporal/                          | Yes with attribution                                                                               | V (two agents) [WS1-07]                           | **Fallback height only**, noisy in dense areas; accuracy unvalidated in India |
| Microsoft GlobalMLBuildingFootprints               | Footprints, NN-estimated height (null where unmeasured)                                                                                        | India = largest 2024 addition                                             | CDLA-Permissive-2.0 per Microsoft's own README (no share-alike); Overture's attribution page lists it as ODbL. The primary pages disagree, so **treat as ODbL** ([WS9-11]) | `dataset-links.csv`, Planetary Computer                                            | Yes                                                                                                | V [WS1-08]                                        | Via Overture / height fallback                                                |
| VIDA Google-Microsoft-OSM merge v2.0               | Merged footprints with source label                                                                                                            | India not stated; sources dated 2023-24                                   | ODbL-1.0                                                                                                                                                                   | https://source.coop/vida/google-microsoft-osm-open-buildings                       | Yes                                                                                                | V [WS1-09]                                        | Fallback only (older than Overture)                                           |
| **Copernicus GLO-30 DEM**                          | 30 m **DSM** (rooftops/canopy included)                                                                                                        | Global; LE90 < 4 m, CE90 < 6 m                                            | Copernicus DEM licence; mandatory source notice; the full ESA licence text was not read                                                                                    | Copernicus Browser, API, S3                                                        | Free to download; **redistribution of derived tiles is unverified: needs a lawyer** (section 25.9) | V [WS1-16], [WS9-15/16]                           | **Terrain base** (flattened)                                                  |
| NASADEM / ALOS AW3D30                              | 1 arc-sec DSMs                                                                                                                                 | Global                                                                    | NASA open (U) / JAXA terms (U)                                                                                                                                             | Earthdata / JAXA registration                                                      | U                                                                                                  | U [WS1-17/18]                                     | Cross-check only                                                              |
| Cesium World Terrain                               | 30-90 m terrain                                                                                                                                | -60° to 60°                                                               | Cesium ion ToS; self-hosting not stated                                                                                                                                    | ion only                                                                           | Not established                                                                                    | V res., terms U [WS1-20]                          | **Not used**                                                                  |
| Meta 1 m canopy height                             | Tree canopy height                                                                                                                             | Global                                                                    | **CC BY 4.0** (AWS registry) with Maxar credit                                                                                                                             | AWS / Earth Engine                                                                 | Yes with credit                                                                                    | V [WS9-17]                                        | Statistical tree fill                                                         |
| ESA WorldCover / Sentinel-2                        | 10 m land cover / imagery                                                                                                                      | Global                                                                    | WorldCover CC BY 4.0; Sentinel legal notice (free use, credit)                                                                                                             |                                                                                    | Yes with credit                                                                                    | V [WS9-18/19]                                     | Landuse tint, lake cross-check                                                |
| BBMP/GBA ward boundaries (OpenCity, DataMeet)      | Ward polygons                                                                                                                                  | Bengaluru; changed 2015, 2022, 2023, 2025                                 | per resource; some "No licence provided"                                                                                                                                   | https://data.opencity.in                                                           | U                                                                                                  | U [WS1-12]                                        | HSR boundary only, after licence check                                        |
| Karnataka KSRSAC/KGIS                              | Boundary shapefiles                                                                                                                            | Karnataka                                                                 | unclear                                                                                                                                                                    | portals                                                                            | U                                                                                                  | U [WS1-13]                                        | Future                                                                        |
| Bhuvan / ISRO / NRSC                               | Ortho, DEM, thematic                                                                                                                           | India                                                                     | **not stated; treat as view-only**                                                                                                                                         | login download                                                                     | **No verified redistributable product**                                                            | U [WS1-14]                                        | Not used in MVP                                                               |
| Survey of India                                    | Topo maps                                                                                                                                      | India                                                                     | restrictive (A)                                                                                                                                                            |                                                                                    |                                                                                                    | not researched                                    | Not used                                                                      |
| Namma Metro / BMTC                                 | Routes and stops                                                                                                                               | Bengaluru                                                                 | Vonter/bmtc-gtfs ODbL-1.0 with BMTC copyright caveat; official GTFS licence unknown                                                                                        | GitHub; OSM                                                                        |                                                                                                    | V/U [WS1-25/26]                                   | Future; use OSM lines                                                         |
| Sentinel-2 / NICFI / Maxar / Google / Bing imagery | Satellite imagery                                                                                                                              |                                                                           | NICFI programme ended (2025) and was non-commercial; Google/Bing not redistributable (A)                                                                                   |                                                                                    | **No redistributable imagery source verified**                                                     | U [WS1-23/24]                                     | **No imagery textures**; ground is procedural                                 |
| Wikimedia Commons / Mapillary photos               | Street-level photos                                                                                                                            | HSR: 15 files                                                             | CC BY-SA 4.0 (per file); Mapillary default CC BY-SA (U)                                                                                                                    |                                                                                    |                                                                                                    | V metadata only, images not viewed [WS8-02..04]   | **Colour reference only, never shipped as textures**                          |

**Imagery decision.** No imagery source that permits redistribution as textures was found. Ground, road and roof textures are procedural and tinted by landuse. This also removes a share-alike and imagery-licence class of risk.

---

## 7. HSR Layout Data Availability Assessment

### 7.1 Boundary

No formal HSR boundary was found. Wikipedia gives only a centre near 12.91°N 77.64°E, seven sectors, a BDA-planned grid on reclaimed Agara Lake land ([WS1-05], [WS8-01]). The proposed bbox (12.90-12.93°N, 77.62-77.66°E, about 14 km²) probably spills into Agara, Koramangala, Bellandur and Silk Board. **Action:** define the coverage polygon from the BDA layout boundary or GBA ward polygons after a licence check, and store it in the manifest (section 18.6). It also drives the "snap spawn inside coverage" behaviour ([WS8]).

### 7.2 Gap table

| Layer          | Source                                        | Completeness                           | How measured                                                                      | Gap                                                                   | Mitigation                                  | Status  |
| -------------- | --------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------- | ------- |
| Footprints     | Overture (OSM + ML)                           | **Not measured**                       | week-1 audit: OSM/Overture counts vs 5 sample 250 m cells checked against imagery | Unmapped, merged or phantom buildings                                 | ML fill; visual audit                       | U       |
| Heights        | OSM `height`/`levels`, Google 2.5D, Microsoft | **Not measured**                       | share of buildings per height flag; 200-building hand check                       | Few tags; ML unvalidated in India; possible G+N off-by-one ([WS3-10]) | Height chain with flags; seeded prior       | U       |
| Roofs          | none open                                     | none                                   |                                                                                   | No roof-type data                                                     | Flat + tank/stair box; honour tagged shapes | gap     |
| Roads/paths    | OSM                                           | not measured (city-wide >500 km paths) | audit vs imagery                                                                  | Missing small roads, widths, sidewalk tags                            | class defaults from IRC:86                  | U       |
| Landuse/parks  | OSM, WorldCover                               | not measured                           |                                                                                   | BDA park polygons incomplete                                          | OSM + manual                                | U       |
| Water          | OSM                                           | not measured                           | lake polygons vs Sentinel-2 by eye                                                | Lake edges                                                            | imagery check                               | U       |
| Trees          | OSM nodes + Meta canopy                       | partial                                |                                                                                   | Far fewer mapped than real                                            | canopy fill, 3-4 archetypes                 | partial |
| Terrain        | Copernicus GLO-30                             | complete, DSM                          | LE90 < 4 m                                                                        | rooftops/canopy baked in                                              | flatten under footprints/trees              | V       |
| Transit        | OSM                                           | not measured                           |                                                                                   | quality                                                               | OSM only                                    | U       |
| Ground imagery | none                                          | none                                   |                                                                                   | no redistributable source                                             | procedural                                  | gap     |

### 7.3 Week-1 kill criterion ([WS1] recommendation)

_Statistical caveat (review M9): five 250 m cells cover about 0.3 km², roughly 2% of HSR. Treat the 90%/80% thresholds as a smoke test and widen the sample to ~15 cells across all seven sectors for the real decision._

Query OSM and Overture for the HSR polygon. If OSM + Overture-merged ML footprints cover **under 90% of building roofs**, or **fewer than 80% of check roads/paths match imagery** across 5 sample 250 m cells, stop and buy or commission survey-grade data. Also stop if the legal read of India's geospatial guidelines blocks self-hosting (section 25).

### 7.4 Volumes (assumption, not measured)

About 15-30k buildings, 3-6k road/path ways; mapped trees unknown (the "1-4k" guess is implausibly high for HSR, since the OSM wiki counts ~4,000 trees for all of Bengaluru). Footprints ~2-8 MB GeoParquet. GLO-30 for the bbox < 1 MB ([WS1-28]).

### 7.5 Known Bengaluru data-quality problems

Sparse OSM building attributes and POI gaps; unofficial BMTC timetables of poor quality; repeated ward-boundary changes; Open Buildings heights not validated in India; DSM includes rooftops and canopy ([WS1] summary). OSM-only browser cities were criticised for flat-looking buildings where tags are poor ([WS8-16]), which is why heights and roofs get explicit treatment in section 9.

---

## 8. Geographical Data Ingestion Architecture

### 8.1 Data hierarchy (per attribute)

| Attribute | Fallback chain                                                                                                                                                                                                                                                                     | Stored flag           |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Footprint | OSM, then Overture-conflated Microsoft/Google, then Open Buildings with confidence >= 0.8                                                                                                                                                                                          | `src` + `conf`        |
| Height    | OSM `height` -> OSM `levels` x 3.0 m -> Google 2.5D / Microsoft only if within [3, 40] m and not an outlier (both unvalidated in India; licences per the public terms in section 25.1; Google 2.5D to be re-read before launch, Microsoft treated as ODbL) -> seeded context prior | `h_flag` in `measured | levels       | ml  | prior`, `h_sigma` |
| Roof      | OSM `roof:*` / Overture `roof_shape` -> flat default                                                                                                                                                                                                                               | `roof_src`            |
| Use       | OSM `building`/`amenity`/`shop`/`landuse` -> Overture class -> residential                                                                                                                                                                                                         | `use_src`             |
| Name      | OSM only                                                                                                                                                                                                                                                                           |                       |
| Terrain   | GLO-30, flattened under footprints and roads                                                                                                                                                                                                                                       |                       |
| Trees     | OSM trees -> Meta canopy fill -> WorldCover tree cover                                                                                                                                                                                                                             | `surveyed             | statistical` |
| Water     | OSM -> WorldCover -> Sentinel-2 mask                                                                                                                                                                                                                                               |                       |

([WS1] hierarchy, [WS3-13]). Floor-height conventions: 3.0 m residential, 3.3 m commercial ground floor, 3.6 m stilt ground floor (ASSUMPTION; NBC clause not read, [WS3-11]).

### 8.2 Stage diagram

```mermaid
flowchart LR
  subgraph Fetch[1 Fetch pinned inputs]
    OV[Overture release 2026-12-16.0] --> RAW[(raw GeoParquet)]
    OSM[OSM extract, dated] --> RAW
    DEM[Copernicus GLO-30] --> RAW
    CAN[Meta canopy 1 m] --> RAW
  end
  RAW --> PREP[2 Prepare - Python: make_valid, dedupe,<br/>building:part rule, adjacency, height chain + flags]
  PREP --> TER[3 Terrain grid 20 m, flatten under footprints/roads]
  PREP --> MESH[4 Mesh - Node/TS per 512 m cell:<br/>walls, earcut roofs, tank/stair boxes, roads, instance records]
  TER --> MESH
  MESH --> OPT[5 Optimise: glTF-Transform + gltfpack meshopt,<br/>atlas KTX2]
  OPT --> TILE[6 Tile: explicit tileset.json, fixed grid, proxy LODs]
  TILE --> CHECK[7 Check: validator, loader smoke test, budgets, golden images]
  CHECK --> PUB[(Immutable build dir on CDN + manifest.json)]
```

### 8.2a Bare-earth recovery (gap found in review; method from knowledge, unverified)

GLO-30 is a 30 m DSM with ~4 m LE90, and dense 3-5 storey HSR blocks put roof-height bumps into many cells, so "flatten under footprints" on a 20 m grid cannot isolate single buildings. Proposed method, to be validated in a spike: (1) mask footprints and canopy; (2) take a morphological minimum/opening at ~60-90 m scale and fill masked cells by interpolation from unmasked ones; (3) anchor to known surfaces: road centrelines (smoothed, as roads follow the ground) and lake surfaces (flat at one level); (4) low-pass the result. Check against a handful of surveyed spot heights or road profiles. The terrain mesh is used for road draping and walking, so its error is visible; HSR is relatively flat, which limits the risk (assumption). Add to the spike list.

### 8.3 Rules

- **Pinned and reproducible.** Pin the Overture release, the OSM snapshot date and the DEM version; sort by id; seed every random choice with a hash of the feature id (Overture GERS or OSM id); round to 1 mm before meshing; run in a pinned container. Cross-machine byte equality of compressed output is unverified, so compare by content hash on one image and by metrics (triangle counts, bounds, flag counts) across machines ([WS3-30]).
- **Immutable outputs.** `tiles/<region>/<build-id>/…`, build id = hash of input pins + pipeline git SHA; previous builds kept for rollback ([WS6-27]).
- **Where it runs.** A local script first, then a manual CI job once reproducible. CI runner limits were not researched (ASSUMPTION).
- **Language split.** Python for data (DuckDB/GeoPandas/Shapely), Node/TS for meshing and writing (earcut, glTF-Transform). The two-language cost is the main risk; fall back to Node `jsts` if it hurts ([WS3-34]).
- **Incremental regions.** Anchor the grid to a fixed projected origin, name tiles `L/x/y`, assign each building to the tile that holds its centroid, share border vertices for terrain/road seams, and move the ENU origin only at expansion boundaries ([WS3-32]).
- **Legal gate.** The per-building attribute table, search index and spawn list are published databases derived from ODbL data; see section 25 for the share-alike treatment.

---

## 9. Procedural Building Generation Pipeline

### 9.1 What is generated automatically

Massing from footprints with heights and flags; flat roofs plus parapet; stair-headroom box and water-tank box on every building of three levels or more (seeded by id); honoured pitched roofs only for convex/near-rectangular footprints with `gabled|hipped|skillion|pyramidal` tags; roads and footpaths; kerbs; lamp posts; instanced trees; terrain; water polygons; landuse tint; facades from one global trim atlas ([WS3-33]). Straight-skeleton roofs are Future.

### 9.2 Footprint to mesh

1. **Repair:** Shapely `make_valid(method="structure")` (since 2.1.0; trusts shell/hole labels, better for OSM multipolygons than `linework`); keep Polygon parts above a minimum area; orient rings ([WS3-05]).
2. **`building:part`:** if parts exist, do not render the parent outline in 3D (OSM Simple 3D Buildings rule); Overture exposes `has_parts` ([WS3-06]).
3. **Triangulate:** earcut (ISC, ~4 KB gzip; 119,680 polygons in ~445 ms on an M1 Pro, so 20k buildings take well under 100 ms). Earcut gives no guarantee on invalid input; `deviation()` returns 0 when correct and is a **CI gate**. Fallback for failures: libtess.js (SGI-B-2.0) ([WS3-01..04]).
4. **Shared walls:** drop wall segments where a neighbour of equal or greater height shares the edge; drop bottoms; drop tiny sheds. Savings (guess 10-25% of wall triangles in dense blocks) are unmeasured; treat as an experiment with a before/after count ([WS3-07]).

### 9.3 Height inference

Chain in section 8.1. The prior is a categorical distribution of levels (2-5 dominant in HSR residential, stilt ground floor common), conditioned on footprint area, adjacency (shared-wall length) and nearest road class, drawn with a feature-id-hashed seed. It is calibrated on about 200 hand-checked buildings. Evidence that footprint-only ML is a poor alternative: trained in France and tested in Berlin it reached MAE 3.82 m and R² 26%, and no India-trained model exists ([WS3-09]). Check the "G+3 = 4 levels" tagging risk on 20 sampled buildings ([WS3-10]). **Kill criterion:** if a blind side-by-side of generated skyline against imagery on 10 sample cells rates it implausible in more than 30% of cells, buy or survey heights along the main roads.

### 9.4 Roofs

MVP: flat + parapet (0.9 m, assumption) + stair/tank boxes at ~12-20 triangles per building (~+0.3M triangles for 20k). High payoff from the air because rooftop clutter reads as Bengaluru. The local roof mix is **unverified** ([WS3-14/15]).

### 9.5 Facades

One global 2048² trim/window atlas (KTX2, ~1-3 MB estimate), walls UV'd into trim cells by level count and bay width, colour from vertex colour, ambient occlusion baked into vertex colour; no per-tile textures ([WS3-17]). Overture `facade_color`/`roof_color` used where present. Open question for the spike: can tile GLBs reference a shared external texture, or must the runtime swap the atlas in after tile load? **Fallback to adopt now (from knowledge, unverified):** if each tile's loader would create its own texture object, about 63 copies of the atlas would break the T1 64 MB texture budget, so the runtime owns **one** atlas texture and one custom material, and tile GLBs carry only geometry, UVs and vertex colours; the runtime assigns the shared material on tile load. "UV into trim cells by bay width" needs repetition inside an atlas cell, which hardware REPEAT cannot do, so the material uses a small `fract()` path; keep it expressible in TSL for the Future WebGPU port. Reception evidence says plain OSM boxes read as flat, so facade variation and AO are not optional ([WS8-16]).

### 9.6 Roads

Offset centrelines into ribbons with mitred joins; junction polygons by union of arms (Shapely); triangulate in 2D; drape on the flattened terrain grid; kerb as a 0.15 m step; markings in texture or vertex colour only; avoid z-fighting by baking roads into the terrain mesh as separate material groups, or a +5 to +20 mm offset (tuning values are mine). Widths: OSM `width`, else `lanes` x lane width, else class default. IRC:86-2018 right-of-way: arterial 45-60 m, sub-arterial 30-45 m, collector 15-30 m, local 10-15 m; pedestrian zone >= 1.8 m residential, 2.5 m commercial; footpath <= 150 mm above carriageway ([WS3-19]). Lane width 3.0/3.5 m is a secondary-source assumption ([WS3-20]). Real streets are narrower than land widths, so render footpaths only where `sidewalk=*` is tagged or the class is collector and above.

### 9.7 Vegetation, furniture, water

Trees: OSM nodes + Meta canopy statistical fill, 3-4 low-poly archetypes (rain tree, round-crown neem/gulmohar, palm, shrub), instanced; 20k trees x ~30 bytes = 0.6 MB of instance records ([WS3-23]). Street trees in Bengaluru have no single dominant species; mahogany, tabebuia, rain tree and gulmohar are common ([WS8-06]). Lamp posts every 30-40 m (estimate) instanced from road geometry; poles and wire ribbons are Future ([WS3-24]). Lakes are polygons from OSM with the shader in section 17.

### 9.8 Assets that must be real

Landmarks, vehicles (auto-rickshaw, bus, two-wheelers), people, signage and Kannada text (glyph atlas, Noto Sans Kannada, SIL OFL 1.1, verified [WS9-26]), wire clutter art, the trim atlas and palette ([WS3-29]). Budget guess: 10 vehicle types ~1 MB, people ~0.5 MB. MVP: 3-4 vehicles; the rest Future. Permissive sources: Kenney (CC0), Poly Haven (CC0), Quaternius (CC0/QAL); Sketchfab only per-model after checking the licence and keeping a manifest ([WS3-28]).

---

## 10. 3D Tiles and Streaming Architecture

### 10.1 Hierarchy (proposal; all numbers are assumptions)

Fixed global grid, 512 m leaves, explicit `tileset.json` (under ~100 tiles, so the JSON is tens of KB and explicit lets us attach props and handle edges; implicit tiling support in the renderer is unverified) ([WS3-26/27]).

| Level                     | Cell    | Tiles (HSR, about 3.3 x 4.3 km)                                                                                         | Content                                                   | Geometric error |
| ------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | --------------- |
| L3 leaf                   | 512 m   | about 63 (the 12.90-12.93°N, 77.62-77.66°E bbox is about 3.3 x 4.3 km, so roughly 7 x 9 cells; recomputed after review) | full detail                                               | 0               |
| L2                        | 1,024 m | about 20                                                                                                                | proxy: merged simplified footprints, terrain, major roads | 8 m             |
| L1                        | 2,048 m | about 6                                                                                                                 | proxy                                                     | 32 m            |
| L0                        | 4,096 m | 2-4 (a bbox can straddle grid lines)                                                                                    | proxy                                                     | 128 m           |
| L4-L6 (Future, city-wide) | 8-32 km | a handful                                                                                                               | coarse terrain + major roads + landmark silhouettes       | to be set       |

A 2-level MVP (one proxy level + ~63 leaves) is likely enough for HSR alone; L4-L6 are needed only when several regions exist (section 11.8). **REPLACE** refinement for buildings/terrain with `TilesFadePlugin` to hide pops; **ADD** only for instanced props ([WS3-27], [WS7-01]).

### 10.2 Per-leaf budget (assumption)

12-25k triangles (buildings 12-20k, roads 3-5k, terrain ~1k), four draw calls (buildings, roads, terrain, props), 150-300 KB compressed (cap 400 KB), no per-tile textures. Globally: one facade/trim atlas (2048²), one ground/road/roof atlas (1024²), one foliage/props atlas, ~3 materials plus water. Full HSR at maximum detail (~63 leaves x 12-25k) is ~0.8-1.6M triangles and ~10-20 MB of leaf tiles (63 x 150-300 KB), ~12-25 MB with proxies, terrain and props (recomputed; the earlier 49-leaf figure was low), so **bytes and mobile memory are the constraints, not triangle count** ([WS3] budget).

### 10.3 Streaming

```mermaid
sequenceDiagram
  participant B as Browser (engine leaf)
  participant CDN as CDN / object storage
  B->>CDN: GET manifest.json (short TTL)
  B->>CDN: GET tileset.json (immutable, build-id path)
  B->>CDN: GET proxy tiles (L1/L2) - first view
  Note over B: first 3D frame: coarse terrain + proxy buildings
  B->>CDN: GET leaf GLBs (priority by screen-space error)
  B->>B: decode in workers (meshopt, KTX2 transcode)
  B->>B: LRU eviction by bytes#semi; dispose geometry/materials/BVH
```

- `TilesRenderer` is constructed with a **tier-specific `LRUCache` byte cap and queue sizes set at construction** (they cannot be replaced after the first `update()`); the library default (~430 MB max) is too large for T1/T2 ([WS5-19], read from 0.5.0 docs, 0.5.5 identical is unverified).
- `GLTFExtensionsPlugin` is given `ktxLoader`, `meshoptDecoder` and, if adopted, `dracoLoader`; pass loaders or set `autoDispose:false` because `dispose()` calls `dispose()` on them without a null check ([WS5-18]).
- A `ReorientationPlugin` centres the tileset in a local ENU frame (Y up, metres) ([WS2-06]).
- Cache headers: build-id paths `max-age=31536000, immutable`; `manifest.json` ~60 s TTL (assumption) ([WS6-28]). Relative URIs resolve against the referring tileset, so versioned directories need no rewriting ([WS6-09]).
- Persistent tile cache: a service worker with the Cache API; Safari may evict per origin in LRU order, so the cache must tolerate eviction ([WS5-25]). No prefetch on save-data or slow links; only the ring one tile ahead in the travel direction, at idle priority ([WS5-26], assumption).

### 10.4 Spike questions this section depends on

(a) Does the tile loader accept `EXT_mesh_gpu_instancing`? Fallback: merged geometry or a custom instancing path ([WS3-23]). (b) Can tile GLBs use a shared external atlas? (c) How many draw calls and what SSE behaviour on a mid Android phone? ([WS2] gaps). (d) Per-feature picking via `EXT_mesh_features`/structural metadata ([WS6-18]).

---

## 11. Rendering and Scene Architecture

### 11.1 Principles

One engine, one scene graph, one render loop, one local metric frame. Static city geometry (tiles) is kept separate from dynamic objects (camera rig, player, future vehicles). Geometry and materials are shared; the city is drawn in a handful of draw calls per tile; effects are shader-based and quality-gated.

### 11.2 Component diagram

```mermaid
flowchart TB
  subgraph Next[Next.js 16 shell - Server Components]
    PAGE["/explore page.tsx: parse + clamp params (zod), read manifest via server-only DAL"]
  end
  PAGE -->|serialisable props: manifest, region| LOADER["client: engine-loader (next/dynamic ssr:false)"]
  LOADER --> ENGINE
  subgraph ENGINE[Engine leaf - client only, imperative]
    LOOP[Render loop + fixed-step update]
    TILES[TilesRenderer + plugins: Reorientation, Fade, GLTFExtensions]
    ENV[EnvironmentState + derivers: sun, sky, light, fog, wind, water, weather]
    CAM[Camera rig: FlightController / WalkController]
    COL[Collision: per-tile BVH within ~150 m, built in worker]
    GOV[Quality governor + tier]
    PICK[Picking: feature ids from tile metadata]
  end
  ENGINE <-->|low-rate slices: mode, env, selection, ui, hud| STORE[(Zustand)]
  STORE --> UI[React UI: HUD, time dial, spawn picker, credits]
  TILES --> CDN[(CDN: tiles, KTX2, search index)]
```

### 11.3 Frame order

1. Input sampled into a move/look vector (no per-event physics). 2. `EnvironmentState` snapshot derived (sun, light, wind) at most once per frame; heavy derivatives per minute of sim time. 3. Fixed 60 Hz update with accumulator for the active controller; render interpolates. 4. `tiles.update()` with the camera; collider tiles within ~150 m queued for worker BVH build. 5. Shadow camera snapped to texel steps around the player. 6. Draw. 7. Governor samples frame time.

### 11.4 Precision, depth, culling

- **Large-world:** local ENU frame around one origin (the region's `origin` in the manifest); float32 is expected to be adequate over ~10 km near the origin. This is an **assumption** (no source found; not tested) ([WS2-06]). Move the origin only at expansion boundaries.
- **Depth:** use `reversedDepthBuffer` (needs `EXT_clip_control`) or a tight near/far; avoid `logarithmicDepthBuffer`, which disables early-Z ([WS2-18]). Aerial far plane must still cover the city; verify on devices without the extension.
- **Culling/LOD:** tile-level frustum and screen-space-error culling by `3d-tiles-renderer`; per-tier `errorTarget` (T1 24, T2 16, T3 12 (assumed), T4 8) ([WS5-34]); instancing for trees/lamps; no per-building meshes.
- **Draw-call goal:** well under the tier budgets (150-1000). Per visible leaf = 4 draws, so 9-25 leaves = 36-100 plus sky/water/UI ([WS3] budget).

### 11.5 Materials and lighting inputs

A small shared material set (buildings with trim atlas + vertex colour AO, roads/terrain, foliage with wind sway, water, glass/emissive) reused across all tiles. Texture formats via KTX2 by device support (ASTC/ETC2 on mobile, BC7 on desktop) ([WS5-14]).

### 11.6 Post-processing

Default: tone mapping in the material shader (nearly free). Optional by tier: half-resolution N8AO (MIT unverified) on T3/T4, bloom for night lights on T3/T4 only. SSR, SSGI and the new r187 TSL nodes are WebGPU-oriented and Future ([WS2-13], [WS2-17]). HDR output (`HalfFloatType`) costs mobile bandwidth, so off on T1/T2.

### 11.7 Context loss

Handle `webglcontextlost`/`restored`; rebuild GPU resources from the tile cache; tested explicitly (mobile tabs get killed, [WS5-10]).

### 11.8 Beyond HSR: multi-region and city-wide (what is, and is not, free)

Review found that "add regions with no renderer change" overstated the design. What is true: the **pipeline, the tile grid, the manifest and the UI are region-agnostic** (a new neighbourhood is a build plus one manifest entry). What needs defined **runtime work** before a second region renders correctly (none of it is MVP):

1. **Frame strategy.** A single ENU origin is an _assumption_ good for about 10 km, and Bengaluru is roughly 40 x 30 km. Options: (a) one shared frame per "super-region" with camera-relative rebasing of the tile group when the camera crosses a threshold (shift the world root, not the tiles; physics and BVHs are local to the walk radius, so they re-origin cheaply); (b) a larger single frame with float64 on the CPU for tile transforms and float32 only on the GPU. Either must be spiked on the two-region case. The manifest `origin` is then a per-region _anchor_, not a separate world.
2. **One shared tile cache.** `TilesRenderer`'s LRU is per instance ([WS5-19]); N regions would multiply the tier cap. Use one shared `LRUCache` object across instances, or one tileset that references per-region external tilesets via `3d-tiles-tools merge` ([WS3-32]).
3. **Upper hierarchy levels** (L4-L6 in 10.1) so a city-wide aerial view loads proxies, not leaves.
4. **Detail transitions** between regions of different completeness use the same REPLACE + fade mechanism.

Until these are built, the honest statement is: _expansion adds data, not architecture, but the runtime needs the additions above._

### 11.9 Next.js integration (verified against bundled docs 16.5.3)

- The engine lives in a `"use client"` leaf loaded by `next/dynamic` with `ssr:false`, which is allowed only in Client Components ([WS6-01]).
- Turbopack bundles `new Worker(new URL(...))`; `wasm` module rules exist; whether Basis/meshopt/Draco decoders bundle correctly under Turbopack and the CSP is **unverified** and is spike item 6 ([WS6-08], [WS4-24]).
- No Cesium static-asset copy step is needed (Cesium dropped).

---

## 12. Flying Exploration Mode

### 12.1 Behaviour

Aerial camera rig in the local frame: orbit around a focus point, pan, tilt, zoom, free altitude change, preset viewpoints (top-down, oblique, low flyover), fly-to-place, pick a building/feature, and a **descend** gesture that lands the player into walking mode. The experience target is "a living 3D city, not a GIS viewer": atmosphere, haze and the shared sun state stay active in the air. **Cast shadows in the air are tier-dependent** (see 15.5): the sun _direction_ is always visible through per-face lighting and sky, but cast shadows from buildings onto streets are only guaranteed in walking mode and on T3/T4 in flight.

### 12.2 Controls

| Input            | Desktop                     | Touch                                                                                                                                              |
| ---------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Orbit / look     | left-drag                   | one-finger drag                                                                                                                                    |
| Pan              | right-drag or Shift+drag    | two-finger drag                                                                                                                                    |
| Zoom/altitude    | wheel; Q/E for altitude     | pinch **plus +/- altitude buttons** (WCAG 2.5.7 needs a non-drag alternative; pinch is also a multipoint gesture under 2.5.1) ([WS8-19], [WS5-35]) |
| Fly-to / presets | search, landmark list, keys | buttons                                                                                                                                            |
| Pick             | click                       | tap                                                                                                                                                |
| Descend          | button or key               | button                                                                                                                                             |

Touch targets >= 44 CSS px (24 px is the AA minimum) ([WS8-19]). `prefers-reduced-motion` disables camera easing and auto-fly ([WS8-25]).

### 12.3 Technical behaviour

- **Kinematic**, not physical: velocity damping and a clearance probe by BVH raycast against terrain/building tiles ([WS4-28]). No rigid-body solver.
- Altitude-dependent streaming: higher altitude raises screen-space error (coarser tiles), fewer visible leaves, cheaper shadows (none beyond near ground), denser haze. This is the main lever keeping aerial mode inside T1 budgets.
- **Picking:** raycast to a feature id, then show name/type from tile metadata or a per-tile sidecar JSON, with no network call ([WS6-18]).
- Aerial fidelity: LOD proxies with fade, aerial-perspective fog tinted by the sky horizon ([WS4-22]).

### 12.4 Transitions

Flight to walk: smooth descent to the target point, ground-snap by downward raycast on terrain BVH, cross-fade FOV and sky exposure over ~1.5 s (assumption), then enable pointer lock only after a user gesture ([WS8-24]). Walk to flight: ascend with easing. Both read the same `EnvironmentState`; only camera/controller state differs.

---

## 13. First-Person Walking Mode

### 13.1 Behaviour

Eye height 1.7 m; walk about 1.4 m/s, run about 3.5-5 m/s (design defaults, not cited); free look; stays grounded on terrain/roads; collides with buildings and static props; can walk sidewalks and roads (soft cues, not hard blocks, because kerb heights are unknown) ([WS4-31/33]). No jumping required for MVP.

### 13.2 Controls

|                | Desktop                                                                       | Touch                 |
| -------------- | ----------------------------------------------------------------------------- | --------------------- |
| Move           | WASD/arrows, Shift to run                                                     | left virtual joystick |
| Look           | mouse with Pointer Lock (Esc exits; drag-look fallback on `pointerlockerror`) | right-side drag       |
| Exit to flight | key/button                                                                    | button                |

Pointer Lock needs a user gesture and is unsupported on iOS Safari, Chrome for Android and Samsung Internet, so touch never depends on it ([WS8-24], [WS5-35]). No open-source real-city first-person project with pointer lock and a mobile joystick was found, so the touch controller is ours ([WS7-11], an absence-of-evidence note). Use `touch-action: none` on the canvas, `svh`/`dvh` units and `env(safe-area-inset-*)` for HUD padding ([WS5-36]). Head bob off by default; reduced-motion toggle follows the media query ([WS4-33]).

### 13.3 Controller

Capsule (radius 0.35 m, resolved in conflict C5) swept against the merged tile BVH, fixed 60 Hz step with accumulator and render interpolation, delta clamped to 0.1 s, substeps so that per-step displacement stays under radius/2 (about 0.08 m at 5 m/s, comfortably below) ([WS4-31]). Pattern from `three-mesh-bvh/example/characterMovement.js` (capsule + `Line3`, two-level `shapecast`, push-out when distance < radius, ground from the vertical correction) ([WS7-09], [WS4-27]). Known weak spots to test: stairs/ramps, jitter on slopes, thin walls. Step-up of 0.3 m via shapecast resolution or a knee-height "step probe" raycast ([WS4-31]).

### 13.4 Grounding

Downward raycast against the **terrain BVH only**. Buildings are flattened into the DSM, so terrain height under footprints is bare-earth or plinth height; do not trust DSM heights near trees ([WS4-32]).

### 13.5 Ground-level look (honest assessment)

No quality source for 1.7 m procedural-city rendering was found ([WS2-21], an assumption). Practice to test: baked vertex AO, trim-sheet facades, distance fog, one short-range PCF shadow, colour grading by time of day. The Streets GL and Roadarium reception notes say realistic OSM scenes are praised for light and criticised for flat buildings, slow loading and trees blocking lanes ([WS8-16]), so tune canopy width near roads.

---

## 14. Physics and Collision Architecture

### 14.1 Where physics is required

| Need                                                         | Mechanism                                    | Rapier?          |
| ------------------------------------------------------------ | -------------------------------------------- | ---------------- |
| Walking: capsule vs static buildings/terrain                 | custom capsule + BVH shapecast               | No               |
| Flying                                                       | kinematic camera rig + BVH raycast clearance | No               |
| Wind, water, weather, vegetation                             | shader/CPU functions of `EnvironmentState`   | No               |
| Picking                                                      | BVH/tile raycast                             | No               |
| Future: vehicles, doors, tumbling props, many dynamic bodies | rigid-body solver                            | **Yes (Future)** |

([WS4-28/29]). A kinematic capsule is enough for the player; parked cars and walls are static BVH.

### 14.2 Collision data per tile

**Decision (review I6):** the pipeline emits a separate quantised, position-and-index-only **collision sidecar per leaf** (`collision/L/x/y.bin`; merged buildings + terrain; estimated 40-100 KB, an assumption), fetched only for leaves within ~150 m and not part of the first view or the 150-300 KB render-tile budget. The BVH is built **in a worker** and transferred as a serialised buffer (the library's worker utilities are unverified here). This avoids keeping render geometry on the CPU. T5 therefore outputs collision sidecars too. Live colliders only within ~150 m of the player (about 1-4 leaf tiles; 9 tiles is the hard cap), disposed on tile unload. Memory is an estimate of about 1-3 MB per leaf for 12-25k collision triangles plus BVH nodes (not measured; the earlier "~100k triangles" figure was inconsistent with the leaf budget) ([WS4-30], [WS5-29]; conflict C6).

### 14.3 Fallback trigger for Rapier

Run a Rapier `KinematicCharacterController` spike only if the capsule spike shows tunnelling/jitter on stairs, slopes or thin walls that substeps and clamping cannot fix within 3 days, **or** the controller costs more than 1 ms per frame on the target phone. Adopt Rapier only if init is under 300 ms and the client chunk is under 1.5 MB gzip (thresholds are engineering goals, not measured) ([WS4] recommendation). Rapier facts for that decision: `@dimforge/rapier3d` 0.21.0, Apache-2.0, 5.0 MB unpacked (registry metadata, re-confirmed) with a 3.08 MB wasm (from the unpkg file listing, not the registry, so single-source); the `-compat` package embeds base64 wasm (15 MB unpacked); the docs recommend async import and the compat package for bundlers that handle wasm poorly; behaviour under Turbopack is untested ([WS4-23/24]). Its character controller needs trimesh colliders in WASM memory, duplicating the BVH geometry ([WS4-26]).

### 14.4 Determinism

Rapier JS is documented cross-platform deterministic for the same version and setup order ([WS4-25]). Determinism is irrelevant until multiplayer/replays, which are out of scope.

---

## 15. Environmental Simulation Architecture

### 15.1 Honesty about "physics accurate"

| Level                        | Meaning                                  | Where it applies here                                                |
| ---------------------------- | ---------------------------------------- | -------------------------------------------------------------------- |
| **Computationally accurate** | solves the real equations                | Sun/moon position, day length, shadow direction (ephemeris)          |
| **Physically plausible**     | follows real behaviour with cheap models | Sky colour, atmosphere, fog, lake reflection and waves, wet surfaces |
| **Faked**                    | an art-directed shader                   | Wind sway, rain streaks, street lights, clouds                       |

Avoid expensive simulation where a shader or analytic model gives an equal visual result (user rule). Classification table of every effect:

| Effect                                      | Class                          | Method                                | Cost       | MVP             |
| ------------------------------------------- | ------------------------------ | ------------------------------------- | ---------- | --------------- |
| Sun/moon position, phase, rise/set          | accurate                       | SunCalc                               | negligible | yes             |
| Day length, noon altitude, shadow direction | accurate                       | ephemeris                             | negligible | yes             |
| Sky colour                                  | plausible                      | Preetham/LUT analytic sky             | low GPU    | yes             |
| Sun shadow                                  | plausible                      | one PCF map + baked AO                | medium     | yes             |
| Stars, moon                                 | plausible (positions accurate) | points cloud, sprite                  | low        | yes             |
| Street/window lights                        | faked                          | emissive + glow sprites               | low        | yes             |
| Wind sway                                   | faked                          | vertex shader, global vector          | low        | yes             |
| Lake waves/reflection                       | plausible                      | scrolling normals, Fresnel, sky probe | low        | yes             |
| Rain, wet surfaces                          | faked                          | instanced streaks, roughness uniform  | low-medium | yes             |
| Fog/haze                                    | plausible                      | exp2 + sky tint                       | low        | yes             |
| Clouds                                      | faked                          | billboards or sky layer               | low        | yes             |
| Volumetric clouds, FFT water, SSR           | accurate/plausible             | raymarch, FFT                         | high       | **no (Future)** |
| Seasonal weather                            | plausible                      | climatological presets                | none       | yes             |

([WS4] table.)

### 15.2 EnvironmentState (shared by both modes)

**Stored** (changes on user input or the clock): `instantUTC` (ms), `timeScale`, `season` override, `weatherPreset`/weights, `windDir` (rad), `windSpeed` (m/s), `rainIntensity` 0-1, `cloudCover` 0-1, `fogDensity`, `waterRoughness`.
**Derived each frame:** `sunDir`, `moonDir`, `sunAltitude`, light colour/intensity, exposure, gust phase, wetness easing.
**Derived per minute of sim time (or on date change):** sunrise/sunset/twilight, moon phase, day length, sky probe, season blend.
Both modes read one **immutable per-frame snapshot**; there are no mode-specific fields, so switching modes loses nothing. Physics and camera state are per mode ([WS4-34]). Zustand holds only the stored fields and slow derivations (<= 4 Hz while scrubbing); per-frame derivations live in the engine ([WS6-16]).

### 15.3 Update pipeline

```mermaid
flowchart LR
  USER[User: time dial, date, season, weather] --> S[(Stored env slice)]
  CLOCK[Browser clock / timeScale] --> S
  S --> SNAP[Per-frame snapshot]
  SNAP --> SUN[SunCalc: sunDir, altitude]
  SUN --> LIGHT[Sun colour/intensity, hemisphere, exposure curve]
  SUN --> SKY[Analytic sky + sky probe]
  SNAP --> WIND[Wind uniforms: dir, speed, gust]
  SNAP --> WX[Rain/fog/clouds/wetness]
  LIGHT --> RENDER[Render]
  SKY --> RENDER
  WIND --> RENDER
  WX --> RENDER
```

### 15.4 Day/night

Drive sun colour/intensity, hemisphere light, exposure and sky probe from sun altitude via a small keyframed curve (values tuned against photos; ASSUMPTION). Between altitude -6° and 0° blend to a night preset. Stars: ~5k-star points cloud with opacity by sun altitude and rotation from sidereal angle (catalogue licence unverified; use an authored list if HYG is incompatible); moon: textured sprite, phase from SunCalc ([WS4-13/14]). Street lights and windows are **not real lights**: emissive materials plus instanced additive glow, switch-on fade below about -2° sun altitude with a per-building random threshold; a 0-4 `PointLight` budget is reserved for the player ([WS4-15]).

### 15.5 Shadows

**Which tiers show cast shadows where:** T1 none in either mode (sun direction still shows via lit/unlit faces and the sky); T2 one 1024 PCF map around the player in walk mode only; T3 a 2048 map around the player plus a coarse (e.g. 1024 over a few hundred metres under the camera) aerial map; T4 CSM in both modes. The "shadows flip south in May-Aug" test in P3 is therefore run in walk mode and on T3/T4 aerial, not on T1. This is a deliberate quality-versus-cost trade, and the aerial-shadow design is an assumption to measure.

One 2048 PCF sun shadow following the player in walk mode (1024 on T2, none on T1), shadow camera snapped to texel steps, sun elevation capped so low-sun shadows do not stretch; baked **ambient occlusion only** on buildings (directional sun shading cannot be baked because the user scrubs time and date; it is computed live by the light); CSM only on T4 ([WS4-12], [WS2-14], [WS5-34]). The `CSM` add-on is the WebGL path; `CSMShadowNode` is WebGPU-only ([WS2-14]). The "+50% frame time" figure for CSM is a forum anecdote.

---

## 16. Sun, Time and Seasonal Modelling

### 16.1 Time semantics (decision needed)

The canonical state is **one UTC instant**. The sun is computed from that instant and the fixed site lat/lon, so it is time-zone independent. By default the clock shows the **browser-local time**, with a permanent secondary label such as "Bengaluru 19:30 IST, night" ([WS4-05]).

The requirement "default to the user's browser-local time" is ambiguous when the visitor is not in IST. A viewer in London at 14:00 sees **night** in Bengaluru under "same instant". Two buttons resolve it: **"Bengaluru now"** (same instant) and **"Same time of day here"** (maps local wall-clock to IST wall-clock). **Recommended default: same instant**, because it is the real Bengaluru at this moment; until U4 is answered the **primary label is Bengaluru time** (e.g. "Bengaluru 19:30 IST, night") with the viewer's local time secondary, so a London user is never shown a local-time label over a night scene without explanation (section 31, decision U4).

### 16.2 Sun maths at 12.91°N (derived, to be verified in unit tests against SunCalc and timeanddate)

| Date    | Day length (timeanddate)                                   | Noon sun altitude (derived)      |
| ------- | ---------------------------------------------------------- | -------------------------------- |
| 21 Dec  | 11 h 22 m (sunrise 06:36, sunset 17:58)                    | about 53.7°                      |
| Equinox | about 12 h                                                 | about 77.1°                      |
| 21 Jun  | 12 h 53 m (sunrise 05:54, sunset 18:48; bearings 66°/294°) | about 79.5°, sun north of zenith |

The sun passes through the zenith on about 24-25 April and about 19 August (derived by the fact-checker from sin λ = sin 12.91° / sin 23.44°, not from a published source). From May to August noon shadows fall **south**; this must emerge from the ephemeris, not be hard-coded. Twilight at this latitude is short (about 20-25 min civil, from memory, unverified) ([WS4-06/07]). Test oracle: SunCalc against timeanddate day-length values; do not scrape them.

### 16.3 Seasons

Astronomy gives the sun path; climate gives the weather defaults. Sources disagree on season month boundaries and the IMD primary page could not be read ([WS4-08], [WS8-09]). **Four presets, labelled approximate:**

| Preset               | Months  | Defaults (sources)                                                                                                    |
| -------------------- | ------- | --------------------------------------------------------------------------------------------------------------------- |
| Winter               | Dec-Feb | clear to partly cloudy; Dec daylight 11.4 h; Feb ~40% overcast ([WS8-10])                                             |
| Pre-monsoon / summer | Mar-May | hottest, Apr max 34.1 °C; sunniest (Mar 271 h); haze tint is an assumption ([WS4-09], [WS8-11])                       |
| SW monsoon           | Jun-Sep | 88-93% overcast; wet days peak Aug-Sep; Sep rain 208 mm                                                               |
| Post-monsoon / NE    | Oct-Nov | Oct is wetter (186 mm) than Jun/Jul; the NE-monsoon influence is the agent's inference, not a source claim ([WS4-09]) |

Seasons change only sun path and weather defaults in the MVP; there is no seasonal foliage or bloom change (Future; the Tabebuia winter bloom colour in WS8 is unused until then). Weather presets are overridable by the user at any time. A "Now" control resets to browser time and the real date; the season preset defaults from the date.

---

## 17. Water, Wind, Weather and Atmospheric Effects

| Topic                     | MVP technique                                                                                                                                                                                                                                              | Future                                                                                                                | Notes                                                 |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| **Sky/atmosphere**        | Analytic sky (three.js `Sky`, Preetham; `turbidity` is deprecated at r188, scale `mieCoefficient` instead) driving sun colour, hemisphere light, low-res sky probe re-rendered at most every few sim-minutes                                               | `@takram/three-atmosphere` (MIT, Beta, heavy postprocessing) once stable; precomputed Bruneton LUTs as EXR for mobile | [WS4-11], [WS7-03], [WS2-16]                          |
| **Clouds**                | A few billboards or a sky-shader layer; coverage from `cloudCover`                                                                                                                                                                                         | Raymarched volumetric clouds (takram clouds are "not a lightweight effect"; reported iPhone 13 Low preset 36-53 fps)  | [WS2-16]                                              |
| **Fog/haze**              | exp2 fog tinted by horizon colour, distance sky blend as cheap aerial perspective; monsoon = higher density, lower sun intensity                                                                                                                           |                                                                                                                       | [WS4-22]                                              |
| **Wind**                  | One global vector (`uWindDir`, `uWindSpeed`, `uGust`, `uTime`); Crysis-style vertex bending (main bend by height, detail via vertex colour phases, triangle waves); apply wind after the instance matrix and enlarge/disable frustum culling for instances |                                                                                                                       | [WS4-16..18]                                          |
| **Lake water**            | Scrolling normal maps (~15 waves at 256²), Fresnel, sky-probe reflection; wave amplitude and scroll follow wind; optional 3-4 Gerstner waves (steepness sum <= 1; fade waves shorter than 2x mesh edge)                                                    | Planar reflection on T4 (about one extra pass); FFT/SSR rejected for mobile                                           | [WS4-19/20], [WS2-15]                                 |
| **Rain**                  | Instanced quad streaks with capsule SDF, wet-surface roughness uniform that rises early, ripple normal at heavy rain                                                                                                                                       |                                                                                                                       | [WS4-21] (source quality: UNVERIFIED third-party doc) |
| **Day/night lights**      | see 15.4                                                                                                                                                                                                                                                   |                                                                                                                       | [WS4-15]                                              |
| **Shadows**               | see 15.5                                                                                                                                                                                                                                                   | CSM, tile shadows                                                                                                     | [WS2-14]                                              |
| **Reflections elsewhere** | Sky-probe on glass/wet roads                                                                                                                                                                                                                               | SSR on WebGPU tier                                                                                                    |                                                       |

**Mobile cost caution.** No measured mobile numbers exist for water, AO, shadows or clouds ([WS2-15/17] marked UNVERIFIED); the quality ladder in section 22 gates each effect, and the benchmark harness measures them.

---

## 18. Frontend Architecture: Next.js

### 18.1 Server/client split (consistent with `.github/` rules)

| Piece                      | Kind                    | Notes                                                                                                                                                                                                                             |
| -------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/` landing + spawn picker | Server Component        | static poster (LCP element, <= ~60 KB AVIF/WebP, aspect ratio reserved), search/landmark list, "Explore"                                                                                                                          |
| `/explore`                 | Server Component page   | awaits `searchParams`, validates with zod, **clamps to the manifest coverage polygon**, reads the manifest through a server-only DAL, passes **serialisable props** to the client loader (no `NEXT_PUBLIC_` needed) ([WS6-03/04]) |
| Engine loader              | `"use client"`          | `next/dynamic(..., { ssr:false })` for the Three.js leaf; on T1 start only after the user taps "Explore" ([WS5-32])                                                                                                               |
| Engine leaf                | client-only, imperative | loop, tiles, controls, workers; may not import `server-only` modules                                                                                                                                                              |
| HUD/UI                     | client components       | time dial, season, weather, mode switch, credits                                                                                                                                                                                  |

`next/dynamic` supplies its own Suspense boundary when `ssr:false` is used ([WS6-01]). Each data route has `loading.tsx` and `error.tsx`; unknown regions go to `not-found.tsx` ([WS6-02]).

### 18.2 Routes

`/` (landing/spawn) and `/explore?region&lat&lng&h&t&s&w&m` (position, heading, `t` = **UTC instant** as ISO-8601 or epoch seconds, `s` = season preset override, `w` = weather preset, mode); `t` is omitted for "now" so a fresh link follows the live clock. Share links carry the same parameters. URL state is written with `history.replaceState` at most every 1 s and on idle, never per frame ([WS6-16]). Parameters are parsed, clamped and never used for redirects (open-redirect rule in `security.instructions.md`).

### 18.3 Module layout (follows the repo's feature-first rules)

```
src/app/            page.tsx, explore/{page,loading,error}.tsx, not-found.tsx
src/features/atlas/
  api.ts            server-only manifest DAL
  schemas.ts        zod: manifest, search params, spawn list, search index
  url-state.ts
  components/       explore-shell, engine-loader (client), spawn-picker, hud, credits
  engine/           client-only Three.js leaf: tiles, controls, env, workers
  store/            Zustand slices
src/features/places/ (Future) search API client
src/lib/            env.ts, constants.ts, logger.ts, api/client.ts (created on first need)
```

No top-level `src/hooks` or `src/types` ([WS6-31]).

### 18.4 State management (Zustand 5)

| Slice         | Contents                                          | Update rate                   |
| ------------- | ------------------------------------------------- | ----------------------------- |
| `session`     | mode (fly/walk), region id, quality tier          | user action                   |
| `environment` | time, date, season, weather preset                | <= 4 Hz while scrubbing       |
| `selection`   | picked feature id, hover id                       | <= 10 Hz                      |
| `ui`          | panels, toasts, loading phase, pointer-lock state | user action                   |
| `hud`         | rounded lat/lng/heading/fps                       | 4-10 Hz, pushed by the engine |

Camera pose, input state, tile LRU, physics and per-frame derivations stay in engine-owned objects and refs. Rules from the R3F pitfalls page: no `setState` in `useFrame`/pointer-move, read fast state with `store.getState()`, subscribe for transient updates, reuse vectors, toggle `visible` instead of mounting/unmounting ([WS6-14/15]). Persist only quality, units and invertY in `localStorage`. The persist/SSR-hydration guidance could not be fetched (404), so `skipHydration` handling is **unverified** and must be checked against the Zustand docs at implementation time.

### 18.5 Configuration and secrets

`src/lib/env.ts` is the only reader of `process.env`. MVP has no secrets: tiles are self-hosted, search is client-side. The non-secret, per-deployment manifest URL (`MANIFEST_URL`, server-only) still goes through `env.ts` and `.env.sample`. HUD colour tokens live in `src/app/globals.css` under `@theme`, per the repo rules; the 3D scene palette is separate and sits in engine constants. The tile base URL is public and travels as a prop. A future geocoder key would be called only from a route handler or FastAPI with an exact-host allowlist ([WS6-24]).

### 18.6 Manifest contract (types only)

`manifest.json`: `schemaVersion`; `regions[]` each with `id`, `name`, `status`, `bounds`/coverage polygon, `origin` (lon, lat, height for the ENU frame), `tilesetUrl`, `buildId`, `searchIndexUrl`, `spawnPointsUrl`, `defaultTimeOfDay`, `bytes`; `attributions[]` (OSM/ODbL, Overture, Copernicus, others as required, section 25); `generatedAt`. The client validates with zod and ignores unknown fields; adding a neighbourhood publishes a build and appends a region entry, with **no client change** ([WS6-28]). Search index: array of `{id, name, kind, lon, lat}` per region plus a version; spawn list: `{id, label, lon, lat, heading, kind}` ([WS6-32]).

### 18.7 Security headers and CSP

Needs: `script-src` with `'wasm-unsafe-eval'` for WASM decoders (narrower than `'unsafe-eval'`); `worker-src 'self' blob:` (the `blob:` need is an assumption); `connect-src`/`img-src` include the tile origin and `blob:` ([WS6-23]). Nonce-based CSP requires dynamic rendering because static pages are built without request headers ([WS6-06]). **Open decision (C8), refined by review:** Next injects inline bootstrap scripts, so a _static_ CSP for `/` cannot be both strict and nonce-free without hashes or `'unsafe-inline'` (from knowledge, unverified; check the bundled CSP guide). Simplest coherent choice: **nonce-based CSP for all routes via `src/proxy.ts`** (both pages dynamic, assets and tiles still CDN-cached); the alternative is a hash-based CSP on `/` or accepting `'unsafe-inline'` explicitly. Decide in P0 spike (f). Also `Permissions-Policy: geolocation=(self)`, `Referrer-Policy`, `nosniff`, HSTS. Geolocation is requested only on a user tap, with a pre-prompt, and coordinates never leave the device ([WS8-21], [WS6-25]).

---

## 19. Backend Architecture: FastAPI

### 19.1 MVP: no backend call

Every MVP read can be a static artefact: tiles and tileset; picking via feature ids in tile metadata; POI search as a per-region JSON index searched on the client (lazy-loaded `fuse.js` is a pattern in the bundled Next docs); spawn points as a precomputed list ("near me" picks the nearest spawn client-side); building info from tile metadata or a per-tile sidecar ([WS6-18]).

### 19.2 When FastAPI becomes useful

User state: saved places, feature flags, analytics ingest, a geocoder proxy, per-building details too large for tiles. The backend template ([WS6-17]) already provides: `/api/v1` mounting, `APIResponse` envelope `{status, message, data}`, URLs never ending in a path parameter, `page_size <= 100`, `X-Request-ID` middleware, explicit CORS, Redis-backed rate limits; it has no PostGIS or Shapely dependency.

### 19.3 Minimum Future API (follows the conventions)

| Method + path                                  | Purpose              |
| ---------------------------------------------- | -------------------- |
| `GET /api/v1/places/search?q&bbox&page_size`   | geocode / POI search |
| `GET /api/v1/regions/{region_id}/spawn-points` | curated spawn list   |
| `GET /api/v1/buildings/{building_id}/details`  | rich info            |
| `GET /api/v1/feature-flags`                    | flags                |
| `POST /api/v1/telemetry/events`                | opt-in telemetry     |

The frontend reaches them only through server-only `src/lib/api/client.ts` (timeout, zod-validated `data`, request id forwarded); raw browser calls to FastAPI are not allowed by the repo's rules ([WS6-19]). Request ids join frontend and backend logs on `req` ([WS6-30]).

### 19.4 Scalability and background work

No queue at MVP (builds are offline, the API is read-only); revisit with user-generated content or on-demand ingestion ([WS6-29]). Rate limiting is unnecessary while tiles are static; Cloudflare WAF rules are available on the custom domain; the Redis-backed limiter applies when FastAPI goes live ([WS6-26]). Kill criterion for static-first: p95 manifest + first-tile time above 3 s on a 4G profile from Bengaluru, **or** per-building info not fitting in tile metadata at under about 20% of tile bytes, **or** legal review requiring India-resident dynamic serving ([WS6] recommendation).

---

## 20. Spatial Data Storage and Indexing

| Option                                        | HSR / latency        | City-wide                                          | Ops / cost                                           | Query fit                           | Verdict                                                                      |
| --------------------------------------------- | -------------------- | -------------------------------------------------- | ---------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------- |
| **Static pre-generated tiles + JSON indexes** | few MB; CDN GET      | tens-hundreds of MB per layer; per-tile GET        | none beyond object storage                           | bbox by tile; picking by feature id | **MVP** ([WS6-09])                                                           |
| In-memory STRtree (Shapely 2.2)               | RAM, ms              | ~1-2M geometries in RAM (assumed); immutable index | a process holds data                                 | bbox, nearest, dwithin              | **Build-time use** for spawn snapping, search prep                           |
| SQLite + SpatiaLite                           | single file          | fine read-only                                     | SpatiaLite 5.1.0 (MPL/GPL/LGPL, check)               | SQL                                 | Not needed                                                                   |
| PostgreSQL + PostGIS                          | overkill             | scales                                             | server, backups, migrations; template has no PostGIS | all + writes                        | **Future**, when writes/user data/dynamic queries appear (facts UNVERIFIED)  |
| FlatGeobuf                                    | static, R-tree index | range reads, many round trips                      | Range needs CORS preflight                           | bbox only                           | Only if the search index outgrows JSON                                       |
| PMTiles                                       | single archive       | strong for tile pyramids                           | read-only; whole-file rewrite                        | tile fetch, not nearest             | Same; 3TZ/PMTiles plugin needs a service worker for range caching ([WS5-20]) |
| GeoParquet + DuckDB                           | offline engine       | good                                               | build-time                                           | joins, analytics                    | **Build pipeline** ([WS6-20])                                                |

**Recommendation:** build with GeoParquet + DuckDB/Shapely offline; publish static tiles and per-region indexes; keep nothing spatial on a server. City-wide, one search index per neighbourhood keeps JSON small. Migration path: add PostGIS behind FastAPI as a **new read path** when dynamic queries arrive; static tiles remain. No size or latency has been measured. Assumed city scale (1-2M buildings) is a stated assumption.

**Query types and where each is served:** click picking (client raycast, feature id); POI search (client, per-region index); nearest-walkable-spawn (precomputed list, client nearest); bbox (tile grid).

---

## 21. Asset Pipeline and Storage

### 21.1 Asset classes

| Asset                              | Format                                                       | Where                        |
| ---------------------------------- | ------------------------------------------------------------ | ---------------------------- |
| Tiles                              | GLB (meshopt) in 3D Tiles 1.1                                | `tiles/<region>/<build-id>/` |
| Atlases                            | KTX2 (UASTC normal/ORM, ETC1S albedo)                        | global, versioned            |
| Decoders                           | meshopt wasm, Basis transcoder (527 kB wasm), optional Draco | app bundle, lazy, in workers |
| Search index, spawn list, sidecars | JSON, pre-compressed (brotli) at build                       | next to the tileset          |
| Props/vehicles                     | GLB with instancing records                                  | global assets                |
| HDR/sky LUTs (optional)            | EXR/KTX2                                                     | global                       |

### 21.2 Hosting comparison (sizes and prices as stated on provider pages on 2026-12-17; check again before committing)

| Option                            | Egress / limits                                                                                                                                                       | Fit                                                                                                                       | Evidence       |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------- |
| **Cloudflare R2 + custom domain** | Egress free; free tier 10 GB, 1M Class A / 10M Class B ops per month; $0.0185/GB-month from 2027-01-01; Range implemented; per-bucket CORS; Bangalore in the PoP list | **Best for tiles**; GLB needs a "Cache Everything" rule on the custom domain; `r2.dev` is non-production and rate-limited | [WS6-11/12/21] |
| Cloudflare Pages                  | 25 MiB/file, 20,000 files (Free)                                                                                                                                      | app shell only                                                                                                            | [WS6]          |
| Vercel Hobby                      | 100 GB transfer, 1M CDN requests; CLI source upload cap 100 MB                                                                                                        | app only; commercial-use rule unverified                                                                                  | [WS6]          |
| Netlify Free                      | credit-based; ~15 GB by the agent's arithmetic                                                                                                                        | weak for tiles                                                                                                            | [WS6]          |
| S3 + CloudFront                   | India: first 1 TB free then $0.109/GB; 10M requests free; India PoPs unverified                                                                                       | viable                                                                                                                    | [WS6]          |
| Hetzner VPS                       | from EUR 5.49/month; Singapore is the only Asian region                                                                                                               | distant origin, own ops                                                                                                   | [WS6]          |

**Update after U2 + U6 (2026-12-17): free tier only, and everything sits in this repo and website.** Consequences: (a) the **default hosting target is the website's own deployment**, with the HSR tile set (about 12-25 MB, section 10.2) served from the same origin; R2 or another CDN stays an optional later move once traffic or tile size outgrows the host's free limits, not a MVP dependency; (b) the manifest, tiles, search index, spawn list and the ODbL data offer are plain static files in the repo (e.g. `public/atlas/<build-id>/`), which also gives the ODbL "offer the derived database" obligation a trivial home; (c) CORS and the separate tile origin in 18.7 and 25.8 disappear (same-origin), so `connect-src 'self'` suffices; (d) **repo-size discipline**: immutable build directories grow git history by the full tile set per rebuild, so commit only released builds, prefer Git LFS or release assets if history grows past a few hundred MB (assumption, not measured), and keep the HSR set under ~25 MB; (e) host free-tier limits must be re-read for the chosen host before launch (Vercel Hobby: 100 GB transfer/month and personal, non-commercial use only per its public plan, which matches U1 but is unverified here; Cloudflare Pages: 25 MiB per file). The earlier concern stands in modified form: Next serves `public/` with `Cache-Control: public, max-age=0` by default, so add a `headers()` rule for the tile path in `next.config.ts` to set `public, max-age=31536000, immutable` for build-id directories (Next's `headers` config exists, but that it overrides static `public/` responses is **not verified**; test in spike (f)). **Original analysis:** do not put tiles in `public/` without that override: Next serves `public/` with `Cache-Control: public, max-age=0`; only hashed `/_next/static` is immutable ([WS6-07]). Cloudflare does not compress `application/octet-stream`/`model/gltf-binary` (GLBs are already compressed); it compresses JSON/JS/wasm, so pre-compress `tileset.json`, manifest and indexes at build ([WS6-10]). Edge compression with range requests is unverified. **Data-localisation and privacy law are unresolved legal items** ([WS6-22], section 25).

### 21.3 Cache and versioning

Immutable build directories with `max-age=31536000, immutable`; manifest short TTL; rollback = repoint the manifest; tile hashes in the manifest for integrity (assumption).

### 21.4 Build pipeline as an asset pipeline

One command regenerates HSR (`make`/`just`); CI checks: earcut `deviation()` = 0; zero invalid geometries; per-tile triangle and byte budgets; every tile GLB loads in a headless three.js loader; tileset bounding volumes contain content; a 3D Tiles validator (unverified); a golden-image render of three fixed cameras; report (not fail) the share of buildings with the `prior` height flag, and turn it into a gate only after the P0 audit sets a realistic threshold; the originally proposed 0.5% limit would fail every build given thin OSM heights ([WS3-31], review I14).

---

## 22. Performance and Memory Optimization

Performance is a core requirement, not a polish step. **Every number below is an engineering target (an assumption) to be measured, not a result**; anchors: forum rule of thumb "<1k draw calls, ~<2M triangles, ~2k textures" ([WS5-17]); Core Web Vitals ([WS5-31]); KTX2 GPU-memory savings ([WS5-11]); three minimal scene 134 KB gzip ([WS2-03]).

### 22.1 Device tiers and budgets

| Metric                                             | T1 (out of scope, reference only)                                 | T2 mid mobile / tablet   | T3 iGPU laptop                       | T4 desktop   |
| -------------------------------------------------- | ----------------------------------------------------------------- | ------------------------ | ------------------------------------ | ------------ |
| Example class                                      | Mali-G57-class, 4 GB (e.g. Galaxy A07 class, unverified GPU list) | mid Android, iPhone/iPad | Intel UHD/Iris Xe, AMD Vega, Apple M | discrete GPU |
| fps p50 / p5 floor                                 | 30 / 24                                                           | 30-60 / 30               | 60 / 45                              | 60 / 55      |
| Frame time p95                                     | <= 40 ms                                                          | <= 33 ms                 | <= 20 ms                             | <= 18 ms     |
| Visible triangles                                  | 0.4M                                                              | 1M                       | 2M                                   | 4M           |
| Draw calls                                         | 150                                                               | 300                      | 600                                  | 1000         |
| Texture GPU memory                                 | 64 MB                                                             | 128 MB                   | 256 MB                               | 512 MB       |
| Geometry memory                                    | 32 MB                                                             | 64 MB                    | 128 MB                               | 256 MB       |
| Total GPU estimate                                 | 200 MB                                                            | 350 MB                   | 700 MB                               | 1.2 GB       |
| JS heap                                            | 120 MB                                                            | 220 MB                   | 400 MB                               | 600 MB       |
| Tile LRU max (min = 75%)                           | 96 MB                                                             | 160 MB                   | 320 MB                               | 512 MB       |
| DPR cap / max pixels                               | 1.0-1.25 / 1.0 MP                                                 | 1.5-2 / 2.0 MP           | 1.5-2 / 3.7 MP                       | 2 / 8.3 MP   |
| Initial JS (gzip)                                  | <= 350 KB                                                         | <= 350 KB                | <= 450 KB                            | <= 450 KB    |
| First-view bytes (page + first tiles)              | <= 3 MB                                                           | <= 4 MB                  | <= 8 MB                              | <= 12 MB     |
| Time to first 3D scene, throttled Fast 4G + 4x CPU | <= 6 s                                                            | <= 5 s                   | <= 3 s                               | <= 2 s       |
| Tile latency p95 (request to visible)              | <= 1.2 s                                                          | <= 800 ms                | <= 500 ms                            | <= 400 ms    |
| Soft per-session network budget                    | 40 MB                                                             | 80 MB                    | 200 MB                               | 300 MB       |

([WS5] budget table.) **Reconciliations:** T1 caps visible leaves at ~16 (view distance + `errorTarget` 24; proxy tiles beyond) so 16 leaves x 25k = 0.4M, equal to the T1 limit, hence either cap T1 at ~14 leaves or cap T1 leaf triangles at ~22k (what the tile LRU byte cap counts, CPU or GPU bytes, is also unchecked: the LRU caps 96/160/320/512 MB sit below the texture + geometry budgets, so confirm in the spike); T1's first view is proxy + terrain only (< 1 MB) with the atlas and leaves arriving after first paint, because atlas 1-3 MB + nine leaves at 150-300 KB would otherwise break the 3 MB goal (conflicts C3, C4). **Update after user decision U3 (2026-12-17):** T1 is **out of scope** (the target is standard 2026 phones and laptops, not very old hardware such as aging hospital PCs). The T1 column and its reconciliations are kept as the _below-floor_ reference only; tiers T2-T4 are the supported set. Devices that fail the runtime benchmark below T2 get the poster + 2D map fallback, not a degraded 3D mode. **Former kill criterion for T1 (now informational):** on a real T1 phone (Mali-G57 class, 4 GB), if the HSR scene cannot hold 30 fps at DPR <= 1.25 with the tile cache <= 96 MB for 10 minutes of flight without a tab reload, drop the T1 target to a poster plus a 2D map fallback ([WS5] recommendation).

### 22.2 Why these tiers (market context)

India mobile OS share: Android 94.75%, iOS 5.2% (Nov 2026); vendors Vivo 21.7%, Oppo 15.97%, Xiaomi 14.62%, Samsung 12.12% ([WS5-01]). Counterpoint: Q3 2026 India shipments down 20%; sub-INR-20,000 down 47%; MediaTek 45% of chipsets; the installed base remains low-end heavy (inference) ([WS5-02]). India PC market Q3 2026 about 4.4-4.5M units, GPU mix unverified ([WS5-04]). Android low/mid devices are the main target, not iPhones.

### 22.3 Network

Opensignal (secondary, July-Sept 2026): overall download Jio 115.4, Airtel 63.6, Vi 26.9, BSNL 10.5 Mbps; 5G availability Airtel 71.1%, Jio 70.8%, Vi 43.6%, BSNL 2.6%; Airtel and Vi users spend most of their time off 5G. Ookla jitter p90 72 ms (secondary, unverified); no mobile latency median found ([WS5-21..23]). **Design for the 10-25 Mbps tail, not Jio 5G.** Brotli on JSON; HTTP/2/3 on the CDN; hashed immutable URLs; service-worker Cache API; no prefetch on save-data/3G ([WS5-26]).

### 22.4 Bounded memory (never load the whole city)

Tile LRU byte caps by tier, `minBytes` = 75% of max; dispose geometry/materials/textures on eviction; one shared atlas pool, no per-tile unique materials; dispose BVH/colliders on unload; one `KTX2Loader`; handle context loss. Leak gate: after a fly-away-and-back loop `renderer.info.memory.geometries/textures` return to baseline; heap and `renderer.info` slope <= 1 MB/min over a 10-minute loop (thresholds are assumptions) ([WS5-37]). iOS Safari has no published per-tab memory limit; reports of reloads at ~300 MB GPU memory suggest keeping T2 total GPU <= 350 MB (assumption) ([WS5-09]).

### 22.5 Workers and threads

Note that `GLTFLoader` parsing of a tile stays on the main thread (only Basis/Draco decode already run in workers), so tile arrival can cause frame jank; cap `parseQueue.maxJobs` and consider a parse worker later ([WS5-29]). Move off the main thread: Basis/Draco/meshopt decode (already workers for Basis and Draco), BVH generation, collider build. Keep rendering on the main thread for MVP: OffscreenCanvas is Baseline since March 2023 (caniuse 96.94%), but WebGL-in-worker on iOS is unverified ([WS5-27]). **No SharedArrayBuffer and no COOP/COEP in production** (breaks third-party tiles/fonts/analytics); enable them only on a staging/CI host to use `performance.measureUserAgentSpecificMemory()` ([WS5-28/40]).

### 22.6 Adaptive quality

Own governor (the drei `PerformanceMonitor` pattern: 250 ms sampling, 10 samples, steps of 0.1, fallback after flip-flops): step **DPR first** (min 0.6 of native), then shadows, AO, water, foliage density, view distance and LOD bias (`errorTarget` up). Downgrade after 1 s of p95 over budget; upgrade only after 10 s of headroom, one step per 10 s, lock after 3 flip-flops (thresholds are assumptions) ([WS5-33]).

| Tier | Quality ladder (design)                                                                 |
| ---- | --------------------------------------------------------------------------------------- |
| T1   | (out of scope after U3: poster + 2D map fallback instead)                               |
| T2   | one 1024 PCF shadow around the player, errorTarget 16                                   |
| T3   | + half-res AO, 2048 shadow around the player, coarse aerial shadow map under the camera |
| T4   | + CSM, planar water reflection, errorTarget 8                                           |

Battery saver is a **user toggle** (30 fps, DPR 1), because `navigator.getBattery` is Chromium-only (unverified here). Thermal: the Compute Pressure API (experimental, support unverified) is an optional input; otherwise infer throttling from frame-time drift ([WS5-30]). A manual quality override is always visible. Start tier: `@pmndrs/detect-gpu` (tiers 0-3; **stopped updating Dec 2025**, so coarse only; Apple GPUs masked) plus a 3-second in-scene benchmark ([WS5-05/07], conflict C10).

### 22.7 Compression summary

Meshopt geometry + KTX2 textures; decoders lazy-loaded; atlas <= 2048²; three LODs; pass loaders to `GLTFExtensionsPlugin`. Decoder sizes shipped with three 0.187: Basis 527 kB wasm + 57.5 kB JS; Draco 286 kB wasm + 719 kB JS fallback + 58.8 kB wrapper (raw sizes) ([WS5-15]).

### 22.8 Loading experience and Core Web Vitals

LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1 at p75 ([WS5-31]). The LCP element is a static preloaded poster rendered by a Server Component; the engine loads after first paint (and only after a tap on T1). Loading UI is a progress bar tied to tile bytes; reveal order: coarse terrain, roads, buildings, textures ([WS5-32]).

---

## 23. Cross-Device and Responsive Design

| Concern       | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layout        | `svh` for the canvas container (`dvh` resizes while scrolling) and `env(safe-area-inset-*)` for HUD padding; set canvas size on resize events only; `touch-action: none` on the canvas ([WS5-36]; the iOS audio-unlock and zoom-blocking details are unverified)                                                                                                                                                                                                                                                                                                                                              |
| Input         | Desktop: pointer lock + WASD; touch: left joystick, right look-drag, +/- altitude buttons; optional gamepad Future; targets >= 44 px ([WS8-19], [WS5-35])                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Accessibility | Semantic HTML HUD; keyboard-reachable controls with visible focus (two-tone ring, since a single #7CC4FF ring fails 3:1 against white sky); `prefers-reduced-motion` honoured (no head bob, auto-fly or easing); every state has icon/text, never colour alone; typed time input as an alternative to the dial; drag alternatives per WCAG 2.5.7 ([WS8-17..19, 25])                                                                                                                                                                                                                                           |
| Tablet        | T2 profile; touch controls scale; landscape and portrait                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| HUD theme     | Dark translucent panel `#0F1720` at 80% alpha; contrast computed against a worst-case white sky: primary text #F2F5F7 8.84:1, secondary #B8C2CC 5.36:1, accent #FFC24B 6.02:1, error #FF9E94 4.87:1 (all >= 4.5:1). At 72% panel alpha **three** tokens fail (secondary text 3.98, error 3.62, accent 4.48; recomputed in review), and the error text margin at 80% is thin (4.87 vs 4.5), so set an **alpha floor of at least 85%** and recompute before shipping. Glass over bright sky fails (1.61:1) unless a dark tint is added, at which point it is the dark HUD ([WS8] contrast table, hand-computed) |
| Spawn UI      | Map-first screen: aerial/2D HSR map, search, landmark list (Agara Lake, Swabhimaan Tree Park, BDA Complex by sector), "Surprise me" re-roll that never repeats the last pick; tap-to-pin with keyboard/list alternatives; "Near me" opt-in button with a pre-prompt, only on a user gesture, handling the three geolocation error codes, local processing only (assumption); out-of-coverage snaps to the nearest in-coverage point with an explanatory message ([WS8] spawn recommendation, [WS8-21..23])                                                                                                    |
| Random spawn  | Draw from a **curated walkable pool** inside coverage (the Google Earth "I'm Feeling Lucky" curated-pool precedent is unverified) ([WS8-23])                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

Colour-blind prevalence and motion-sickness thresholds for first-person FOV/bob are not sourced ([WS8-26]); treat default FOV and bob conservatively and expose a FOV slider.

---

## 24. Browser Compatibility and Graceful Degradation

| Capability          | Support (late 2026)                                                                                                                                                                                                    | Fallback                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| WebGL2              | baseline                                                                                                                                                                                                               | If absent: static poster + 2D map. T0 from detect-gpu (no WebGL, blocklisted or < 15 fps)                            |
| WebGPU              | caniuse 88.46% global; Chrome/Edge 113+, Chrome Android 121+ (Android 12+, some GPUs), Safari 26+ (macOS/iOS), Firefox Windows 141+ / Apple Silicon macOS 145+; Firefox Linux Nightly, Firefox Android flag ([WS2-11]) | WebGL2 is the baseline regardless; WebGPU opt-in                                                                     |
| Pointer Lock        | not on iOS Safari, Chrome Android, Samsung Internet (35.13% is caniuse's _global_ support figure)                                                                                                                      | drag-look ([WS5-35])                                                                                                 |
| OffscreenCanvas     | 96.94%; Safari 17+                                                                                                                                                                                                     | not used for rendering in MVP                                                                                        |
| KTX2 target formats | ASTC Android 99.78%/iOS 99.81%; ETC2 ~99.9% mobile; BC7 Windows 99.72%, Mac 86.69%                                                                                                                                     | Basis transcoder picks ASTC > BC7 > ETC2 > ETC1 for UASTC; ETC2 > ETC1 > BC7 > BC1/3 > PVRTC for ETC1S ([WS5-13/14]) |
| `deviceMemory`      | non-standard, coarsened, HTTPS only; Safari/Firefox do not expose it (recollection)                                                                                                                                    | hint only ([WS5-06])                                                                                                 |
| Geolocation         | secure context; user gesture                                                                                                                                                                                           | manual spawn                                                                                                         |
| Storage quota       | Safari origin quota up to 60% of disk (browser), eviction per origin LRU                                                                                                                                               | tile cache must tolerate eviction ([WS5-25])                                                                         |
| Compute Pressure    | experimental                                                                                                                                                                                                           | frame-time drift                                                                                                     |
| Context loss        | possible on mobile                                                                                                                                                                                                     | rebuild from cache; tested                                                                                           |

**Degradation order:** reduce DPR; disable shadows/AO/water reflection; raise `errorTarget`; reduce view distance and foliage; drop to 30 fps cap; finally poster + 2D map. The user can always override and the app reports the active tier.

---

## 25. Security and Licensing Considerations

**Not legal advice.** WS9 read primary licence texts where they could be fetched; the result is "no blocker found in the public terms as of 2026-12-17" for the planned sources, plus a list of items that need a lawyer ([WS9] report in `docs/research/ws9-legal-licensing.md`).

### 25.1 Licence matrix

Columns "Commercial OK?" and "Blocker?" mean **per the public terms WS9 read on 2026-12-17**; they are not legal conclusions. Rows for BBMP/GBA, Bhuvan, Survey of India, imagery and secondary DEMs are at the end of the table.

| Dataset or component                                      | Licence                                                                                         | Obligation                                                                                                                                                                                                           | Share-alike?           | Commercial OK?            | Blocker?                                                |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------------------- | ------------------------------------------------------- |
| OSM; Overture Base/Buildings/Transportation/Divisions     | ODbL 1.0                                                                                        | ODbL notice; offer of any Derivative Database                                                                                                                                                                        | **Yes**                | Yes                       | No                                                      |
| Esri Community Maps (via Overture)                        | CC BY 4.0                                                                                       | Credit                                                                                                                                                                                                               | No                     | Yes                       | No                                                      |
| Google Open Buildings v3                                  | CC BY 4.0 **or** ODbL 1.0 (choice)                                                              | Credit; cite Sirko et al. 2021 (arXiv:2107.12283)                                                                                                                                                                    | No (or ODbL if chosen) | Yes                       | No                                                      |
| Google 2.5D Temporal                                      | CC-BY-4.0 or ODbL-1.0 per [WS1-07] and the independent fact-check; WS9 could not fetch the page | Credit; re-read the live terms before launch                                                                                                                                                                         | No (or ODbL if chosen) | Yes per public terms read | No (two agents agree; counsel to re-check)              |
| Microsoft ML footprints                                   | CDLA-Permissive-2.0 (repo README) **or** ODbL (Overture's page); primary pages disagree         | Ship licence text; **treat as ODbL** (covers both)                                                                                                                                                                   | No (repo)              | Yes                       | No                                                      |
| Copernicus GLO-30                                         | ESA/Copernicus licence                                                                          | Notice: "© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved"; adapted data also "produced using Copernicus WorldDEM-30" | not stated             | not verified              | No (redistribution of derived terrain tiles: lawyer)    |
| ESA WorldCover                                            | CC BY 4.0                                                                                       | Credit string                                                                                                                                                                                                        | No                     | Yes                       | No                                                      |
| Sentinel data                                             | EU legal notice                                                                                 | "Contains modified Copernicus Sentinel data [Year]"                                                                                                                                                                  | No                     | Yes                       | No                                                      |
| Meta/WRI canopy height                                    | **CC BY 4.0** (resolves [WS1-21])                                                               | Citation + "Source imagery for CHM © 2016 Maxar"                                                                                                                                                                     | No                     | Yes                       | No                                                      |
| HYG star catalogue                                        | CC BY-SA 4.0                                                                                    | Attribution + share-alike on the derived star list                                                                                                                                                                   | Yes                    | Yes                       | No, but **isolate or avoid** (use an authored list)     |
| Mapillary / CC BY-SA photos                               | CC BY-SA 4.0                                                                                    | Attribution, share-alike; Mapillary adds logo/commercial limits                                                                                                                                                      | Yes                    | per dataset               | **Do not ship derived textures; colour reference only** |
| Kenney, Poly Haven                                        | CC0                                                                                             | none                                                                                                                                                                                                                 | No                     | Yes                       | No                                                      |
| Quaternius                                                | CC0 or QAL per pack                                                                             | check each pack                                                                                                                                                                                                      | No                     | Yes                       | No                                                      |
| Noto Sans Kannada                                         | OFL 1.1                                                                                         | notice + licence text; cannot be sold alone                                                                                                                                                                          | No                     | Yes                       | No                                                      |
| Google Photorealistic 3D Tiles                            | Google Maps Platform terms                                                                      | Logo/attribution; no offline use; no extraction or derived models                                                                                                                                                    | n/a                    | per terms                 | **Blocker if used as a source**                         |
| Cesium ion / World Terrain                                | ion Terms of Service                                                                            | logo; services inaccessible to third parties; no offline storage                                                                                                                                                     | n/a                    | per plan                  | Future risk; not used                                   |
| BBMP/GBA ward boundaries (OpenCity, DataMeet)             | per resource: some "Public Domain", the 2022 KML "No License Provided" ([WS1-12], U)            | **Check the exact resource before using it for the coverage polygon**; fallback: draw the HSR polygon from OSM (ODbL)                                                                                                | unknown                | unknown                   | Hold until the resource licence is read                 |
| Bhuvan / ISRO, Survey of India                            | not stated / restrictive (A)                                                                    | none shipped                                                                                                                                                                                                         | n/a                    | n/a                       | Not used                                                |
| Satellite and aerial imagery (Google, Bing, Maxar, NICFI) | not redistributable (A) / NICFI ended and was non-commercial ([WS1-23], U)                      | none shipped; ground is procedural                                                                                                                                                                                   | n/a                    | n/a                       | Not used                                                |
| NASADEM / ALOS AW3D30                                     | NASA open (U) / JAXA terms (U)                                                                  | cross-check only, not shipped                                                                                                                                                                                        | n/a                    | n/a                       | Not used                                                |
| VIDA merged footprints                                    | ODbL-1.0                                                                                        | fallback only                                                                                                                                                                                                        | Yes                    | Yes                       | No                                                      |

### 25.2 ODbL and what we publish

- **Definitions** ([WS9-01]): a _Produced Work_ results from using the database; a _Derivative Database_ is based on the database, including any adaptation, arrangement or modification; a _Collective Database_ is the unmodified database inside a collection.
- **Obligations** ([WS9-02/03]): a public Produced Work needs a notice of source and licence; using a Derivative Database to make a Produced Work does not make the Produced Work a Derivative Database; but a publicly used Derivative Database must stay under ODbL (or compatible), and you must offer the whole Derivative Database or a machine-readable file of alterations, free, over the internet.
- **Our artefacts**: the per-building attribute table, search index and spawn list restructure OSM/Overture content, so the **safe reading is that they are Derivative Databases** ([WS9-04], an interpretation). The 3D tiles are plausibly a Produced Work, but GLBs carrying per-feature metadata are arguably extractable, and OSMF's guideline says output meant for extracting data is a database ([WS9-05]); it does not address vector or 3D tiles.
- **Working assumption, pending counsel (not a decision):** publish the pipeline's OSM/Overture-derived data outputs (attribute table, indexes, footprint-derived geometry) under **ODbL 1.0** and show the attribution; WS9 judged this the lowest-risk reading for OSM- and Overture-derived data. **Open composition question:** the tiles also embed Copernicus-derived terrain (notice says "all rights reserved") and canopy-derived data (CC BY 4.0); nothing researched says whether a single ODbL offer can cover third-party-licensed components, so the tiles' status and the terrain's inclusion are lawyer items (25.9) rather than something this document settles. The Horizontal Map Layers guideline (share-alike per feature type) is written for 2D maps and may not transfer to 3D ([WS9-06]); the Collective Database guideline URL returned 404 ([WS9-07]).
- **Personal, non-commercial project (U1, 2026-12-17):** this lowers practical risk (no closed data product, no revenue) but does not remove the ODbL, Copernicus or attribution obligations, and personal use is not a reason to skip the counsel items in 25.9 before making the site public. **Trade-off to accept consciously:** ODbL share-alike means the derived building database is open. It does not cover our code or UI. If a closed commercial data product is ever planned, take this to counsel first.

### 25.3 Attribution (proposed text and placement)

> Map data © OpenStreetMap contributors (ODbL), Overture Maps Foundation. Buildings include Esri Community Maps contributors (CC BY 4.0), Google Open Buildings (CC BY 4.0) and Microsoft Global ML Building Footprints. Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Canopy: Meta and World Resources Institute (WRI) 2024, High Resolution Canopy Height Maps; source imagery © 2016 Maxar.

Placement: a persistent HUD-corner line "© OpenStreetMap contributors, Overture Maps Foundation | Data sources" with an (i) button (it may fade after interaction provided an About/credits entry stays findable; the OSMF guideline does not cover 3D apps directly, so confirm with OSMF); the full text on a credits page; a `NOTICE`/`THIRD_PARTY` file shipped with the app; and the same text in tile metadata (glTF `asset.copyright`) ([WS9] section (c), [WS8-27]). The manifest's `attributions[]` drives the UI so a new region can add notices without a client release.

### 25.4 Dependency licences (repo LICENSE files read; see per-row caveats)

| Package                                                                 | SPDX                                            | Obligation                                             | Copyleft |
| ----------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------ | -------- |
| `3d-tiles-renderer`                                                     | Apache-2.0                                      | licence (+ NOTICE if one exists)                       | none     |
| three, three-mesh-bvh, zustand, astronomy-engine, meshoptimizer, DuckDB | MIT                                             | notice                                                 | none     |
| SunCalc                                                                 | BSD-2-Clause (repo; npm licence field not read) | notice                                                 | none     |
| @takram/three-atmosphere                                                | MIT "except where indicated otherwise"          | notice; **inspect installed files for Bruneton BSD-3** | check    |
| detect-gpu                                                              | MIT (benchmark-data licence not checked)        | notice                                                 | none     |
| Basis Universal, Draco                                                  | Apache-2.0                                      | notice                                                 | none     |
| earcut                                                                  | ISC                                             | notice                                                 | none     |
| Shapely                                                                 | BSD-3-Clause                                    | notice                                                 | none     |

**Correction recorded:** WS2 and WS6 said `3d-tiles-renderer` carries a Caltech/JPL name-endorsement restriction; WS9 read the repo `LICENSE` and found plain Apache-2.0, with the Caltech name only in standard appendix boilerplate and the standard trademark clause; no NOTICE file was found ([WS9-20], conflict C9). Add a build-time licence inventory (e.g. `license-checker`) to CI.

### 25.5 Shaders and star data

three.js `Sky.js` and `Water.js` show no licence header (repo is MIT) and cite Preetham, Slayvin, Stemkoski and 29a.ch ([WS9-23]); that is acceptable for use as examples but keep the citations. **Never copy Shadertoy code** (default CC BY-NC-SA, assumption). Hosek-Wilkie terms unchecked. The HYG catalogue is CC BY-SA 4.0, so use an authored or Yale BSC-based star list (licence unchecked) rather than HYG unless the share-alike offer is acceptable ([WS9-24]).

### 25.6 Terrain and canopy

Copernicus notices above; the ESA User Licence PDF and Mission Annex could not be fetched, so redistribution of derived terrain tiles is **likely fine via the notice route but unverified** ([WS9-16]); lawyer. Canopy is CC BY 4.0 with the Maxar credit ([WS9-17]).

### 25.7 India: geospatial and privacy (biggest gap)

The primary texts of India's Geospatial Data Guidelines (DST, 15 Feb 2021) and the 2022 DST orders could not be fetched (404/403/certificate errors); only law-firm summaries in search snippets were seen, which say approvals were removed, self-certification applies, Indian entities may publish maps of any accuracy subject to a negative list, and "Restricted Entities" cannot hold data finer than threshold values ([WS9-30], UNVERIFIED). A DST order of 2022-11-28 reportedly requires at least one serving copy in an India-located cloud ([WS1-15], UNVERIFIED). Boundary depiction, sensitive or defence areas near HSR, and foreign-entity rules are **not concluded**. The DPDP Act 2023 and Rules 2025 could not be read; whether on-device-only geolocation avoids processing obligations is unanswered, and analytics identifiers may trigger obligations ([WS9-31], [WS6-22]). **Action: counsel review before any public launch; until then host as private/staging.** If counsel requires India-resident serving, choose an India-hosted object store/CDN origin; the static-first design makes that a deployment change, not an architecture change.

### 25.8 Application security

Follow the repo's `security.instructions.md`: no secrets in the browser or `NEXT_PUBLIC_`; CSP and headers per section 18.7; `server-only` on manifest DAL; zod validation of all URL parameters and the manifest; no `dangerouslySetInnerHTML` for building names or POI text (render as text); open-redirect and SSRF rules; geolocation only on a user tap; no cookies at MVP; `images.remotePatterns` exact hosts; third-party credits are rendered from the manifest as plain text. Tiles from a separate origin need an exact-origin CORS policy and, for `blob:`/workers, the CSP in 18.7.

### 25.9 Items that need a lawyer

(0) How one ODbL offer interacts with embedded Copernicus terrain and CC BY canopy data; (1) Whether the tiles are a Produced Work; (2) share-alike scope for the attribute table, search index and spawn list; (3) the Overture vs Microsoft licence discrepancy; (4) Copernicus DEM redistribution of derived tiles; (5) India geospatial rules (negative list, boundaries, sensitive sites) and data localisation; (6) DPDP; (7) Mapillary/CC BY-SA photo use (we avoid it); (8) the Google 2.5D Temporal terms before using it.

---

## 26. Open-Source Projects and Reusable Components

| Repo                                       | Licence (from licence file) | Last push  | Verdict                            | What to reuse                                                                                  |
| ------------------------------------------ | --------------------------- | ---------- | ---------------------------------- | ---------------------------------------------------------------------------------------------- |
| NASA-AMMOS/3DTilesRendererJS               | Apache-2.0                  | 2026-12-15 | **Dependency**                     | tile streaming, R3F bindings, fade, byte-capped LRU, `GLTFExtensionsPlugin`                    |
| gkjohnson/three-mesh-bvh                   | MIT                         | 2026-12-16 | **Dependency + copy pattern**      | capsule/`shapecast` from `example/characterMovement.js`                                        |
| CesiumGS/3d-tiles-tools                    | Apache-2.0                  | 2026-12-17 | Dependency (build time)            | `merge`, `upgrade`, validate                                                                   |
| zeux/meshoptimizer (gltfpack)              | MIT                         | current    | Dependency (build time)            | meshopt `-cc`, KTX2 `-tc`, instancing `-mi`                                                    |
| donmccurdy/glTF-Transform                  | MIT                         | current    | Dependency (build time)            | dedup, weld, quantize, instance                                                                |
| mapbox/earcut                              | ISC                         | current    | Dependency                         | triangulation                                                                                  |
| takram-design-engineering/three-geospatial | MIT                         | 2026-05-27 | Optional / reference               | LUT atmosphere, aerial perspective (Beta, postprocessing-heavy)                                |
| StrandedKitty/streets-gl                   | MIT                         | 2025-08-21 | **Reference**                      | roof/building-part logic, tile schema, render-graph ideas (needs a discrete GPU; not three.js) |
| tordanik/OSM2World                         | MIT                         | 2026-12-14 | **Reference**, optional batch tool | roof and `building:part` semantics, glTF/3D Tiles export (Java)                                |
| Geodan/pg2b3dm                             | MIT                         | 2026-11-19 | Optional                           | PostGIS to 3D Tiles 1.1 if data ends up in PostGIS                                             |
| dimforge/rapier.js                         | Apache-2.0                  | 2026-07-12 | Future                             | vehicles/props physics; fallback controller                                                    |
| louis-e/arnis                              | Apache-2.0                  | 2026-12-17 | Reference                          | OSM tag mapping, Rust chunking                                                                 |
| w3reality/three-geo                        | MIT                         | 2025-02-25 | Reference                          | terrain-from-tiles concept                                                                     |
| OSMBuildings/OSMBuildings                  | BSD-2 + GPL-3 fragment      | 2021       | **Avoid**                          |                                                                                                |
| vvoovv/blosm                               | none declared               | 2026-12-10 | **Avoid** (manual Blender only)    |                                                                                                |
| domlysz/BlenderGIS                         | GPL-3.0                     | 2025-12-20 | **Avoid** (manual Blender only)    |                                                                                                |
| VCityTeam/py3dtiles                        | unclear                     | 2025-07-16 | **Avoid**                          |                                                                                                |

([WS7] reuse table; last-push dates are GitHub `pushed_at`, not exact commit dates; the agent's file reads were small-model summaries.) **Algorithms worth studying, not copying:** OSM2World/Streets GL roof and building-part handling; the three-mesh-bvh two-level shapecast; the Crysis wind model (GPU Gems 3 ch. 16) and Gerstner water (GPU Gems ch. 1) as concepts. **Real-city comparators:** Streets GL and Roadarium (reception notes in [WS8-16]). No open-source real-city first-person project with a mobile joystick was found ([WS7-11]). No Bengaluru-specific open 3D city dataset exists ([WS7-20]).

---

## 27. Development Phases and Milestones

Phase 0 is research-derived spikes; nothing later starts before its gate. **Each milestone has a failing-capable check** (it can fail).

| Phase                   | Goal                                                       | Needs                 | Exit gate (failing-capable)                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------- | ---------------------------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P0 Spikes (2 weeks)** | Retire the top risks                                       | this document         | All of: (a) HSR OSM/Overture audit meets the 90%/80% criterion; (b) `3d-tiles-renderer` on a mid Android phone, real tiles, 30 fps; (c) instancing + shared atlas load in the renderer; (d) capsule vs stairs/slopes/thin walls; (e) Draco vs meshopt bake-off; (f) Turbopack + decoders + CSP; (g) Neutral vs AgX A/B; (h) 200-building height calibration. Any red result re-opens the matching decision. |
| **P1 Data + pipeline**  | Reproducible HSR tiles                                     | P0 (a)(h)             | One command regenerates HSR; earcut `deviation()` = 0 on >= 99.5% of polygons on the first pass, and 100% of retained polygons after the libtess fallback; < 10 min for 20k footprints; all tiles pass budgets and load in a headless loader                                                                                                                                                                |
| **P2 Runtime core**     | Fly over HSR on all tiers                                  | P0(b)(c)(f), P1 tiles | T1/T2/T3/T4 reference devices meet fps/memory/bytes budgets on the scripted path (section 28)                                                                                                                                                                                                                                                                                                               |
| **P3 Environment**      | Shared time/season/sun/sky                                 | P2                    | SunCalc outputs match timeanddate day-length oracle; shadow direction flips south in May-Aug; mode switch preserves state (test)                                                                                                                                                                                                                                                                            |
| **P4 Walking**          | Walk HSR                                                   | P2, P0(d)             | 10-minute walk loop without tunnelling, falling through terrain, context loss or leak slope > 1 MB/min                                                                                                                                                                                                                                                                                                      |
| **P5 Spawn + UX**       | Spawn flow, HUD, touch                                     | P2-P4                 | WCAG 2.2 AA checks on HUD tokens; touch targets >= 44 px; geolocation denied/granted paths tested                                                                                                                                                                                                                                                                                                           |
| **P6 Visual quality**   | Calibrated look, water, weather, night                     | P3, P0(g)             | Photo A/B rated closer than baseline by >= 5 testers; effects gated by tier                                                                                                                                                                                                                                                                                                                                 |
| **P7 Harden + legal**   | Public beta                                                | all                   | Counsel sign-off on section 25.9; CI licence inventory; attribution present; Lighthouse/Web Vitals targets met                                                                                                                                                                                                                                                                                              |
| **P8+ Future**          | More regions, vehicles, Rapier, volumetric clouds, FastAPI | P7                    | Per feature                                                                                                                                                                                                                                                                                                                                                                                                 |

### 27.1 MVP task graph (for independent agents)

| Task                                                                                             | Needs                       | Passes on                                                    | Files                                 | Check                                                      |
| ------------------------------------------------------------------------------------------------ | --------------------------- | ------------------------------------------------------------ | ------------------------------------- | ---------------------------------------------------------- |
| T1 Spike harness: Playwright path + `renderer.info` logging + CDP throttling                     | -                           | measurement tools                                            | `e2e/`, `scripts/`                    | harness reports bytes, calls, triangles on a stub scene    |
| T2 HSR audit script (Overture/OSM counts, sample cells)                                          | -                           | coverage polygon, gap numbers                                | `scripts/audit-hsr.ts`                | fails if < 90%/80%                                         |
| T3 Manifest + zod schemas + server DAL                                                           | -                           | `manifest.json` contract                                     | `src/features/atlas/{schemas,api}.ts` | contract tests                                             |
| T4 Pipeline: prepare + height chain + flags + **200-building calibration set**                   | T2                          | `buildings.parquet`, calibration report                      | `pipeline/prepare/`                   | flag-share and calibration tests                           |
| T5 Pipeline: mesh + tile + optimise + **collision sidecars**                                     | T4, T14                     | tiles, `tileset.json`, `collision/*.bin`                     | `pipeline/mesh/`                      | deviation = 0 (after fallback), budgets, loader smoke test |
| T14 Coverage polygon, curated walkable spawn pool, per-region search index                       | T2                          | `coverage.geojson`, `spawn-points.json`, `search-index.json` | `pipeline/prepare/`                   | points inside coverage, walkable by collider test          |
| T6 Engine shell: client-only leaf, tiles, local frame, camera rig                                | T3, T1, T5 sample           | flying over stub tiles                                       | `src/features/atlas/engine/`          | 30 fps on T2 device with real tiles (needs T5 sample)      |
| T7 Governor + tier detection + LRU caps                                                          | T1, T6                      | quality ladder                                               | `engine/quality/`                     | tier reproducible, hysteresis tests                        |
| T8 EnvironmentState + sun + sky + light                                                          | T6                          | shared env                                                   | `engine/env/`, `store/`               | oracle tests, mode-switch test                             |
| T9 Collision + WalkController                                                                    | T6, T5 (collision sidecars) | walking                                                      | `engine/walk/`                        | tunnelling/jitter suite                                    |
| T10 Spawn UI + search + HUD + touch controls                                                     | T3, T6, T14                 | spawn flow                                                   | `components/`                         | a11y + e2e                                                 |
| T11 Water, wind, fog, rain                                                                       | T8                          | effects                                                      | `engine/fx/`                          | per-tier cost within budget                                |
| T12 Attribution + credits + licence inventory CI                                                 | T3                          | notices                                                      | `components/credits`, CI              | licence inventory passes                                   |
| T13 Deploy tiles to CDN + cache/CORS/CSP (**private staging only until counsel sign-off in P7**) | T5                          | staging                                                      | infra                                 | cache headers and CORS tests                               |

**Where the pipeline lives (decision):** a new top-level `pipeline/` folder in this repo (Python for data prep, Node/TS for meshing), outside `src/` and separate from the `scripts/` rule (which covers small constant-driven ops scripts); it needs its own scoped instruction file and a repo-map entry when created (repo-map trigger: new folder/layer). Tile output never lives in the repo. Parallelism: T1, T2, T3 start together; T4 || T6 after their needs; T8 || T9 || T10 after T6; one writer per file set.

---

## 28. Testing and Benchmarking Strategy

### 28.1 Test types (per the repo's `tests.instructions.md`)

Unit (Vitest): zod schemas, height chain, URL state, env math, governor logic. Component: HUD, spawn picker, credits. Server Action/DAL tests with the API client mocked. Pipeline: Python and Node tests plus the CI checks in 21.4. **Async Server Components are not unit-renderable in Vitest, so they get e2e coverage.** Playwright e2e for the journey spawn, fly, descend, walk, ascend; time/season change persists across the mode switch; URL share link restores state. After UI changes: browser check (console, network) and a narrow-viewport/keyboard pass.

### 28.2 Benchmark harness (build in week 1, before art)

| Layer       | What                                                                                                                                                                                                          | Runs          | Gates                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------- |
| CI (per PR) | Playwright on a fixed camera path, CDP `Network.emulateNetworkConditions` (Fast 4G) + `Emulation.setCPUThrottlingRate` (4x), logging bytes, heap, `renderer.info.render.calls/triangles`, long tasks, LCP/INP | Chromium only | regression > 10% vs main for bytes, draw calls, p95 frame time; any new leak |
| Nightly     | Real-device farm (a T1 Mali phone, T2 iPhone/iPad, T3 Intel laptop) running the same scripted path; fps and p95 frame time from rAF deltas; Chrome tracing                                                    | devices       | per-tier pass/fail table (22.1)                                              |
| Field       | Web Vitals + frame-time + tier telemetry, opt-in                                                                                                                                                              | prod          | alerts                                                                       |

Caveats: CPU throttling does not model GPU cost; headless Chrome uses a software GL, so CI measures bytes/JS/draw calls/triangles, **not fps** ([WS5-38/39]). `measureUserAgentSpecificMemory()` needs cross-origin isolation, so run it only on an isolated staging host ([WS5-40]). BrowserStack device availability and cost are unverified.

**Pass/fail per tier:** p50 fps and p5 floor, p95 frame time, draw calls, triangles, GPU-memory estimate, first-view bytes and time-to-first-scene all meet the table, and a 10-minute run completes with no context loss or reload ([WS5-41]).

### 28.3 Visual and correctness checks

Sun oracle (SunCalc vs timeanddate day length); shadow direction by season; golden images of three fixed cameras (day, dusk, night); photo A/B for tone mapping (kill criterion: if >= 5 testers rate the Neutral render as less like the reference photos in more than half the comparisons, switch to AgX); height calibration set of ~200 buildings; blind skyline check on 10 cells (> 30% implausible = buy heights).

---

## 29. Risks, Unknowns and Technical Challenges

| #   | Risk / unknown                                                                     | Likelihood | Impact  | Mitigation / trigger                                                                  |
| --- | ---------------------------------------------------------------------------------- | ---------- | ------- | ------------------------------------------------------------------------------------- |
| R1  | OSM/Overture coverage of HSR worse than assumed (no verified counts)               | Medium     | High    | P0 audit; kill criterion 90%/80%; fill from ML footprints; commission survey data     |
| R2  | `3d-tiles-renderer` fails 30 fps on mid Android                                    | Medium     | High    | P0 spike; reduce tile count/LOD; reconsider Cesium or Babylon (D1 kill criterion)     |
| R3  | Heights wrong or flat-looking skyline                                              | High       | Medium  | flags, seeded priors, calibration set; buy heights on main roads if > 30% implausible |
| R4  | Look is too tidy, not "Bengaluru"                                                  | High       | Medium  | hand-authored hero assets, signage/wire clutter (Future); set expectations ([WS3-33]) |
| R5  | India geospatial or DPDP rules constrain hosting or content                        | Unknown    | High    | counsel review; India-hosted origin option; private staging until cleared             |
| R6  | ODbL share-alike obligations conflict with a future closed data product            | Medium     | Medium  | decide data policy early; publish derived DB under ODbL                               |
| R7  | Mobile memory kills (iOS/Android)                                                  | Medium     | High    | per-tier caps; context-loss recovery; leak gate                                       |
| R8  | First-view bytes exceed T1 budget                                                  | Medium     | Medium  | proxy-first reveal; atlas after first paint                                           |
| R9  | Decoders under Turbopack/CSP break                                                 | Medium     | Medium  | spike (f); `'wasm-unsafe-eval'`; fallbacks                                            |
| R10 | Capsule controller jitter on stairs/slopes                                         | Medium     | Medium  | substeps, step probe; Rapier fallback with explicit thresholds                        |
| R11 | Dependencies stale (`detect-gpu` no updates since Dec 2025; takram Beta, volatile) | Medium     | Low-Med | isolate behind adapters; runtime benchmark governs                                    |
| R12 | Two-language pipeline cost                                                         | Medium     | Low     | `jsts`/Node fallback ([WS3-34])                                                       |
| R13 | Floating-point/compressor non-determinism across machines                          | Medium     | Low     | pinned container; metric comparison                                                   |
| R14 | Scope creep toward GTA-style features                                              | High       | High    | MVP cut line (2.1/2.2); each Future item needs its own research gate                  |
| R15 | Evidence gaps: many mobile cost figures, IMD season source, licence PDFs unread    | certain    | Medium  | each is labelled; close in P0/P7                                                      |

**Evidence-quality warning.** Several researchers' pages were summarised by a smaller model, one source (Overpass) was unreachable, and no image was visually inspected by the visual-design agent. The `VERIFIED` tag in the evidence files means "fetched and read the summary", not a byte-level read.

---

## 30. Final Architecture Recommendation

### 30.1 Decision records

**D1 Engine: single Three.js + `3d-tiles-renderer`.** _Rationale:_ sharing a canvas with Cesium has no supported depth sharing, needs two loops and state resets, Cesium lacks WebGPU, and its free services are non-commercial ([WS2-09/10], [WS7-17]). _Rejected:_ Cesium alone (heavy, hard to style at 1.7 m); Cesium + Three; Babylon (viable, 1.9 MB full package); deck.gl/MapLibre. _Kill criterion:_ spike (b). _Confidence:_ medium.

**D2 Tiles: 3D Tiles 1.1, GLB, explicit hierarchy, fixed 512 m grid, meshopt + KTX2.** _Rationale:_ ~100 tiles or fewer so explicit JSON is tiny; renderer support for implicit tiling is unverified; meshopt is chosen for decode speed and decoder size, which rests on an unverified vendor/anecdote comparison, hence the Draco bake-off ([WS3-26/27], [WS5-16], loader support verified in [WS5-18]). _Rejected:_ implicit tiling (Future), pg2b3dm-led pipeline, Draco default (bake-off), per-tile textures. _Confidence:_ medium.

**D3 Terrain: Copernicus GLO-30 flattened under footprints.** _Rationale:_ best verified open source; Cesium World Terrain is ion-locked and no better ([WS1-16/20]). _Rejected:_ CWT, NASADEM/AW3D30 as primary. _Caveat:_ DSM bias near buildings/trees. _Confidence:_ medium.

**D4 Building data: Overture base + OSM overlay with flags; ODbL publication of derived data is the working assumption pending counsel.** _Rationale:_ merged ML footprints fill gaps, OSM carries heights/levels/names; WS9 judged ODbL publication the lowest-risk reading, but whether it is _required_ and how it composes with Copernicus/canopy components is a lawyer question ([WS1-10], [WS9]). _Rejected:_ OSM alone (sparse), Google Photorealistic tiles (policy), footprint-only ML heights ([WS3-09]). _Kill criterion:_ 90%/80% audit. _Confidence:_ medium.

**D5 Physics: no Rapier in MVP.** _Rationale:_ capsule + BVH suffices; Rapier's 3.08 MB wasm, init cost, duplicated geometry, untested Turbopack path ([WS4-23..26]). _Rejected:_ Rapier-first. _Fallback thresholds:_ section 14.3. _Confidence:_ medium-high.

**D6 Data service: static-first, no FastAPI call in MVP.** _Rationale:_ every read is static; a backend adds ops and a localisation question ([WS6-18/20]). _Rejected:_ PostGIS/FlatGeobuf/PMTiles at MVP. _Revisit:_ section 19.4 criteria. _Confidence:_ medium-high.

**D7 Visual direction: faithful-realistic, PBR Neutral, dark translucent HUD, photo-calibrated palette.** _Rationale:_ Neutral keeps base colours; the dark HUD passes contrast computations where glass and light fail ([WS8-12/13], contrast table). _Rejected:_ ACES (hue banding), AgX default (flatter; A/B target), stylised pastel blocks, glass HUD. _Caveat:_ scene hexes are assumptions. _Confidence:_ low-medium.

**D8 Device tiers and budgets: four tiers with a governor.** _Rationale:_ 10x+ spread in frame budget; India's installed base is low-end heavy ([WS5-01/02]). _Rejected:_ single quality level; native-DPR canvas on phones. _Confidence:_ low until P0 measures.

**D9 WebGPU: WebGL2 baseline, WebGPU opt-in.** _Rationale:_ experimental renderer, shader limits, coverage gaps ([WS2-11/12]). _Confidence:_ high.

**D10 Hosting (updated by U2/U6): same-origin static files in this repo and website on a free tier; a CDN/object store (R2 researched) is the scale-up path, not an MVP need; immutable cache headers must be set explicitly (21.2).** _Rationale:_ free egress, Range support, Bangalore PoP; `public/` is `max-age=0` ([WS6-07/11/21]). _Open:_ India data-localisation. _Confidence:_ medium.

**D11 MVP cut line:** sections 2.1/2.2. Nothing in the MVP depends on a Future item (the task graph in 27.1 has no such edge). _Rejected:_ including vehicles/Rapier, volumetric clouds, FastAPI or WebGPU effects in the MVP (each adds a dependency or a research gate without being required by the two exploration modes).

**D12 Secrets and tokens:** none required in MVP; env only via `src/lib/env.ts`; any future third-party key stays server-side ([WS6-24]). _Rejected:_ a `NEXT_PUBLIC_` key for a third-party geocoder or tile service (would be visible in the bundle).

### 30.2 Whole-system picture

```mermaid
flowchart LR
  subgraph Offline[Offline, reproducible, pinned]
    D1[Overture + OSM + GLO-30 + canopy] --> P[Prepare + height chain]
    P --> M[Mesh + optimise + tile]
    M --> V[Validate + budgets]
  end
  V --> S[(Object storage + CDN: immutable build dirs)]
  S --> MAN[manifest.json]
  subgraph Browser
    SHELL[Next.js shell] --> ENG[Three.js engine leaf]
    MAN --> ENG
    S --> ENG
    ENG --> FLY[Flight mode]
    ENG --> WALK[Walking mode]
    ENV[(EnvironmentState: one UTC instant)] --> FLY
    ENV --> WALK
  end
  API[FastAPI - Future] -.-> SHELL
```

### 30.3 Support for both modes and for expansion

Both modes share the scene, tile cache, environment snapshot and picking; only the camera/controller differs. Expansion: a new neighbourhood is a pipeline run over a new polygon, new tiles on the same global grid, and one new manifest region entry; the pipeline, manifest contract and UI do not change. **The runtime does need the four additions in 11.8** (frame/rebasing strategy, a shared tile cache, upper hierarchy levels, cross-region detail transitions) before several regions render together. Detail levels: proxy levels always available, leaf detail loaded only near the camera, fade-blended.

---

## 31. Implementation Readiness Checklist

| #   | Item                                 | Status                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Engine choice with kill criterion    | Decided (D1); spike pending                                                                                                                                                                                                                                                                                                                                                          |
| 2   | Tile format and compression          | Decided; spike (c)(e) pending                                                                                                                                                                                                                                                                                                                                                        |
| 3   | Data hierarchy and licence plan      | Decided; counsel items open (25.9)                                                                                                                                                                                                                                                                                                                                                   |
| 4   | HSR completeness                     | **Unknown, P0 audit required**                                                                                                                                                                                                                                                                                                                                                       |
| 5   | Budgets per tier                     | Targets set; measurement pending                                                                                                                                                                                                                                                                                                                                                     |
| 6   | Physics approach and fallback        | Decided; capsule spike pending                                                                                                                                                                                                                                                                                                                                                       |
| 7   | Environment model and time semantics | Decided (U4 answered: real instant)                                                                                                                                                                                                                                                                                                                                                  |
| 8   | Next.js integration and CSP          | Decided except C8; Turbopack decoder spike pending                                                                                                                                                                                                                                                                                                                                   |
| 9   | Hosting and manifest contract        | Decided (same-origin, repo + site, free tier); India localisation open                                                                                                                                                                                                                                                                                                               |
| 10  | Attribution text and placement       | Drafted (25.3)                                                                                                                                                                                                                                                                                                                                                                       |
| 11  | Test and benchmark plan              | Defined (28)                                                                                                                                                                                                                                                                                                                                                                         |
| 12  | MVP task graph                       | Defined (27.1)                                                                                                                                                                                                                                                                                                                                                                       |
| 13  | Reviewer sign-off                    | Round 1 (`review-round1-reviewer.md`: 4 critical, 14 important, 10 minor) and round 2 (`review-round2-reviewer.md`: no remaining critical issues, five copy-edit nits fixed after it) are done in `docs/research/`. The reviewer's own caveats stand: nothing was checked against live URLs by the reviewer, and the items listed under section 29 and 32 "not verified" remain open |

### 31.1 User decisions (answered 2026-12-17)

| ID  | Question           | Answer                                                                             | Effect on this document                                                                                                                                                 |
| --- | ------------------ | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1  | Commercial intent? | **Personal project**                                                               | Non-commercial; ODbL publication acceptable; Vercel Hobby-type plans allowed; counsel items still apply before going public                                             |
| U2  | Budget             | **Free tier only**                                                                 | Same-origin hosting first; R2/CDN optional; no paid services; free-tier limits to be re-read per host                                                                   |
| U3  | Lowest device tier | **Standard 2026 mobile and laptop; not very old hardware (e.g. old hospital PCs)** | T1 out of scope (22.1); T2-T4 supported; below-floor devices get poster + 2D map                                                                                        |
| U4  | Browser-local time | **Real instant**                                                                   | Default is the real current instant, shown with a Bengaluru-time label; the "same time of day here" button stays as an optional extra                                   |
| U5  | Look               | **Stylised-realistic now; photoreal as a long-term goal**                          | D7 stands; keep material, lighting and colour pipeline (PBR, KTX2, tone mapping, calibration) photoreal-capable so the look can be raised later without re-architecture |
| U6  | Where things live  | **Everything in this repo and website**                                            | Static files in the repo, same-origin; no separate service; ODbL offer ships with the site (21.2)                                                                       |
| U7  | Spikes             | **Approved**                                                                       | P0 (section 27) is cleared to start; this research phase itself wrote no code                                                                                           |

The remaining open items are not user decisions: counsel review (25.9) before the site is made public, and the P0 spike results.

---

## 32. References and Source Inventory

Evidence files (verbatim reports, briefs, lookups and raw transcripts): [`docs/research/`](research/)

| File                                               | Content                                   |
| -------------------------------------------------- | ----------------------------------------- |
| `00-planner.md`                                    | workstream plan and reviewer checklist    |
| `01-supervisor-gate1.md`, `02-supervisor-gate2.md` | supervisor decisions and conflict rulings |
| `ws1-geospatial-data.md`                           | WS1                                       |
| `ws2-engine-rendering.md`                          | WS2                                       |
| `ws3-procedural-generation.md`                     | WS3                                       |
| `ws4-physics-environment.md`                       | WS4                                       |
| `ws5-performance-cross-device.md`                  | WS5                                       |
| `ws6-frontend-backend-architecture.md`             | WS6                                       |
| `ws7-open-source.md`                               | WS7                                       |
| `ws8-ux-visual-design.md`                          | WS8                                       |
| `ws9-legal-licensing.md`                           | WS9                                       |
| `raw/*.jsonl`                                      | local transcripts excluded from Git       |

Key primary sources (all accessed 2026-12-17; full lists in the evidence files):

- Next.js docs, bundled: `node_modules/next/dist/docs/` (lazy-loading, server-and-client-components, content-security-policy, public-folder, turbopack)
- three.js: https://threejs.org/docs/ , https://github.com/mrdoob/three.js/releases/tag/r187 , https://threejs.org/manual/pages/webgpurenderer
- 3d-tiles-renderer: https://github.com/NASA-AMMOS/3DTilesRendererJS , https://raw.githubusercontent.com/NASA-AMMOS/3DTilesRendererJS/master/LICENSE
- three-mesh-bvh: https://github.com/gkjohnson/three-mesh-bvh
- 3D Tiles 1.1: https://github.com/CesiumGS/3d-tiles/tree/main/specification , https://docs.ogc.org/cs/22-025r4/22-025r4.pdf
- 3d-tiles-tools: https://github.com/CesiumGS/3d-tiles-tools ; gltfpack: https://github.com/zeux/meshoptimizer/blob/master/gltf/README.md ; glTF-Transform: https://gltf-transform.dev/
- Overture: https://docs.overturemaps.org/guides/buildings/ , https://docs.overturemaps.org/attribution/
- OSM: https://www.openstreetmap.org/copyright , https://osmfoundation.org/wiki/Licence/Attribution_Guidelines , https://wiki.openstreetmap.org/wiki/Simple_3D_Buildings
- ODbL: https://opendatacommons.org/licenses/odbl/1-0/ ; OSMF guidelines: https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline
- Google Open Buildings: https://sites.research.google/gr/open-buildings/ , temporal: https://sites.research.google/gr/open-buildings/temporal/
- Microsoft footprints: https://github.com/microsoft/GlobalMLBuildingFootprints ; VIDA merge: https://source.coop/vida/google-microsoft-osm-open-buildings
- Copernicus DEM: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM
- Meta canopy: https://registry.opendata.aws/dataforgood-fb-forests/ ; WorldCover: https://esa-worldcover.org/en/data-access
- Cesium: https://github.com/CesiumGS/cesium/blob/main/LICENSE.md , https://cesium.com/learn/ion/content-usage-and-attribution-guide/ ; Google 3D Tiles policy: https://developers.google.com/maps/documentation/tile/policies
- SunCalc: https://github.com/mourner/suncalc ; astronomy-engine: https://github.com/cosinekitty/astronomy ; day-length oracle: https://www.timeanddate.com/sun/india/bengaluru
- Rapier: https://rapier.rs/docs/user_guides/javascript/getting_started_js
- GPU Gems: https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-16-vegetation-procedural-animation-and-shading-crysis , https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models
- Khronos PBR Neutral: https://github.com/KhronosGroup/ToneMapping/blob/main/PBR_Neutral/README.md ; KTX guides: https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXDeveloperGuide.md
- WCAG 2.2: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html , .../target-size-minimum.html , .../dragging-movements.html
- Device and network: https://gs.statcounter.com/os-market-share/mobile/india , https://caniuse.com/webgpu , https://web3dsurvey.com/ , https://github.com/gpuweb/gpuweb/wiki/Implementation-Status
- Hosting: https://developers.cloudflare.com/r2/pricing/ , https://developers.cloudflare.com/r2/buckets/public-buckets/
- Zustand/R3F: https://r3f.docs.pmnd.rs/advanced/pitfalls , https://github.com/pmndrs/zustand
- Streets GL: https://github.com/StrandedKitty/streets-gl ; OSM2World: https://github.com/tordanik/OSM2World ; takram: https://github.com/takram-design-engineering/three-geospatial
- IRC:86-2018 (road widths): https://law.resource.org/pub/in/bis/irc/irc.gov.in.086.2018.pdf

**Not verified anywhere in this research:** Overpass counts for HSR; the official India geospatial guidelines and DPDP Rules text; the IMD season definitions; any measured mobile cost for shadows, water, AO or clouds; `3d-tiles-renderer` mobile draw-call behaviour; the local HSR roof mix; floor-height clauses of NBC/BBMP bye-laws; Google 2.5D Temporal terms (re-read); the ESA DEM licence PDF.
