# WS7: Existing open-source projects

- Local transcript: `raw/ws7-open-source.jsonl`
- Tool calls made: 49

## Brief given to the agent

You are workstream WS7 (existing open-source projects) for Project Atlas: a lightweight, realistic, browser-based 3D recreation of Bengaluru (start: HSR Layout), with aerial flight and first-person walking modes, procedural buildings from OSM/footprint data, streamed as 3D Tiles/GLB, Next.js + TypeScript frontend, FastAPI backend. Today is 2026-12-17; record access dates. Research only: write no files, install nothing. You may use Bash only if available; prefer WebFetch of raw GitHub files (LICENSE, package.json, README, key source files) rather than cloning.

Inspect REAL repositories: read the LICENSE file (give SPDX), last commit date, stars only as a hint, dependency list, and actual source for the relevant part, not just the README. VERIFIED = you fetched and read it.

Find and assess (what we can reuse or learn; not a link list):

1. OSM-to-3D in browser: OSM Buildings, Streets GL, Kepler.gl, three-geo, OSM2World, F4map-like projects, Cesium OSM Buildings, VIDA/Overture-based viewers.
2. NASA-AMMOS/3d-tiles-renderer, takram three-geospatial, Cesium examples, Google Photorealistic 3D Tiles sample code: architecture, licences, what is reusable.
3. First-person walking in Three.js (pointer lock, mobile joystick, capsule collision with three-mesh-bvh, Rapier or Ammo) in real city or large-scene projects.
4. Procedural city/building generators (OSM2World, ArcGIS CityEngine-like open alternatives, Blender OSM / BlenderGIS, Procedural building libs, osmnx, py3dtiles/pg2b3dm/3d-tiles-tools/obj2tiles/cesium-native tools): licence, maturity, output compatibility.
5. Open sky/water/cloud/atmosphere shaders and licences (watch for GPL, non-commercial, unclear licences).
6. Digital twin / city exploration projects (open-source digital twins, Minecraft-style real-world mappers like Arnis, Cities: Skylines OSM importers, Flight-sim style web projects, Cesium-based city apps).
7. Existing Bengaluru / India 3D city or OSM projects and lessons (e.g. Bengaluru 3D models, Datameet, OSM India community tooling).
8. Cesium licence reality: CesiumJS (Apache-2.0) vs Cesium ion terms vs bundled data; what is free to self-host.

Deliverable (cap ~1,800 words, <= ~40 notes). Each note:
[WS7-nn] CLAIM / EVIDENCE: direct URL (accessed; last-commit date) / STATUS: VERIFIED|UNVERIFIED|ASSUMPTION / LICENCE: SPDX + obligation / IMPACT: MVP|Future
Include a REUSE TABLE: repo URL | licence (from LICENSE file) | last commit | verdict (dependency / copy with attribution / reference only / avoid) | what exactly to reuse. End with Recommendation (ranked), Rejected, Gaps, Handoffs to WS2 (engine), WS3 (pipeline), WS4 (sim). Do not present memory as fact.

## Final report (verbatim)

WS7 REPORT (accessed 2026-12-17). Method: GitHub API `pushed_at` (a proxy for last commit; exact only for streets-gl), raw LICENSE/package.json/source via WebFetch. Fetch results were summarised by a small model, so VERIFIED means "fetched and read the summary of the file", not byte-level reading. I cloned nothing and wrote no files.

RECOMMENDATION (ranked)

1. Use NASA-AMMOS/3DTilesRendererJS (Apache-2.0) as the 3D Tiles runtime. It is a dependency, not a copy. It is the only actively maintained, R3F-ready, three-based tile streamer, and it is not tied to Cesium.
2. Use three-mesh-bvh (MIT) for walking collision. Copy the pattern from `example/characterMovement.js`.
3. Pipeline: build our own procedural-building generator from OSM/Overture footprints, and emit GLB plus 3D Tiles 1.1 with `3d-tiles-tools` (Apache-2.0) or `pg2b3dm` (MIT). Study OSM2World (MIT) for roof and `building:part` logic.
4. Sky and atmosphere: `@takram/three-atmosphere` (MIT) is a possible fit for aerial mode, but it is beta. Fall back to the three.js Sky example, or a cheap LUT sky for mobile.
5. Treat Streets GL (MIT) as a reference for architecture, not as a dependency.
6. Do not use Google Photorealistic 3D Tiles as a base layer. Do not depend on Cesium ion.

