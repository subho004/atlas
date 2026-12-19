# Planner: research workstream breakdown

- Local transcript: `raw/00-planner.jsonl`
- Tool calls made: 8

## Brief given to the agent

Goal: produce a research work breakdown for Project Atlas, a browser-based realistic interactive 3D recreation of Bengaluru (start: HSR Layout, expand city-wide later). Nothing will be coded in this phase; the output is one doc, docs/technical_research_and_architecture.md, that a separate coding-agent harness can implement from without redoing research.

Context: read ./docs/initial_plan.txt (the user's initial plan: React+TS, CesiumJS, Three.js, Rapier, Zustand, 3D Tiles+GLB, OSM + Google Open Buildings/Microsoft footprints, Cesium terrain, FastAPI, in-memory spatial store; procedural extrusion; own 3D Tiles pipeline; two modes: flying + first-person walking; time defaults to browser-local time, customizable date/season, sun/shadows/reflections/water/wind; user picks spawn location or random spawn; every theme/design/color choice must be validated via web research of articles/forums/visual references). The repo is a fresh Next.js 16 + React 19 + TS + Tailwind 4 app (see ./.github/copilot-instructions.md and package.json); backend is a separate FastAPI repo. Those initial choices are preferences, not decisions: the research must test them, especially whether CesiumJS + Three.js together is justified vs a single engine.
Hard requirements: lightweight but visually excellent, works on all devices (low-end mobile to high-end desktop, touch + mouse/keyboard), performance and memory budgets are core, licensing/legal review is mandatory (OSM ODbL, imagery, Google, Microsoft, Indian government data, terrain, 3D assets), distinguish verified facts from assumptions, direct URLs for every source, MVP vs future clearly separated, document data gaps for HSR explicitly.

Required specialist workstreams (the user mandated these 7): 1 Geospatial data (OSM, Open Buildings, Microsoft, Bhuvan/ISRO, govt portals, imagery, DEMs, lakes/parks, metro/bus/rail; per source coverage, resolution, licence, download, HSR completeness; data hierarchy). 2 3D engine/rendering (Cesium, Three, R3F, Babylon, others, WebGPU/WebGL, 3D Tiles, LOD, shadows, water, atmosphere, clouds, shaders, Next.js integration). 3 Procedural city generation (footprint to mesh, heights, roofs, facades, roads, vegetation, street furniture, GLB/3D Tiles generation, tilers: GDAL, PostGIS, Tippecanoe, py3dtiles, etc.; what needs real assets). 4 Physics and environment simulation (sun position, seasons, shadows, sky, water, wind, weather, clouds; PBR vs plausible vs accurate; exactly where Rapier is needed). 5 Performance and cross-device (budgets, device profiles, streaming, compression KTX2/Draco/meshopt, workers, OffscreenCanvas, adaptive quality, thermal, touch controls, measurable thresholds). 6 Frontend/backend architecture (Next.js App Router SSR boundaries, Cesium asset/worker config, Zustand, FastAPI responsibilities, spatial index options: in-memory vs SQLite/SpatiaLite vs PostGIS vs FlatGeobuf/PMTiles vs static assets, CDN, hosting). 7 Existing open-source projects (inspect real repos and licences; what to reuse).
You may propose additional workstreams if justified (e.g. UX/visual design validation of theme and colour, legal/licensing consolidation, spawn-location UX) — say why each earns its place; do not proliferate.

Deliver, concisely: (a) final workstream list with owner role, exact scope boundaries to avoid overlap, 6-10 concrete research questions each, (b) dependency graph: which can run in parallel, which need another's output, (c) shared decisions the supervisor must resolve across workstreams (e.g. Cesium vs Three, physics scope, data store), (d) expected deliverable format for each researcher (compact notes: claim, evidence URL, verified/unverified, licence), capped so the supervisor can merge them, (e) the reviewer checklist and when to loop back. Read-only: do not modify files.

## Final report (verbatim)

Research work breakdown for Project Atlas. Nothing was searched on the web, so every technical fact below is a hypothesis for the researchers to verify. I read initial_plan.txt, copilot-instructions.md, AGENT_GUIDE.md, global/instructions.md and package.json. Not read: the other .github/instructions/* files and ci.yml. There is no REPO_MAP.md.

REPO CONSTRAINTS

- Next 16.5.3, React 19.3.1, Tailwind 4, pnpm (package.json:17-19,41).
- Researchers must read node_modules/next/dist/docs/ before any Next claim (copilot-instructions.md:9).
- Every claim needs a fetched source with date and version, and the report must say what was verified (copilot-instructions.md:21-27).
- Max 4 concurrent sub-agents; only researcher may fan out one level (AGENT_GUIDE.md:52-54). So run in waves.
- Secrets never NEXT_PUBLIC_; only src/lib/env.ts reads process.env (copilot-instructions.md:122-125). This matters for Cesium ion or map tokens.
- The "no hardcoded hex" rule (copilot-instructions.md:118) applies to UI chrome only, not the 3D scene palette.

(a) FINAL WORKSTREAMS (WS1-WS7 are the user's seven; WS8 and WS9 are added)
Each lists owner role, owns / does not own, and research questions (shortened here; each is a verifiable question).

WS1 Geospatial data (GIS analyst). Owns: sources, coverage, resolution, licence, download, HSR completeness, data hierarchy and conflation. Not: mesh gen (WS3), legal verdict (WS9), storage format (WS6).
1 OSM HSR counts: buildings, with height/levels, roads by class, landuse, water, trees (cite Overpass/Geofabrik query; bbox ~12.90-12.93N, 77.62-77.66E, verify).
2 Google Open Buildings v3: coverage, confidence, 2.5D temporal height raster in India; added value vs OSM.
3 Microsoft footprints India: licence, heights, overlap with Google.
4 Bhuvan/ISRO, Survey of India, Karnataka GIS, BBMP/BDA: offerings, resolution, licence, download; redistributable or view-only.
5 DEMs (Copernicus GLO-30, SRTM, ALOS, NASADEM, CartoDEM, Cesium World Terrain): resolution, accuracy, licence, DSM vs DTM at HSR.
6 Lakes/parks/trees (Agara, Bellandur, Sarakki, BDA parks, canopy, WorldCover): what is in OSM, what is missing.
7 BMTC/Namma Metro/rail: GTFS/OSM availability, licence, quality.
8 Imagery (Sentinel-2, NICFI, Maxar open data, govt): usable for ground texture vs not redistributable.
9 Data hierarchy per attribute (footprint, height, roof, use, name) with fallback chain and confidence flag.
10 Volume figures for the HSR extract (feeds WS5/WS6). Extra output: HSR gap table (layer, source, completeness, how measured, gap, mitigation).

WS2 3D engine and rendering (graphics engineer). Owns: engine choice, 3D Tiles client, LOD, shadows, atmosphere/clouds (rendering side), WebGL2/WebGPU, Next integration of the renderer. Not: sim maths (WS4), compression/budgets (WS5), tile server (WS6).
1 Cesium vs Three.js (+ 3d-tiles-renderer) vs R3F vs Babylon vs deck.gl/MapLibre: measured bundle size, floating-origin precision, 3D Tiles support, maintenance, licence.
2 Can Cesium and Three share one canvas/context? Cost of interop (two loops, depth). Evidence for/against the combo.
3 WebGPU status in Safari/Chrome/Android in late 2026; fallback policy; TSL benefit vs WebGL2.
4 City shadow technique: CSM vs baked AO vs cheap sun-aware.
5 Cheap good water: planar reflection vs SSR vs cube probe, wave animation.
6 Sky/atmosphere/cloud options and mobile cost (analytic sky, precomputed scattering, raymarched clouds, billboards).
7 LOD and culling with 3D Tiles (SSE, instancing, impostors).
8 Fit with Next 16/React 19: client leaf, next/dynamic, Turbopack WASM/worker bundling, Cesium static asset config if it survives.
9 Ground-level look for first-person at 1.7 m.

WS3 Procedural city generation (pipeline engineer). Owns: offline vector to mesh/tile pipeline, heights, roofs, facades, roads, vegetation, furniture, GLB/3D Tiles output, tilers, list of what needs real assets. Not: sourcing (WS1), compression settings (WS5), runtime LOD (WS2).
1 Robust footprint to mesh (earcut, cleaning, OSM building parts, multipolygons) and libraries/licences.
2 Height inference for India (levels x floor height, Open Buildings heights, heuristics) with uncertainty flag.
3 Roof handling; how many roof types are worth MVP.
4 Cheap facades (atlas, trim sheet, shader windows, vertex colour) and the Bengaluru look (references to WS8).
5 Roads from OSM lines (ribbons, lane widths, intersections, footpaths, markings, terrain draping).
6 Vegetation (instanced trees, canopy rasters) and feasible street furniture.
7 Tilers compared: py3dtiles, ion tiler, 3d-tiles-tools, pg2b3dm, custom tileset.json, GDAL, PostGIS, Tippecanoe; licence, maturity, client compatibility; is hand-written tileset easier at HSR scale.
8 What needs real assets (landmarks, signage, vehicles, people), permissive sources (Kenney, Poly Haven, Quaternius, CC0), MB cost.
9 Reproducibility: one command regenerates HSR; CI checks.

WS4 Physics and environment simulation (simulation engineer). Owns: sun/moon position, seasons at ~13N, per-time-of-day lighting parameters, water, wind, weather, accurate vs plausible boundary, exactly where Rapier is needed. Not: rendering implementation (WS2), budgets (WS5).
1 Sun library/algorithm (SunCalc, NREL SPA, astronomy-engine): accuracy, size, licence; timezone handling (browser-local default vs IST).
2 Season/date to Bengaluru climate (summer, SW monsoon, NE monsoon, winter) into visual params; IMD/climate sources.
3 Lightest credible lighting (PBR, analytic sun, sky-derived IBL); what must be accurate vs plausible.
4 Day/night: sunset, stars, street lights, emissive windows.
5 Cheap wind (vertex sway, water noise; no sim).
6 Rain/fog/weather cost; MVP vs Future.
7 Where Rapier is truly needed (walk-mode capsule vs buildings/furniture) vs custom capsule + three-mesh-bvh raycasts; WASM size and init cost; rule out flying/rendering.
8 Collider set from city data (merged simplified, per tile, on demand) and memory cost.

WS5 Performance and cross-device (performance engineer). Owns: budgets, device tiers, adaptive quality, compression, workers, input, thermal, thresholds. Not: engine (WS2) or tiler (WS3); consumes both.
1 3-4 device tiers with real examples and signals (detect-gpu, deviceMemory, hardwareConcurrency, DPR); fps, triangle, draw call, texture memory targets with sources.
2 Draco vs meshopt, KTX2 UASTC vs ETC1S: decoder WASM size and mobile decode time; recommended pair.
3 Download budget for first view and for an HSR session, justified with India mobile network data (Opensignal/TRAI).
4 Tile streaming and bounded memory (HTTP/2-3, range requests, service worker, IndexedDB, cache caps, dispose discipline).
5 Workers/OffscreenCanvas benefits and Safari/Android caveats.
6 Adaptive quality (resolution scaling, toggles, LOD bias), thermal throttle detection, hysteresis.
7 Touch controls (virtual joystick, look-drag, pinch), pointer lock, gamepad optional, iOS quirks, accessibility.
8 Measurement harness (Playwright throttling, tracing, renderer.info, measureUserAgentSpecificMemory) with pass/fail per tier.
9 Core Web Vitals and loading (poster, progressive reveal, SSR shell contents). Extra output: budget table.

WS6 Frontend/backend architecture (full-stack architect). Owns: App Router boundaries, heavy bundle loading, static assets/workers config, Zustand shape, FastAPI role, spatial index options, CDN/hosting, token handling. Not: engine (WS2), tiler (WS3).
1 Server vs client split using repo's feature-first layout (copilot-instructions.md:69-93).
2 Serving tiles/GLB/WASM/KTX2/workers: public/ vs CDN/object storage; Turbopack worker/WASM caveats.
3 Zustand contents vs per-frame data outside React; R3F+Zustand pitfalls.
4 FastAPI role at MVP vs Future; evidence it is needed at all for MVP.
5 Spatial store: in-memory (STRtree) vs SQLite/SpatiaLite vs PostGIS vs FlatGeobuf vs PMTiles vs static tiles; size, latency, ops, cost, city-wide scaling, migration path.
6 Hosting/CDN (Cloudflare R2/Pages, Vercel, Netlify, S3+CloudFront, VPS): egress, range support, free-tier limits.
7 Data flow when tiles bypass Next; CSP for workers/WASM/blob (bundled content-security-policy.md), data/security instruction files.
8 Tile versioning, cache headers, invalidation.

WS7 Open-source projects (OSS scout). Owns: inspecting real repos (licence file, last commit, code not README) and reuse/reference/avoid verdict. Not: engine selection (feeds WS2).
1 OSM-to-3D browser projects (OSM Buildings, Streets GL, Kepler, three-geo, OSM2World, 3d-tiles-renderer, Cesium OSM Buildings, others).
2 First-person walking city projects in Three.js and their licences.
3 Procedural city/building generators (osmnx, OSM2World, etc.) that fit the pipeline.
4 Open sky/water/cloud shaders (takram three-geospatial, drei Sky, Three examples): licence, GPL or non-commercial traps.
5 3D Tiles tooling (3d-tiles-tools, py3dtiles, obj2tiles, pg2b3dm): licence, state, output compatibility.
6 Cesium licence reality: Apache library vs ion services/data terms; Google 3D Tiles sample code.
7 Existing Bengaluru/India 3D projects and lessons.
8 Verdict table: dependency / copy with attribution / reference / avoid, with obligations.

WS8 UX and visual design validation (added). Why: initial_plan.txt:32 mandates web-validated theme/colour/design choices, a different skill from engine research, and it also covers spawn UX (initial_plan.txt:30), which would otherwise have no owner (so no separate spawn workstream). Owns: scene look (palette, grading, materials, Bengaluru character), UI theme tokens, accessibility, spawn picker UX, onboarding, mobile control layout, date/time/season control look, attribution placement. Not: technique (WS2, WS4).
1 Street-level references of HSR/Bengaluru (building colours, roads, trees, signage, light by season/time); copyright status of each.
2 Realistic vs stylised vs painterly precedents in web city projects; best look per MB.
3 Tone mapping and grading per time of day (ACES vs AgX vs Neutral), before/after.
4 UI themes (dark HUD, light, glass), at least 3 compared, WCAG 2.2 AA over a bright moving background.
5 Spawn selection (search, 2D map pick, landmarks, random re-roll, near-me geolocation); privacy/permissions; out-of-coverage behaviour.
6 Touch/keyboard control layouts and first-run hints vs precedents.
7 Date/time/season control design; browser time default; "reset to now".
8 Where to show attribution without clutter (with WS9).

WS9 Legal and licensing consolidation (added; supervisor plus one researcher, late). Why: each workstream sees only its own sources, and ODbL share-alike across merged OSM/Microsoft/Google data only shows when combined; mostly consolidation, so small. Owns: single licence matrix, derivative/produced-work analysis, attribution text, Indian regulatory points. Not: gathering licence texts (each workstream records URLs).
1 Do tiles built from OSM count as a produced work; ODbL attribution; share-alike impact when merging OSM + Microsoft + Google footprints (verify Google licence).
2 Cesium World Terrain/ion imagery/Google Photorealistic Tiles: allowed use, caching/derivation limits, attribution/logo rules.
3 India: Geospatial Data Guidelines 2021, Survey of India/Bhuvan terms, sensitive sites near HSR, boundary display, geolocation privacy.
4 Licences of assets, fonts, textures, HDRIs, and all npm dependencies.
5 Where notices live (credits panel, NOTICE file, tile metadata).
6 MVP blockers vs Future risks vs needs-a-lawyer. Wording: "no blocker found in public terms as of <date>, not legal advice".

(b) DEPENDENCY GRAPH
Wave 1 parallel (4 agents): WS1, WS2, WS7, WS8. WS7 feeds WS2/WS3 afterwards; recheck WS2 verdict against WS7 at G1.
G1 supervisor gate: engine shortlist, tile format, terrain, data hierarchy, visual direction, WebGPU policy, ask the user the open questions.
Wave 2 parallel (4 agents): WS3 (needs WS1 hierarchy+volumes, WS2 client, WS8 look; passes tile format, mesh complexity, real-asset list), WS4 (needs WS2, WS8; passes environment params and Rapier verdict), WS5 (needs WS2, WS3 sizes, WS1 volumes; can start tiers/compression early; passes budgets everyone must meet), WS6 (needs WS2, WS1, WS3 outputs, WS4 Rapier verdict; can start from static-first hypothesis).
G2 supervisor merge and conflict resolution (loop back if a design exceeds WS5 budgets).
Wave 3: WS9 (needs source and asset lists from all; each researcher records a licence field from wave 1 so this is consolidation), then reviewer, loop back if needed, final doc.
WS3, WS5 and WS6 share the tile-format decision, which is why they sit behind G1 and are not run in wave 1.

(c) SHARED DECISIONS FOR THE SUPERVISOR
D1 Engine: single Three/R3F stack vs Cesium vs Cesium+Three (inputs WS2, WS7, WS5; G1). Leading hypothesis to test: single Three.js on a local projected frame with 3d-tiles-renderer for a ~10 km2 bounded city.
D2 Tile/asset format (3D Tiles vs GLB chunks vs custom) and compression pair (WS2, WS3, WS5; G1/G2).
D3 Terrain: Cesium World Terrain vs self-built from Copernicus etc. (WS1, WS9, WS2; G1).
D4 Building data hierarchy and ODbL strategy (WS1, WS9, WS3; G1).
D5 Physics scope: Rapier vs custom capsule + BVH, what runs in a worker (WS4, WS5, WS6; G2).
D6 Data store: static tiles/PMTiles/FlatGeobuf vs SQLite/PostGIS vs in-memory (WS6, WS1; G2). Leading hypothesis: static-first, FastAPI only for light APIs.
D7 Visual direction and palette, tone mapping (WS8, WS2, WS4, WS5; G1 direction, G2 final).
D8 Device tiers, budgets, quality ladder (WS5 plus all; G2).
D9 WebGPU policy: WebGL2 baseline with optional WebGPU vs WebGL2 only (WS2, WS5; G1).
D10 Hosting/CDN (WS6, WS9; G2).
D11 MVP vs Future cut line (all; G2).
D12 Token/secret handling for third-party services (WS6, WS9; G2).
Researchers give ranked recommendations, not final choices.

Questions for the user (bring at G1): public/commercial vs personal project; monthly budget and whether paid Cesium ion/Google Map Tiles is acceptable; device floor (e.g. 3 GB Android 2020+, iOS Safari first-class?); may research recommend dropping CesiumJS; any FastAPI repo constraints; Google 3D Tiles as benchmark only or runtime layer; tolerance for stylised over photoreal.
Assumptions used unless the user objects: non-commercial/early-stage low budget; "realistic" = convincing stylised-realistic, not photogrammetry; "physics accurate" = astronomically correct sun/season, plausible rest; first release ~10 km2 HSR.

(d) DELIVERABLE FORMAT FOR RESEARCHERS (cap ~1,500 words and ~40 note lines per workstream)
Each note:
[WSn-xx] CLAIM: one sentence
EVIDENCE: direct URL to the fetched page (accessed YYYY-MM-DD; source version/date)
STATUS: VERIFIED | UNVERIFIED | ASSUMPTION
LICENCE: SPDX id or terms plus obligation, or n/a
IMPACT: decision D# or task, MVP|Future
Rules: VERIFIED means page fetched and read, not a snippet; second source for anything that would change a decision; measurements need method/command; URLs must be direct (no search pages/homepages). Each workstream ends with Recommendation (ranked, with kill criterion), Rejected alternatives, Gaps/unknowns, Handoffs. Extra tables: WS1 HSR gap table; WS5 budget table (tier, devices, fps, triangles, draw calls, GPU MB, JS heap MB, initial download, test); WS7 reuse table (repo URL, licence from licence file, last commit, verdict, what to reuse); WS8 reference board with licence status.
Final doc sections: summary and decision records D1-D12, architecture, per-workstream findings, licence matrix, HSR gap table, budgets, MVP task graph in AGENT_GUIDE.md:94-99 format (task, needs, passes on, files, failing-capable check), Future roadmap, risks, open questions, source index.

(e) REVIEWER CHECKLIST (gets merged doc plus acceptance criteria, not researcher reasoning; AGENT_GUIDE.md:104,116-118)
1 Every claim tagged; spot-check at least 10 VERIFIED URLs; search pages/homepages/dead links fail.
2 All 12 decisions have a record with a rejected alternative; D1 explicitly tests Cesium+Three vs single engine with evidence.
3 Licence matrix covers OSM, Google, Microsoft, Indian government data, imagery, DEMs, Cesium/ion, Google 3D Tiles if mentioned, runtime libs, assets/fonts/HDRIs; attribution text and share-alike analysis; no "free" without a licence URL.
4 HSR gap table present with measurement and mitigation per gap.
5 Per-tier numbers with source or flagged assumption, test method named, GPU and JS memory covered.
6 Rapier placed exactly or removed with reason.
7 Browser-local time default, date/season customisable, "accurate" bounded; sun, shadow, reflection, water, wind each with method and cost.
8 Flying and walking on touch and mouse/keyboard; spawn pick and random spawn specified.
9 Colour/theme choices cite visual evidence and at least two compared alternatives; UI contrast vs WCAG 2.2 AA.
10 MVP vs Future separated, no MVP task depends on a Future item, no cycles, each task has needs/passes on/files/check.
11 Architecture fits repo rules (App Router, feature-first, no NEXT_PUBLIC secrets, env only via src/lib/env.ts); Next 16 claims come from bundled docs.
12 No contradictions across sections.
Loop back: missing evidence for a decision (one question to the owning researcher); a design exceeding WS5 budgets (return to WS2/WS3 for a cheaper option); a licence blocker from WS9 (return to WS1/WS3 for a replacement source, rerun D3/D4); tie on a fact only code can answer (propose a small time-boxed spike, but ask the user first because this phase is no-code). Max 2 review rounds; after 3 failed attempts on the same problem, stop and ask the user (AGENT_GUIDE.md:119). Each loop goes to one researcher with one question.

RISKS: unreliable or stale sources (today is 2026-12-17, so record access dates and versions); thin OSM height data in Indian cities leading to a repetitive look; ODbL entanglement across merged footprint sources (flag at G1); scope creep (cap additions at WS8, WS9); token cost (if tight, fold WS7 into WS2/WS3 and cut to top 6 questions each); unchecked "verified" labels.
OUT OF SCOPE: any code, config, packages, prototypes (unless user approves a spike); editing existing repo files or the FastAPI repo; city-wide implementation plan beyond a Future roadmap; legal advice; final art assets or mockups.

Files: ./docs/initial_plan.txt, ./.github/copilot-instructions.md, ./.github/AGENT_GUIDE.md, ./package.json. Output to be produced by the supervisor: ./docs/technical_research_and_architecture.md

## Web lookups made (audit trail)
