# Atlas search readiness · 21 December 2026

**Local release candidate verified. The live site has not been updated.** Production still returned 404 for the new guide and sitemap at the last check. Review [release steps](SEO_MAINTENANCE.md) before submission.

## Before and after

| Surface         | Live baseline                                  | Candidate                                                                                                                  |
| --------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Home            | Atlas heading, game controls and GitHub link   | Immediate game plus descriptive heading, readable loading and recovery copy, accessible About Atlas popover and guide link |
| Instructions    | No public document                             | Static /guide with an MG Road to Cubbon Park exercise, controls, sources, simulation limitations and two links home        |
| Search identity | Short title and summary, no canonical or graph | Distinct English titles, summaries, production canonicals, large previews, OG and X cards, connected JSON-LD               |
| Discovery       | Cloudflare comment block, no sitemap           | Two canonical URLs, explicit crawler preferences, Node search noindex, recovery links and real missing-page status         |
| Delivery        | Heavy WebGL on the sole page                   | Interactive homepage retained. Guide loads without Cesium or game prefetch and serves a smaller mobile image               |

See the [audit](INITIAL_AUDIT.md), [serving model](EXISTING_ARCHITECTURE.md), [inventory](ROUTE_INVENTORY.md), [research matrix](RESEARCH_MASTER.md) and [release order](IMPLEMENTATION_ROADMAP.md). The planner grouped ten domains into parallel workstreams. The supervisor compared search provider guidance, community implementation reports, competitor HTML, actual HTTP responses and Chromium output. An independent reviewer checked the integration and a separate tester exercised navigation. Findings and responsibilities are in [agent logs](agents/).

## Implementation

- `src/app/site.tsx` owns production URLs, visible-page metadata and escaped WebSite, WebApplication and WebPage JSON-LD. The guide references the same site and application. `layout.tsx`, `page.tsx`, `guide/page.tsx` and `not-found.tsx` isolate document metadata and recovery. There is no inferred business identity, offer, review or FAQ markup.
- `src/features/atlas/components/{explorer,instruments}.tsx` expose the same introduction during startup, on WebGL failure and from the game. The guide opens separately to preserve play. `public/bengaluru-atlas.jpg` and `public/bengaluru-atlas-768.webp` derive from the existing Bengaluru pilot screenshot.
- `src/app/{robots,sitemap}.ts`, `src/app/api/v1/places/route.ts` and `scripts/build-cloudflare.ts` cover crawler resources, API headers and export-only static configuration. Search and retrieval use wildcard access. GPTBot and ClaudeBot are excluded. Google-Extended remains allowed, including its training implications. No llms.txt or extra landing pages. Discovery relies on accessible answers and verifiable sources.
- `src/app/site.test.tsx`, `e2e/seo.mjs`, `.github/REPO_MAP.md` and this documentation cover regression checks and ownership. No added package, backend, tracking script or runtime API.

## Verification

[Production source vs previous export](evidence/baseline.json) matched on the inspected fields. [Production headers](evidence/live-headers.log), [URL probes](evidence/production-http.log), [DOM](evidence/live-dom.json), [desktop](evidence/live-desktop.jpg) and [mobile](evidence/live-mobile.jpg) establish the baseline. Browser console and page error captures were empty. All three public outbound destinations returned 200 in [link checks](evidence/external.log).

The [Next](evidence/source-3130.log), [static](evidence/source-3140.log) and [Wrangler](evidence/source-wrangler.log) sources passed metadata, structured graph, image, XML, link and recovery checks. [Rendered DOM](evidence/rendered.log) retained production identity after hydration. The [Schema.org vocabulary](https://schema.org/version/latest/schemaorg-current-https.jsonld) matched all [classes and properties](evidence/vocabulary.log). This checks term existence, not full semantic or rich result eligibility. Public validator interfaces responded, but no unpublished source was uploaded.

[Browser QA](agents/browser.md) covers 320px, 390px and desktop. Review [in-game overview](evidence/qa-desktop.jpg), [guide](evidence/qa-guide.jpg), [final mobile guide](evidence/final-guide.jpg) and [Wrangler navigation](evidence/wrangler-browser.log). The reviewer caught touch overlap and a static build conflict. [Both were resolved](agents/reviewer.md). [Workers routing](evidence/wrangler-http.log) uses 307 for HTML and slash aliases. Direct /404 serves a noindex document with 200, while unknown paths return 404. No device-lab Safari or real crawler session was available.

### Lab performance

| Profile                   | Performance / 100 | LCP ms |   CLS | Blocking ms |
| ------------------------- | ----------------: | -----: | ----: | ----------: |
| Live home desktop         |                60 |    257 |     0 |        4201 |
| Live home mobile          |                61 |    950 | 0.002 |        2794 |
| Local export home desktop |                79 |    284 | 0.001 |         285 |
| Local export home mobile  |                61 |   1060 | 0.007 |        2760 |
| Guide mobile before WebP  |                90 |   3687 |     0 |           5 |
| Final guide mobile        |                99 |   2179 |     0 |           5 |
| Final guide desktop       |               100 |    702 |     0 |           0 |

[Lighthouse](evidence/lighthouse.json) recorded SEO 100 across all runs, including the deficient baseline. These are individual lab runs. Mobile guide transfer fell from 806,897 to 674,545 bytes. Local uncompressed delivery and production CDN timings are not directly comparable. No home speedup, field INP, indexing or AI visibility gain is claimed. PageSpeed API returned 429. The mobile world remains expensive. [Profile its startup](research/F-performance.md) separately.

## Reproduction

Run the following from the repository root. Use separate terminals for long-running servers. Polling avoids the local watcher failure encountered on this large tree.

```sh
pnpm install --frozen-lockfile
pnpm audit --prod
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test --maxWorkers=4
pnpm build
pnpm build:cloudflare
pnpm start -p 3130
CHOKIDAR_USEPOLLING=1 CHOKIDAR_INTERVAL=60000 pnpm exec wrangler dev --local --port 3151
node e2e/seo.mjs http://localhost:3130
node e2e/seo.mjs http://localhost:3151
ATLAS_URL=http://localhost:3151 pnpm test:e2e
```

[Verification log](evidence/gates.log). The local export contained 14,241 files. Owner-only work includes edge HTTPS enforcement, crawler policy reconciliation, verification, submissions and monitoring. Use [maintenance](SEO_MAINTENANCE.md) and [publishing rules](BEST_PRACTICES.md).