NOTES
[WS7-01] CLAIM: 3DTilesRendererJS is the best streaming runtime. Version 0.5.5. Entry points are `/three`, `/r3f`, `/core` and `/plugins`. Optional peers are three >=0.167.0, R3F ^8.17.9 || ^9, react 18/19. Hard deps are @mapbox/vector-tile, pbf and pmtiles. Plugins include Fade Transition, GeoJSON, Vector Tiles, TMS/XYZ, WMTS, Quantized Mesh and Load Region. Cache limits are hard caps (`LRUCache` maxSize/maxBytesSize), which matters for mobile memory. / EVIDENCE: https://github.com/NASA-AMMOS/3DTilesRendererJS (raw package.json and README; accessed 2026-12-17; pushed 2026-12-15) / STATUS: VERIFIED / LICENCE: Apache-2.0, keep NOTICE and the licence text / IMPACT: MVP.

[WS7-02] CLAIM: The README lists Google Photorealistic and Cesium ion as external providers that need API keys. They are not bundled. / EVIDENCE: same README / STATUS: VERIFIED / LICENCE: n/a / IMPACT: MVP.

[WS7-03] CLAIM: takram three-geospatial is MIT, but the packages are young. Atmosphere is Beta, clouds is Beta (WebGPU in progress), core and effects are Alpha. The repo says other packages are "examples, not for production". `@takram/three-atmosphere` 0.19.1 needs three >=0.170, `postprocessing` >=6.36.7, and optional R3F >=9.0.4. It also depends on astronomy-engine. It implements Bruneton precomputed scattering with LUTs from `PrecomputedTexturesGenerator` or EXR loaders. Aerial perspective and `correctGeometricError` are designed to work with 3d-tiles-renderer. / EVIDENCE: https://github.com/takram-design-engineering/three-geospatial and packages/atmosphere/package.json and README (accessed 2026-12-17; pushed 2026-05-27) / STATUS: VERIFIED / LICENCE: MIT (repo LICENSE, © 2024 Shota Matsuda). The README says "MIT except where indicated otherwise". Bruneton's original is BSD-3, which the README does not restate (UNVERIFIED). Keep the BSD-3 notice if we copy shader code. / IMPACT: MVP optional, Future for clouds.
Risk: the last push was 2026-05-27, about 7 months ago, and the API is volatile. It is a postprocessing-pipeline dependency, which is heavy on low-end mobile.

[WS7-04] CLAIM: Streets GL is the closest reference for "OSM to 3D in browser". It is TypeScript on its own WebGL2 engine, not three.js. Geometry is generated on the fly from Planetiler-made vector tiles, following the Simple 3D Buildings schema. It has deferred PBR, TAA, SSAO, SSR, an atmosphere, terrain LODs and a time of day. The README says "early development". It runs on a discrete GPU, so it is too heavy for our mobile target. Dependencies include earcut, straight-skeleton (for roofs), polybooljs, rbush, suncalc and astronomy-bundle. / EVIDENCE: https://github.com/StrandedKitty/streets-gl (README; package.json on dev; accessed 2026-12-17; last commit 2025-08-21 "Remove analytics script") / STATUS: VERIFIED / LICENCE: MIT (LICENSE, StrandedKitty 2020-2023), keep the copyright notice / IMPACT: MVP reference (roof and building-part algorithms), Future for the tile server idea.
Not verified: I did not read the actual roof or building source files.

[WS7-05] CLAIM: Streets GL's data pipeline is manual (tiles updated 2-4 times a month). Its hosted tile server tiles.streets.gl must not be relied on. We host our own. / EVIDENCE: same README / STATUS: VERIFIED / LICENCE: data is ODbL, esri terrain terms unknown / IMPACT: MVP.

