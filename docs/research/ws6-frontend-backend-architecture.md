# WS6: Frontend, backend and application architecture

- Local transcript: `raw/ws6-frontend-backend-architecture.jsonl`
- Tool calls made: 69

## Brief given to the agent

You are workstream WS6 (frontend, backend and application architecture) for Project Atlas: a lightweight browser-based 3D recreation of Bengaluru (HSR Layout first, then more of the city). Frontend repo: . (Next.js 16.5.3 App Router, React 19.3, Tailwind 4, pnpm; READ .github/copilot-instructions.md and the .github/instructions/*.md files first: feature-first layout, server-only DAL, env only via src/lib/env.ts, no NEXT_PUBLIC secrets, CSP rules). Before making Next.js claims, read the docs bundled at node_modules/next/dist/docs/. Backend: a separate FastAPI repo at fastapi-backend-setup (read-only; read its .github/copilot-instructions.md for conventions: response envelope, /api/v1, async SQLAlchemy). Today is 2026-12-17; record access dates and versions. Research only: write no files, install nothing. Use WebSearch/WebFetch; VERIFIED = fetched and read. Direct URLs only. Also read ./docs/research/ (01-supervisor-gate1.md, ws1, ws2, ws7, ws8 reports) and build on them.

Provisional: single Three.js + 3d-tiles-renderer client-only leaf; tiles are static GLB/3D Tiles 1.1 built offline; Cesium dropped from MVP; Overture + OSM data processed offline.

Questions:

1. Server/client split under this repo's rules: what is a Server Component (shell, metadata, spawn picker data), what is the client engine leaf, how next/dynamic ssr:false is used (only in client components per bundled docs), Suspense/loading, route structure (e.g. /, /explore, share-links with ?lat&lng&t), and where Zustand lives.
2. Serving large static assets (tiles, GLB, KTX2, WASM, workers): public/ vs separate origin/CDN/object storage; Turbopack worker/WASM bundling caveats from bundled docs; cache headers (immutable hashed tiles), CORS for a tile origin, range requests, brotli, tile versioning/invalidation.
3. Zustand: what belongs in a store (mode, environment state, selection, UI) versus per-frame data kept in refs/outside React; R3F+Zustand pitfalls; transient updates; recommended store slices and update rates; persistence (localStorage) and URL state.
4. What FastAPI does at MVP versus Future; produce evidence whether a backend is needed at all for the MVP (static-first) and what the minimum useful API is (e.g. search/geocode of POIs, spawn-point list, building info on click, feature flags, analytics); how it would follow the existing backend conventions (envelope, /api/v1, URLs not ending in an id).
5. Spatial storage options compared with sizes/latency/ops/cost/scaling: in-memory STRtree/Shapely/rtree, SQLite+SpatiaLite/R-Tree, PostgreSQL+PostGIS, FlatGeobuf, PMTiles, GeoParquet+DuckDB, static pre-generated JSON tiles. For HSR (~15-30k buildings est.) and city-wide (est. 1-2M buildings; state assumption) which is the simplest that scales; migration path; query types needed (click picking, POI search, nearest-walkable-spawn, bbox).
6. Hosting/CDN: Cloudflare R2/Pages/Workers, Vercel, Netlify, S3+CloudFront, Hetzner/VPS; egress cost, free-tier limits, range-request support, India edge presence/latency, and India data-localisation implications (WS1-15 unverified) - flag as legal item, don't conclude.
7. Security and CSP for workers/WASM/blob, token and secret handling (no NEXT_PUBLIC secrets; any third-party keys e.g. geocoding or tiles), rate limiting for the API, privacy for geolocation (spawn 'near me'), cookie needs (likely none at MVP).
8. Data/ingestion pipeline hosting: where offline builds run (local script, GitHub Actions, a worker), artefact versioning, reproducibility, manifest format (a tiny JSON manifest the client loads first listing regions, tileset URLs, versions, attribution), how new regions (neighbourhoods) are added without changing client code.
9. Background processing and API scalability (queue need? probably none at MVP), observability (logging with request id joining frontend and backend per the repo rules).
10. Proposed repo/module layout for this frontend following the feature-first rules, and the contract between frontend and tiles/manifest/API (describe types, do not write code).

Deliverable (cap ~1,800 words, <= ~45 notes). Each note: [WS6-nn] CLAIM / EVIDENCE: direct URL or file path (accessed date; version) / STATUS: VERIFIED|UNVERIFIED|ASSUMPTION / LICENCE / IMPACT: MVP|Future. Include a spatial-storage comparison table and a hosting comparison table. End with Recommendation (ranked, kill criterion), Rejected alternatives, Gaps, Handoffs. Do not present memory as fact. Finish by calling SubagentHandback only if that tool is available to you; otherwise return the report as your final message.

## Final report (verbatim)

WS6 report: frontend, backend and application architecture. Access date for all items is 2026-12-17. I did the research myself with no workers, wrote no files and installed nothing. The coordinator should save this text into the audit sub-folder.

RECOMMENDATION (ranked)

1. Ship static-first with no FastAPI call at MVP.
   - The client loads a tiny manifest.json, then the 3D Tiles tileset.
   - POI search, the spawn list and building info are static artefacts built offline.
   - Tiles go on Cloudflare R2 behind a custom domain. The Next.js app goes on any Node or static host. Tiles stay out of public/.
2. Server and client split.
   - / and /explore are Server Components. They fetch the manifest through a server-only DAL and pass plain props to one "use client" loader.
   - The loader uses next/dynamic with ssr:false to load the Three.js leaf.
   - Zustand holds low-rate UI and mode state only. Per-frame data stays in refs and engine objects.
3. Spatial storage: static pre-generated tiles plus a build-time STRtree. Add PMTiles or FlatGeobuf only if the city-wide search index outgrows JSON. Move to PostGIS only when writes, user data or dynamic queries appear.
4. FastAPI becomes useful when there is user state: saved places, flags, analytics ingest or a geocoder proxy. Keep the contract ready but don't build it for MVP.

Kill criterion: revisit static-first if any of these holds after the HSR spike.

- p95 manifest-plus-first-tile time exceeds 3 s on a 4G profile from Bengaluru.
- Per-building info cannot fit in tile metadata or sidecars at under about 20% of tile bytes.
- Legal review requires India-resident dynamic serving.

NOTES
"Doc:" means the Next.js docs bundled at ./node_modules/next/dist/docs/ (next 16.5.3, react 19.3.1).

Q1: Server/client split and routes
[WS6-01] ssr:false works only in Client Components and errors in Server Components. next/dynamic supplies its own Suspense boundary when loading or ssr:false is set. EVIDENCE: Doc app/guides/lazy-loading.md. VERIFIED. LICENCE: MIT. IMPACT: MVP.
[WS6-02] Repo rules: page.tsx only awaits params/searchParams, validates them with zod and composes features, with no direct fetch. Every data segment needs loading.tsx or Suspense, plus error.tsx. EVIDENCE: ./.github/instructions/components.instructions.md. VERIFIED (rule). IMPACT: MVP.
[WS6-03] Proposed routes: / is the landing page with a spawn picker (Server Component). /explore?region&lat&lng&h&t&m is the engine (t is time of day, m is walk or fly, h is heading). zod parses the params and clamps them to the manifest coverage polygon, and nothing is redirected from raw input. not-found handles an unknown region. STATUS: ASSUMPTION (design). IMPACT: MVP.
[WS6-04] The manifest and tiles base URL are public, so pass them as serialisable props from the Server Component to the client leaf. This avoids a NEXT_PUBLIC_ var. src/lib/env.ts is server-only per the repo rules, and the base URL is read only there. EVIDENCE: ./.github/copilot-instructions.md. VERIFIED (rule). IMPACT: MVP.
[WS6-05] Zustand npm latest is 5.1.0 (MIT, optional peers). It is not yet in package.json, which lists only next and react. The store lives in src/features/atlas/store/ and is imported only from client modules. EVIDENCE: https://registry.npmjs.org/zustand/latest. VERIFIED (version). LICENCE: MIT. IMPACT: MVP.
[WS6-06] Docs say nonce-based CSP needs dynamic rendering, because static pages are built without request headers. EVIDENCE: Doc app/guides/content-security-policy.md. VERIFIED. Trade-off: a dynamic /explore (fine, it reads searchParams) versus a static, CDN-cacheable /. Decide in the security pass. IMPACT: MVP.

Q2: Serving large assets
[WS6-07] Files in public/ are served with Cache-Control: public, max-age=0. Only hashed /_next/static assets get immutable. So tiles in public/ would be revalidated on every load. EVIDENCE: Doc app/api-reference/file-conventions/public-folder.md and app/guides/self-hosting.md. VERIFIED. IMPACT: MVP.
[WS6-08] Turbopack bundles new Worker(new URL(...)) and new URL() expressions. It has a wasm rule type and a turbopackWorkerAssetPrefix option, and turbopackIgnore opts out. EVIDENCE: Doc app/api-reference/turbopack.md and config/next-config-js/turbopack.md. VERIFIED that the options exist. Whether Draco/Basis decoders bundle correctly is UNVERIFIED, so spike it. IMPACT: MVP.
[WS6-09] 3D Tiles 1.1 allows .glb directly as content.uri. Implicit tiling exists. Relative URIs resolve against the referring tileset JSON, so a versioned directory needs no URL rewriting. The spec offers tilesetVersion as a cache-busting query parameter. EVIDENCE: https://raw.githubusercontent.com/CesiumGS/3d-tiles/main/specification/README.adoc. VERIFIED. IMPACT: MVP.
[WS6-10] Cloudflare does not compress application/octet-stream or model/gltf-binary. It does compress application/wasm, JSON and JS. Meshopt/KTX2 GLBs are already compressed, so brotli matters only for tileset.json, the manifest and the search index. Pre-compress those at build. EVIDENCE: https://developers.cloudflare.com/support/speed/optimization-file-size/what-will-cloudflare-compress/. VERIFIED (types). Edge compression with range requests is UNVERIFIED. IMPACT: MVP.
[WS6-11] R2's S3 GetObject lists Range as implemented. CORS is set per bucket and works on custom domains with exact origins. After changing the policy on a bucket already serving traffic, purge the cache. The CORS page does not name Range explicitly. EVIDENCE: https://developers.cloudflare.com/r2/api/s3/api/ and https://developers.cloudflare.com/r2/buckets/cors/. VERIFIED. IMPACT: MVP.
[WS6-12] The r2.dev URL is non-production and rate-limited, with no CDN cache or WAF. A custom domain gets CDN caching, but by default only certain file types are cached, so GLB needs a Cache Everything rule. EVIDENCE: https://developers.cloudflare.com/r2/buckets/public-buckets/. VERIFIED. IMPACT: MVP.
[WS6-13] 3d-tiles-renderer: README says Apache-2.0 with a Caltech/JPL name-endorsement restriction, and "most of the spec" with the exceptions unlisted. README text for Draco, KTX2 and meshopt was NOT found. The r3f docs reportedly show GLTFExtensionsPlugin taking dracoLoader and ktxLoader (search result only). EVIDENCE: https://unpkg.com/3d-tiles-renderer@0.5.5/README.md. VERIFIED (licence, gap). UNVERIFIED (meshopt in tiles), the same gap as WS2. IMPACT: MVP.

Q3: Zustand
[WS6-14] R3F pitfalls: no setState in useFrame or pointer-move handlers. Read fast state with store.getState() inside the frame loop. Reuse vectors to avoid GC. Toggle visible instead of mounting and unmounting. EVIDENCE: https://r3f.docs.pmnd.rs/advanced/pitfalls. VERIFIED. LICENCE: MIT. IMPACT: MVP.
[WS6-15] subscribe() plus getState() give transient updates with no re-render, and selectors limit re-renders. The persist middleware accepts createJSONStorage. EVIDENCE: https://github.com/pmndrs/zustand. VERIFIED. The Zustand Next.js and persist guide URLs returned 404, so skipHydration and per-request-store advice is UNVERIFIED. IMPACT: MVP.
[WS6-16] Recommended slices (ASSUMPTION):

- session: mode (fly or walk), region id, quality tier. Updates on user action.
- environment: time of day, season, weather preset. At most 4 Hz while scrubbing, otherwise on change.
- selection: picked feature id, hover id. At most 10 Hz, throttled.
- ui: panels, toasts, loading phase, pointer-lock state. On user action.
- hud: rounded lat/lng/heading/fps, pushed from the engine at 4-10 Hz.
  Camera pose, input state, tile LRU and physics stay in engine-owned objects and refs. Persist only quality, units and invertY to localStorage. URL state (lat, lng, h, t, m) is written with history.replaceState at most every 1 s and on idle, never per frame. STATUS: ASSUMPTION. IMPACT: MVP.

Q4: Is a backend needed at MVP?
[WS6-17] The backend template is FastAPI with SQLAlchemy and asyncpg/psycopg2. It has no PostGIS or Shapely dependency. Rules: /api/v1 mount, APIResponse envelope, URLs never ending in an id, page_size of 100 or less, X-Request-ID middleware, explicit CORS list, Redis-backed rate limits. EVIDENCE: fastapi-backend-setup/pyproject.toml and .github/instructions/{api,ops,security}.instructions.md. VERIFIED. IMPACT: MVP.
[WS6-18] Every MVP read can be static. Click picking is a client raycast to a feature id, using the renderer's GLTFMeshFeaturesExtension and GLTFStructuralMetadataExtension. POI search is a per-region JSON index searched on the client (the Next docs show fuse.js lazy-load as a pattern). Spawn points are a precomputed list, and "near me" picks the nearest spawn on the client, so no coordinates leave the device. Building info comes from tile metadata or per-tile sidecar JSON. EVIDENCE: https://unpkg.com/3d-tiles-renderer@0.5.0/src/three/plugins/README.md, Doc app/guides/lazy-loading.md. VERIFIED (extension classes exist). ASSUMPTION (sizes fit). IMPACT: MVP.
[WS6-19] Minimum Future API, following the conventions:

- GET /api/v1/places/search?q&bbox&page_size
- GET /api/v1/regions/{region_id}/spawn-points
- GET /api/v1/buildings/{building_id}/details
- GET /api/v1/feature-flags
- POST /api/v1/telemetry/events
  The frontend calls these only through the server-only src/lib/api/client.ts (timeout, zod-validated data, request id forwarded). Raw browser calls to FastAPI are not allowed by repo rules. STATUS: ASSUMPTION (design). IMPACT: Future.

Q5: Spatial storage (sizes are my estimates: HSR 15-30k buildings per WS1-28; city 1-2M is a stated assumption)
| Option | HSR size / latency | City-wide | Ops / cost | Query fit | Evidence |
| Static pre-generated JSON/GLB tiles | few MB; CDN GET | tens to hundreds of MB per layer; per-tile GET | none; R2 | bbox by tile; picking via feature id | WS6-09 |
| In-memory STRtree (Shapely 2.2.0) | RAM, ms | about 1-2M geometries in RAM; index immutable | process holds the data; rebuild on update | bbox, nearest, dwithin | https://shapely.readthedocs.io/en/stable/strtree.html (VERIFIED) |
| SQLite + SpatiaLite | single file | fine read-only | SpatiaLite 5.1.0 (2023-08-04), MPL/GPL/LGPL | all, SQL | https://www.gaia-gis.it/fossil/libspatialite/index (version VERIFIED; R-Tree UNVERIFIED) |
| PostgreSQL + PostGIS | overkill | scales | server, backups, migrations; template has no PostGIS | all, plus writes | UNVERIFIED (fetch gave nothing) |
| FlatGeobuf | static file with R-tree index | range reads, many round trips | CDN; Range needs CORS preflight; CloudFront doesn't cache OPTIONS by default | bbox only | https://flatgeobuf.org/ (BSD-2, VERIFIED) |
| PMTiles | single archive | strong for tile pyramids | S3/R2; read-only, whole-file rewrite to update | tile fetch, not nearest | https://docs.protomaps.com/pmtiles/ (VERIFIED) |
| GeoParquet + DuckDB | offline engine only | good for builds | DuckDB 1.3 SPATIAL_JOIN builds an in-memory R-tree for joins | joins, analytics | https://duckdb.org/2025/08/08/spatial-joins (VERIFIED) |
[WS6-20] The simplest option that scales is to build with GeoParquet and DuckDB or Shapely offline, publish static tiles and per-region indexes, and keep nothing spatial on a server. For HSR everything is a few MB. City-wide, one search index per neighbourhood keeps JSON small, so no migration is needed until dynamic queries arrive. After that, add PostGIS behind FastAPI. The static tiles stay as they are and the DB becomes a new read path. No size or latency has been measured. STATUS: ASSUMPTION. IMPACT: MVP/Future.

Q6: Hosting / CDN
| Option | Egress / limits | Fit | Evidence |
| Cloudflare R2 + custom domain | Egress free. Free: 10 GB, 1M Class A and 10M Class B ops per month. $0.0185 per GB-month from 2027-01-01 | Best for tiles. Range supported. Bangalore in PoP list | https://developers.cloudflare.com/r2/pricing/ (page dated 2026-12-15), https://www.cloudflare.com/network/ |
| Cloudflare Pages | 25 MiB per file, 20,000 files on Free | App shell only | https://developers.cloudflare.com/pages/platform/limits/ |
| Vercel Hobby | 100 GB Fast Data Transfer, 1M CDN requests; CLI source upload capped at 100 MB | App only. Commercial-use rule UNVERIFIED | https://vercel.com/docs/plans/hobby, https://vercel.com/docs/limits |
| Netlify Free | 300 credits, 20 credits per GB (about 15 GB, my arithmetic) | Weak for tiles | https://www.netlify.com/pricing/ |
| S3 + CloudFront | India: first 1 TB free, then $0.109 per GB; 10M requests free. Flat plans: Free 100 GB, Pro $15 = 50 TB | Viable. India PoPs UNVERIFIED | https://aws.amazon.com/cloudfront/pricing/pay-as-you-go/ and /pricing/ |
| Hetzner VPS | From EUR 5.49 per month; Singapore is the only Asian region; included traffic not stated | Distant origin, own ops | https://www.hetzner.com/cloud/ |
[WS6-21] Cloudflare's network page lists 22 Indian cities including Bangalore (my count of the page). It says nothing about latency and I measured none. VERIFIED (list). Latency UNVERIFIED. IMPACT: MVP.
[WS6-22] LEGAL ITEM, no conclusion. WS1-15 India geospatial localisation remains UNVERIFIED because the official PDF was unreadable. Separately, search snippets say the DPDP Rules were notified in November 2025 and phase in over 12-18 months, to about May 2027. Dates differ across sources and the PIB page returned 403. Whether a foreign CDN or object store is compliant for tiles derived from Overture, OSM and Copernicus is not established. Hand to legal.

Q7: Security and CSP
[WS6-23] CSP needs:

- script-src with 'wasm-unsafe-eval' for WASM decoders. MDN says WASM is blocked without it, and it is narrower than 'unsafe-eval'.
- worker-src falls back to child-src, then script-src, then default-src. Use worker-src 'self' blob:. The blob: need is ASSUMPTION, since the MDN page does not discuss it.
- connect-src and img-src must include the tile origin and blob:. The Doc example already has img-src 'self' blob: data:.
  EVIDENCE: MDN script-src and worker-src pages, Doc CSP guide. VERIFIED (cited parts). IMPACT: MVP.
  [WS6-24] No secrets at MVP, because tiles are self-hosted and search is client-side. If a third-party geocoder is added later, call it from a route handler or FastAPI with an exact-host allowlist and keep the key in env.ts. EVIDENCE: ./.github/instructions/security.instructions.md and data.instructions.md. VERIFIED (rules). IMPACT: Future.
  [WS6-25] Geolocation: request it only on a user tap, never send coordinates to a server, set Permissions-Policy: geolocation=(self). The MDN page I fetched did not cover secure context or Permissions-Policy, so those points are from memory. No cookies are needed at MVP, and persist uses localStorage for UI preferences only. STATUS: ASSUMPTION. IMPACT: MVP.
  [WS6-26] Rate limiting is not needed while tiles are static. Cloudflare WAF custom rules are available on the custom domain. When FastAPI goes live, the repo rule is Redis-backed counters with 429 and Retry-After. EVIDENCE: R2 public-buckets page, backend security.instructions.md. VERIFIED. IMPACT: Future.

Q8: Data pipeline and manifest
[WS6-27] Run the offline build as a local script first, then as a manual CI workflow once it is reproducible. I gathered no evidence on CI runner limits, so that is an ASSUMPTION. Inputs are pinned (Overture release id per WS1-10, OSM extract date, DEM version, pipeline git sha). The build id is a hash of those inputs. Output goes to tiles/<region>/<build-id>/ with tileset.json at its root. Objects are immutable and the previous build stays for rollback. IMPACT: MVP.
[WS6-28] Manifest contents (types only):

- schemaVersion
- regions[], each with id, name, status, bounds or coverage polygon, origin (lon, lat, height for the ENU frame), tilesetUrl, buildId, searchIndexUrl, spawnPointsUrl, defaultTimeOfDay, bytes
- attributions[] for OSM/ODbL, Overture, Copernicus and CDLA as required by WS1
- generatedAt
  Serve the manifest with a short TTL (ASSUMPTION: 60 s) and everything under a build id with max-age=31536000, immutable. Adding a neighbourhood means publishing a build and appending a region entry, with no client change. The client validates the manifest with zod and ignores unknown fields. IMPACT: MVP.

Q9: Background work, observability
[WS6-29] No queue at MVP, because builds are offline and the API is read-only. Revisit if user-generated content or ingest-on-demand appears. STATUS: ASSUMPTION. IMPACT: Future.
[WS6-30] Logging joins on req. src/proxy.ts accepts or generates X-Request-ID and the API client forwards it. The backend middleware echoes it in headers and error bodies. Browser-to-R2 fetches have no join. Client errors go to error.tsx and a tracker with no PII. EVIDENCE: ./.github/instructions/ops.instructions.md and backend ops.instructions.md. VERIFIED (rules). IMPACT: MVP/Future.

Q10: Layout and contract
[WS6-31] Layout following feature-first rules (ASSUMPTION, design):

- src/app/ holds page.tsx, explore/{page,loading,error}.tsx, not-found.tsx.
- src/features/atlas/ holds api.ts (server-only manifest DAL), schemas.ts (zod manifest and search params), components/ (explore-shell, engine-loader as a client component, spawn-picker), engine/ (client-only Three.js leaf, tiles, controls, workers), store/ (Zustand slices), url-state.ts.
- src/features/places/ holds search, api.ts and schemas.ts (Future).
- src/lib/ holds env.ts, constants.ts, logger.ts and api/client.ts (created on first need).
- No top-level src/hooks or src/types folders.
- engine/ must not import server-only modules.
  [WS6-32] Frontend contract with tiles, manifest and API (types, not code):
- Manifest: as WS6-28.
- Tileset: 3D Tiles 1.1 with GLB content, feature ids and attributes in glTF metadata, build-id path.
- Search index: array of {id, name, kind, lon, lat} per region, plus a version.
- Spawn list: {id, label, lon, lat, heading, kind}.
- API (Future): the APIResponse envelope {status, message, data} and the DTOs from WS6-19.

REJECTED ALTERNATIVES

- Tiles in public/ (WS6-07), and Cloudflare Pages as tile host (25 MiB per file, 20k files).
- PostGIS, FlatGeobuf or PMTiles for MVP, when static tiles and JSON are enough.
- A module-level store shared on the server, and a per-frame React store.
- Browser calls directly to FastAPI, which the repo forbids.

DISAGREEMENTS BETWEEN SOURCES

- WS2 says 3d-tiles-renderer is Apache-2.0 plus a name-endorsement restriction. WS7 says Apache-2.0 only. The README I read (WS6-13) supports WS2.
- Cloudflare's network page says 60 cities for Asia in one place and 71 in another. I did not resolve it.
- Netlify's page gives no bandwidth figure. The 15 GB is my arithmetic from its credit rate, not a stated limit.

GAPS

- Not verified at all: Zustand's Next.js and persist guides (404), PostGIS facts, CloudFront India PoPs, Vercel Hobby commercial terms, CI runner limits, edge compression with range requests, DPDP detail.
- No measured numbers for tile sizes, first-tile latency in India, or Cloudflare cache behaviour with GLB and range requests.
- Whether Draco, KTX2 and meshopt decoders bundle and run under Turbopack and CSP is untested.
- Nonce-dynamic versus static CSP is undecided.

HANDOFFS

- Legal: WS6-22 plus the licence and attribution list in WS6-28.
- WS5 (tiles): the meshopt/KTX2 decision, feature-id metadata, and tile size budgets.
- Security pass: the CSP trade-off (WS6-06, WS6-23).
- WS1/data: week-1 completeness audit, and the search and spawn list format.
- Coordinator: save this report in the audit folder.

## Web lookups made (audit trail)

- WebFetch: https://developers.cloudflare.com/r2/pricing/
- WebFetch: https://developers.cloudflare.com/r2/buckets/cors/
- WebFetch: https://developers.cloudflare.com/pages/platform/limits/
- WebFetch: https://www.cloudflare.com/network/
- WebFetch: https://vercel.com/docs/limits
- WebFetch: https://vercel.com/docs/plans/hobby
- WebFetch: https://aws.amazon.com/cloudfront/pricing/
- WebFetch: https://www.netlify.com/pricing/
- WebFetch: https://www.hetzner.com/cloud/
- WebFetch: https://docs.protomaps.com/pmtiles/
- WebFetch: https://flatgeobuf.org/
- WebFetch: https://shapely.readthedocs.io/en/stable/strtree.html
- WebFetch: https://duckdb.org/docs/current/core_extensions/spatial/overview.html
- WebFetch: https://github.com/mrdoob/three.js/blob/dev/examples/jsm/loaders/GLTFLoader.js
- WebFetch: https://duckdb.org/docs/2.0/core_extensions/spatial/overview.html
- WebFetch: https://r3f.docs.pmnd.rs/advanced/pitfalls
- WebFetch: https://zustand.docs.pmnd.rs/guides/persisting-store-data
- WebFetch: https://zustand.docs.pmnd.rs/guides/nextjs
- WebFetch: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/worker-src
- WebFetch: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src
- WebFetch: https://github.com/pmndrs/zustand
- WebFetch: https://registry.npmjs.org/zustand/latest
- WebFetch: https://unpkg.com/3d-tiles-renderer@0.5.5/README.md
- WebFetch: https://developers.cloudflare.com/r2/objects/upload-objects/
- WebFetch: https://developers.cloudflare.com/r2/buckets/public-buckets/
- WebFetch: https://developers.cloudflare.com/support/speed/optimization-file-size/what-will-cloudflare-compress/
- WebSearch: 3d-tiles-renderer GLTFExtensionsPlugin DRACOLoader KTX2Loader meshopt tile content example
- WebSearch: Digital Personal Data Protection Rules 2025 notified precise location consent children Data Protection Board phased commencement
- WebFetch: https://unpkg.com/3d-tiles-renderer@0.5.0/src/three/plugins/README.md
- WebFetch: https://pib.gov.in/PressReleasePage.aspx?PRID=2190655
- WebFetch: https://github.com/CesiumGS/3d-tiles/blob/main/specification/README.md
- WebFetch: https://aws.amazon.com/cloudfront/pricing/pay-as-you-go/
- WebFetch: https://raw.githubusercontent.com/CesiumGS/3d-tiles/main/specification/README.adoc
- WebFetch: https://postgis.net/documentation/
- WebFetch: https://www.gaia-gis.it/fossil/libspatialite/index
- WebFetch: https://duckdb.org/2025/08/08/spatial-joins
- WebFetch: https://developers.cloudflare.com/r2/api/s3/api/
- WebFetch: https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API/Using_the_Geolocation_API