[WS7-06] CLAIM: OSM2World handles the OSM 3D semantics (roofs, `building:part`, barriers, trees). Its outputs are glTF/glb, OBJ, POV-Ray and 3D Tiles. It ships as a Java library, a CLI and a JS module. It is actively maintained. / EVIDENCE: https://github.com/tordanik/OSM2World (README; accessed 2026-12-17; pushed 2026-12-14) / STATUS: VERIFIED (README); headless operation and 3D Tiles quality UNVERIFIED / LICENCE: MIT (GitHub licence API, path LICENSE.txt, "Copyright 2010-2026 OSM2World contributors"). An earlier raw `LICENSE` URL returned 404, so the file is LICENSE.txt, not LICENSE. / IMPACT: MVP for prototyping, Future as a backend batch tool.
Caveat: a Java dependency in a FastAPI stack. Run it as an offline batch step, not in the request path.

[WS7-07] CLAIM: OSM Buildings (OSMBuildings/OSMBuildings) has a mixed-licence LICENSE.md. The main component is BSD-2-Clause. It includes code fragments from osmstreetview under GPL-3.0, and roof ideas from OSM2World with no licence stated. GitHub reports NOASSERTION. Last push was 2021-04-29, so it is effectively stale. / EVIDENCE: https://github.com/OSMBuildings/OSMBuildings (LICENSE.md; accessed 2026-12-17) / STATUS: VERIFIED / LICENCE: BSD-2-Clause with a GPL-3.0 fragment, so avoid copying code / IMPACT: avoid.

[WS7-08] CLAIM: three-geo (MIT, v1.4.6-dev5, three ^0.138) targets terrain from Mapbox tiles. It is stale (last push 2025-02-25) and pinned to an old three. It only shows the concept of terrain meshes from tiles. / EVIDENCE: https://github.com/w3reality/three-geo (package.json; accessed 2026-12-17) / STATUS: VERIFIED; Mapbox key requirement UNVERIFIED / LICENCE: MIT / IMPACT: reference only.

[WS7-09] CLAIM: three-mesh-bvh's `characterMovement` example is the template for walking collision. The player is a capsule: radius 0.5 plus a `Line3` segment. Gravity is -30 and jump velocity is 10. The loop runs 5 physics sub-steps. Collision does a two-level `shapecast` (scene BVH, then per-mesh BVH). It tests each triangle with `closestPointToSegment`, pushes the capsule out when distance < radius, and detects the ground from the vertical correction (`deltaVector.y > |delta*vel.y*0.25|`). The example also uses `ObjectBVH` and `ExtendedTriangle`. A separate `physics.html` sphere example exists. / EVIDENCE: https://github.com/gkjohnson/three-mesh-bvh and example/characterMovement.js (accessed 2026-12-17; pushed 2026-12-16) / STATUS: VERIFIED / LICENCE: MIT / IMPACT: MVP.
Lesson: build a BVH per tile only for the nearby tiles that matter (ground, buildings, props). Dispose BVHs on tile unload. Note the sub-step tunnelling guard. Ground detection from the correction vector can be jittery on slopes. Stairs and ramps are not covered.

[WS7-10] CLAIM: Rapier is an alternative physics engine, not needed for walking. Rapier.js is Apache-2.0 with WASM. It makes sense for later vehicles or props. I found no real city-scale project that uses it with a 3D Tiles streamer. / EVIDENCE: https://github.com/dimforge/rapier.js (GitHub API; accessed 2026-12-17; pushed 2026-07-12) / STATUS: VERIFIED (licence only); suitability for city scale UNVERIFIED / LICENCE: Apache-2.0 / IMPACT: Future.

[WS7-11] CLAIM: I found no open-source real-city first-person project with pointer lock and a mobile joystick. A GitHub search for that returned zero results. Pointer lock is built into three's `PointerLockControls`, which I did not read. The mobile joystick is a gap. Build our own touch controller (nipplejs or custom). / EVIDENCE: GitHub search API (accessed 2026-12-17) / STATUS: UNVERIFIED (absence of evidence) / IMPACT: MVP.

[WS7-12] CLAIM: `pg2b3dm` converts PostGIS 3D geometry to 3D Tiles 1.1. It accepts Polygon, MultiPolygon, PolyhedralSurface and TIN with Z. It writes `tileset.json` plus glb or b3dm tiles, with implicit tiling (quadtree or octree) and subtrees. Attributes go in EXT_Structural_Metadata. It supports PBR materials. It ships as a .NET 8 tool, a Docker image, or release binaries, and defaults to EPSG:4978 output. / EVIDENCE: https://github.com/Geodan/pg2b3dm (README; accessed 2026-12-17; pushed 2026-11-19) / STATUS: VERIFIED / LICENCE: MIT (GitHub API; LICENSE file not read) / IMPACT: MVP, if we keep the footprint data in PostGIS.
Caveat: no mesh simplification or Draco/meshopt in the README summary (UNVERIFIED). Run `3d-tiles-tools` afterwards for compression.

[WS7-13] CLAIM: CesiumGS/3d-tiles-tools 0.5.4 is a Node CLI. Its dependencies include @gltf-transform, draco3d, gltfpack, meshoptimizer, sharp and `cesium ^1.103`. Use it for validation, upgrading, optimizing and packing (3tz). / EVIDENCE: https://github.com/CesiumGS/3d-tiles-tools (package.json; accessed 2026-12-17; pushed 2026-12-17) / STATUS: VERIFIED / LICENCE: Apache-2.0 / IMPACT: MVP (build-time only).

[WS7-14] CLAIM: `py3dtiles` is a poor fit. The Oslandia upstream is archived and moved to GitLab. The VCityTeam fork has an unclear licence (NOASSERTION), 10 stars, and was last pushed 2025-07-16. / EVIDENCE: https://github.com/VCityTeam/py3dtiles (GitHub API; accessed 2026-12-17) / STATUS: VERIFIED (API only); the upstream licence is UNVERIFIED / IMPACT: avoid for MVP. We write GLBs and tileset.json from Python directly (trimesh or pygltflib, not evaluated).

[WS7-15] CLAIM: Blender-OSM (vvoovv/blosm) has no licence in the GitHub API (null), and the repo was active on 2026-12-10. I did not read a LICENSE file, so treat it as unclear or GPL-style (UNVERIFIED). BlenderGIS (domlysz) is GPL-3.0 (API; last push 2025-12-20). / EVIDENCE: https://github.com/vvoovv/blosm and https://github.com/domlysz/BlenderGIS (GitHub API; accessed 2026-12-17) / STATUS: VERIFIED (API metadata only) / LICENCE: unclear / GPL-3.0 / IMPACT: avoid copying code. You may run them as Blender add-ons for manual hero assets only. Output from a GPL tool is generally not itself GPL, but I have not verified this for the add-ons.

[WS7-16] CLAIM: Arnis is Rust-based, builds Minecraft worlds from OSM plus elevation, and is Apache-2.0. The Luanti block mapping is LGPL-2.1+. It has no India mention and does not produce 3D Tiles. / EVIDENCE: https://github.com/louis-e/arnis (README and licence API; accessed 2026-12-17; pushed 2026-12-17) / STATUS: VERIFIED / LICENCE: Apache-2.0 / IMPACT: reference only. Its OSM tag-to-block mapping and Rust tile/chunking approach are worth reading, but I did not read its source.

[WS7-17] CLAIM: Cesium licence reality. CesiumJS is Apache-2.0 (© 2011-2026 CesiumJS Contributors), with third-party code under MIT, Apache and BSD licences. Its LICENSE.md says nothing about ion. Cesium ion is a separate paid SaaS. The Community (free) plan is for personal, non-commercial, evaluation or unfunded educational use, with a 5 GB storage cap and one user. Commercial plans are $149/month (individual) or $524/month (team). Embedding Cesium or third-party ion assets in your software needs an active ion account. Cesium says that your own uploads are yours "forever". Self-hosted ion is enterprise, quote only. / EVIDENCE: https://github.com/CesiumGS/cesium/blob/main/LICENSE.md ; https://cesium.com/learn/ion/content-usage-and-attribution-guide/ (page dated 2026) ; https://cesium.com/platform/cesium-ion/pricing/ (search snippet, not fetched) (accessed 2026-12-17) / STATUS: VERIFIED for CesiumJS and the content guide; pricing and community terms are snippet-level / LICENCE: Apache-2.0 for CesiumJS / IMPACT: MVP decision.
Free to self-host: CesiumJS, 3d-tiles-tools, cesium-native (not read), and tilesets we generate ourselves from our own or ODbL data. Not free: Cesium World Terrain, Cesium OSM Buildings, Bing, and Google assets via ion. Whether exported ion tiles can run off-ion: UNVERIFIED, get written confirmation from Cesium before relying on it.

[WS7-18] CLAIM: Google Photorealistic 3D Tiles are visualization-only. The policy forbids pre-fetching, indexing, storing or caching content except as the terms allow. It forbids bulk download, scraping, and offline use. It forbids deriving content or building 3D or terrain models from the tiles, and forbids machine extraction, image analysis, and geodata extraction or resale. Clients must obey Cache-Control. A Google logo and data attribution are required, with a "Data sources" element if space is short. We may overlay our own 3D objects only if they were not derived from the tiles. CesiumJS needs `showCreditsOnScreen: true`. This blocks harvesting heights or footprints from the tiles. Because an HSR Layout pipeline must be reproducible and cacheable, Google tiles cannot be our base. / EVIDENCE: https://developers.google.com/maps/documentation/tile/policies (accessed 2026-12-17; page date not shown) / STATUS: VERIFIED / LICENCE: proprietary / IMPACT: MVP decision.
Not verified: coverage and quality for Bengaluru. Check it in the 3d-tiles-renderer Google example, with an API key, before the Future decision.

[WS7-19] CLAIM: Overture Buildings is ODbL. It merges OSM (ODbL), Microsoft ML footprints (ODbL), Google Open Buildings (CC BY 4.0) and Esri Community Maps (CC BY 4.0). Attribution example: "© OpenStreetMap contributors, Overture Maps Foundation". Google Open Buildings v3 includes India. It is dual-licensed CC BY-4.0 or ODbL, and covers footprints only, with no height or type. / EVIDENCE: https://docs.overturemaps.org/attribution/ ; https://sites.research.google/gr/open-buildings/ (accessed 2026-12-17) / STATUS: VERIFIED / LICENCE: ODbL (share-alike on derived databases; produced works need attribution) and CC BY-4.0 / IMPACT: MVP. Plan for an attribution UI and an ODbL "produced work" review. Our rendered tiles are likely a produced work, but I have not checked this. A lawyer should check any redistributed derived database (for example the per-building attribute tables).

[WS7-20] CLAIM: I found no Bengaluru-specific open-source 3D city or height dataset. India coverage rests on OSM, Microsoft or Google footprints, and sparse heights. Datameet hosts BBMP ward boundaries (derived from OpenBangalore, ODbL per a 2016 post). A 2025 ISPRS paper says OSM footprint coverage in India is sparse and inconsistent. Heights have to be estimated, for example from floor-count tags, a road-class heuristic, or an ML model. Only one search was done, so these are leads. / EVIDENCE: https://projects.datameet.org/Municipal_Spatial_Data/ ; https://lists.openstreetmap.org/pipermail/talk-in/2022-May/003550.html ; https://isprs-annals.copernicus.org/articles/X-M-2-2025/73/2025/isprs-annals-X-M-2-2025-73-2025.pdf (via search, not fetched; accessed 2026-12-17) / STATUS: UNVERIFIED / LICENCE: ODbL / IMPACT: MVP (HSR needs a data-coverage audit first).

[WS7-21] CLAIM: Rendering the OSM and Overture footprint data the same way for any ward will require a height-estimation module. I found no existing open India-tuned model. / STATUS: ASSUMPTION / IMPACT: MVP.

REUSE TABLE
| Repo | Licence (source) | Last push | Verdict | Reuse |
| NASA-AMMOS/3DTilesRendererJS | Apache-2.0 (API; package.json) | 2026-12-15 | dependency | tile streaming, R3F bindings, fade, cache |
| takram-design-engineering/three-geospatial | MIT (LICENSE read) | 2026-05-27 | dependency (optional) or reference | atmosphere LUT sky, aerial perspective |
| gkjohnson/three-mesh-bvh | MIT (API) | 2026-12-16 | dependency + copy pattern | capsule/shapecast code from characterMovement example |
| StrandedKitty/streets-gl | MIT (LICENSE read) | 2025-08-21 | reference only | roof/building-part logic, tile schema, render-graph ideas |
| tordanik/OSM2World | MIT (LICENSE.txt via API) | 2026-12-14 | reference, optional batch tool | roof and building semantics, glTF/3D Tiles export |
| Geodan/pg2b3dm | MIT (API) | 2026-11-19 | dependency (build tool, optional) | PostGIS to 3D Tiles 1.1 |
| CesiumGS/3d-tiles-tools | Apache-2.0 (API; package.json) | 2026-12-17 | dependency (build tool) | validate, optimize, pack |
| CesiumGS/cesium | Apache-2.0 (LICENSE.md read) | 2026-12-16 | reference only | tileset behaviour (not our runtime) |
| louis-e/arnis | Apache-2.0 (API) | 2026-12-17 | reference only | OSM tag mapping, Rust chunking |
| w3reality/three-geo | MIT (package.json) | 2025-02-25 | reference only | terrain-from-tiles concept |
| OSMBuildings/OSMBuildings | BSD-2 with GPL-3.0 fragment (LICENSE.md read) | 2021-04-29 | avoid | n/a |
| vvoovv/blosm | none declared (API) | 2026-12-10 | avoid | manual Blender use only |
| domlysz/BlenderGIS | GPL-3.0 (API) | 2025-12-20 | avoid | manual Blender use only |
| VCityTeam/py3dtiles | NOASSERTION (API) | 2025-07-16 | avoid | n/a |
| dimforge/rapier.js | Apache-2.0 (API) | 2026-07-12 | dependency, Future | physics for vehicles/props |

REJECTED

- Google Photorealistic 3D Tiles as base layer: no caching or offline use, no derived data, attribution is mandatory.
- Cesium ion Community plan for production: non-commercial and evaluation only. Paid plans and self-hosting are separate commercial products.
- OSM Buildings (GPL fragment, stale), py3dtiles (unclear licence and archived upstream), GPL Blender add-ons as code sources.
- Full Streets GL stack: a discrete GPU is needed and it is not three.js.

GAPS (not researched or unverified)

- Not inspected: Kepler.gl, F4map-like projects, VIDA-based viewers, obj2tiles, cesium-native, osmnx, CityEngine alternatives, procedural-building libraries.
- Sky, water and cloud shader licences beyond takram: the three.js Sky and Water examples (MIT per three, not verified), Bruneton's BSD-3 notice, and any Shadertoy-derived shaders (often CC BY-NC-SA, which is non-commercial). Check the licence of every shader before copying.
- Mobile joystick, pointer-lock behaviour and Rapier at city scale.
- Bengaluru/HSR OSM coverage and tag quality (heights, `building:levels`). Run an Overpass count for HSR.
- Whether exported ion tiles can be served off-ion, and Cesium pricing (snippet only).
- Last-commit dates are GitHub `pushed_at`, which can include non-default branches.

HANDOFFS

- WS2 (engine): R3F plus 3d-tiles-renderer `/r3f`. Pin three >=0.170 if using takram atmosphere. Wire up `LRUCache` byte caps, fade transitions and `three-mesh-bvh` per-tile BVHs. The walking collision loop follows the characterMovement example, and the touch joystick is ours to write. Consider moving the atmosphere LUTs to prebuilt EXR for mobile. Add an attribution UI (OSM, Overture, ODbL).
- WS3 (pipeline): the footprint sources are OSM, Overture and Google Open Buildings (ODbL-compatible). Add height estimation. Generate GLBs with a custom Python generator, using OSM2World as the rule reference. Tile with pg2b3dm (needs PostGIS) or custom code, then optimize with 3d-tiles-tools (meshopt/Draco). Output 3D Tiles 1.1 with implicit tiling. Audit HSR data coverage first.
- WS4 (sim): capsule radius 0.5, gravity -30 (we can tune), jump 10, 5 sub-steps. Use ground tiles' BVHs only. Rapier is not needed for the MVP.

## Web lookups made (audit trail)

- WebFetch: https://api.github.com/repos/NASA-AMMOS/3DTilesRendererJS
- WebFetch: https://api.github.com/repos/takram-design-engineering/three-geospatial
- WebFetch: https://api.github.com/repos/StrandedKitty/streets-gl
- WebFetch: https://api.github.com/repos/gkjohnson/three-mesh-bvh
- WebFetch: https://api.github.com/repos/tordanik/OSM2World
- WebFetch: https://api.github.com/repos/louisvtcn/arnis
- WebFetch: https://raw.githubusercontent.com/takram-design-engineering/three-geospatial/main/LICENSE
- WebFetch: https://github.com/takram-design-engineering/three-geospatial
- WebFetch: https://raw.githubusercontent.com/NASA-AMMOS/3DTilesRendererJS/master/README.md
- WebFetch: https://raw.githubusercontent.com/StrandedKitty/streets-gl/dev/LICENSE
- WebFetch: https://raw.githubusercontent.com/StrandedKitty/streets-gl/dev/package.json
- WebFetch: https://raw.githubusercontent.com/gkjohnson/three-mesh-bvh/master/README.md
- WebFetch: https://api.github.com/repos/Beakerboy/Blender-OSM
- WebFetch: https://api.github.com/repos/Geodan/pg2b3dm
- WebFetch: https://api.github.com/repos/VCityTeam/py3dtiles
- WebFetch: https://api.github.com/repos/CesiumGS/3d-tiles-tools
- WebFetch: https://api.github.com/repos/louis-e/arnis
- WebFetch: https://api.github.com/repos/OSMBuildings/OSMBuildings
- WebFetch: https://api.github.com/repos/w3reality/three-geo
- WebFetch: https://api.github.com/repos/CesiumGS/cesium
- WebFetch: https://raw.githubusercontent.com/OSMBuildings/OSMBuildings/master/LICENSE.md
- WebFetch: https://api.github.com/repos/vvoovv/blosm
- WebFetch: https://api.github.com/repos/domlysz/BlenderGIS
- WebFetch: https://raw.githubusercontent.com/louis-e/arnis/main/README.md
- WebFetch: https://github.com/CesiumGS/cesium/blob/main/LICENSE.md
- WebSearch: Cesium ion terms of service free community commercial plan limits self-host 3D Tiles
- WebSearch: Google Map Tiles API Photorealistic 3D Tiles policies restrictions caching offline attribution
- WebFetch: https://raw.githubusercontent.com/gkjohnson/three-mesh-bvh/master/example/characterMovement.js
- WebFetch: https://raw.githubusercontent.com/tordanik/OSM2World/master/README.md
- WebSearch: Bengaluru 3D city model OpenStreetMap buildings height data India open source project
- WebFetch: https://github.com/StrandedKitty/streets-gl
- WebFetch: https://raw.githubusercontent.com/w3reality/three-geo/master/package.json
- WebFetch: https://raw.githubusercontent.com/Geodan/pg2b3dm/master/README.md
- WebFetch: https://raw.githubusercontent.com/NASA-AMMOS/3DTilesRendererJS/master/package.json
- WebFetch: https://raw.githubusercontent.com/tordanik/OSM2World/master/LICENSE
- WebFetch: https://raw.githubusercontent.com/takram-design-engineering/three-geospatial/main/packages/atmosphere/package.json
- WebFetch: https://docs.overturemaps.org/attribution/
- WebFetch: https://api.github.com/repos/dimforge/rapier.js
- WebFetch: https://sites.research.google/gr/open-buildings/
- WebFetch: https://api.github.com/repos/tordanik/OSM2World/license
- WebFetch: https://raw.githubusercontent.com/CesiumGS/3d-tiles-tools/main/package.json
- WebFetch: https://api.github.com/repos/StrandedKitty/streets-gl/commits?per_page=1
- WebFetch: https://api.github.com/repos/louis-e/arnis/license
- WebFetch: https://raw.githubusercontent.com/takram-design-engineering/three-geospatial/main/packages/atmosphere/README.md
- WebFetch: https://developers.google.com/maps/documentation/tile/policies
- WebFetch: https://cesium.com/learn/ion/content-usage-and-attribution-guide/
- WebSearch: Datameet Bangalore OSM buildings height GitHub Bengaluru open data ward boundaries footprints
- WebFetch: https://api.github.com/search/repositories?q=three.js+first+person+pointer+lock+three-mesh-bvh+capsule+city&sort=stars&per_page=6
