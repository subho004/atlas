# Deploy Atlas to Cloudflare Workers Free

Atlas publishes a [static Next.js export](https://nextjs.org/docs/app/guides/static-exports) to [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/). Only `out/` ships. The browser runs the city and a Web Worker handles place search. Cloudflare serves files and does not run search code. No D1, R2, API key, Node server or paid Worker is required for this build.

## Verify locally

Use Node 24 and pnpm 11.20.0. Allow room for dependencies, the generated SQLite database, search shards, temporary build files and a separate copy of the public assets. Next fetches Geist at build time.

```sh
pnpm install --frozen-lockfile
pnpm build:cloudflare
pnpm exec wrangler dev --port 3130
```

Open [localhost:3130](http://localhost:3130). In a second terminal run the browser check with agent-browser installed.

```sh
ATLAS_URL=http://localhost:3130 sh e2e/place-search.sh "$(mktemp -d)/places"
```

Try Fly and Walk, open the map and search for Urban Vault 468. Check the approximate pin and use Find on map. In the browser network panel, expect static files under `/search-index/`. The static site has no `/api/v1/places` endpoint. Keep `pnpm dev` or `pnpm build && pnpm start` for the HTTP API and SQLite reference tests. Stop the preview with Ctrl+C.

## Publish from GitHub

1. Make sure the commit on GitHub includes [wrangler.jsonc](../wrangler.jsonc), the build scripts, data release and lockfile. A local commit alone is invisible to Cloudflare.
2. In the account that owns `subhajithait.com`, open [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) → **Create application** → **GitHub**. Authorize access to `subho004/atlas` and select that repository.
3. Set these [Workers Builds options](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/). Replace any automatically suggested framework commands. The repository pins pnpm. If a different runtime is selected, set the [build variables](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/) below in **Settings → Builds**.

| Field             | Value                                     |
| ----------------- | ----------------------------------------- |
| Worker name       | `atlas` (must match Wrangler)             |
| Production branch | `main`                                    |
| Root directory    | Repository root (default)                 |
| Build command     | `pnpm build:cloudflare`                   |
| Deploy command    | `pnpm exec wrangler deploy`               |
| Build variables   | `NODE_VERSION=24`, `PNPM_VERSION=11.20.0` |

4. Choose **Save and Deploy**. This publishes to a public `workers.dev` hostname. Test the generated URL using the checks above. With [Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/), subsequent pushes to the production branch trigger builds. Review preview branch settings if you only want production builds.
5. Verify that the zone is active and that the hostname has no conflicting records. On the Worker, open **Settings → Domains & Routes → Add → Custom Domain**. Enter `atlas.subhajithait.com` and choose **Add Custom Domain**. Cloudflare [creates the DNS record and manages TLS](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/). Do not create a CNAME first. Check the HTTPS URL once the certificate is active.

## What gets built

- [The build command](../package.json) stages Cesium, creates the SQLite reference index from the checked-in release and exports the browser search files. SQLite stays on the build machine. Refresh places by updating the [source data](../data/README.md) and rebuilding.
- [The export script](../scripts/build-cloudflare.ts) creates an isolated copy of the UI, selects browser search and omits the request-dependent route. It uses Next's export mode with Turbopack, leaving the local server build unchanged. The script copies public assets, translates the site's security and radio cache policies into [Cloudflare headers](https://developers.cloudflare.com/workers/static-assets/headers/) and checks the [Free plan limits](https://developers.cloudflare.com/workers/platform/limits/) of 20,000 files and 25 MiB per file. Keep demo videos under `assets/`, outside the published directory.
- Map and engine files are requested under `/v/<content hash>/` and cached for a year, so repeat visits do not revalidate them. The export moves the files there and redirects the unversioned paths. A tab left open across a map or engine release gets 404s and must reload. The hash changes only when a file under `public/atlas` or `public/cesium` does, and returning visitors then download those files again. Request them through `asset()` from `src/lib/assets.ts`.
- The browser revalidates the search manifest and can cache versioned search shards. Keep the HTML and manifest out of any zone-wide rules that force long cache lifetimes. If an older tab requests files removed by a deployment, refresh to load the current release.
- [Static asset requests are free and unlimited](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/). [Workers Builds quotas](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) apply separately. Avoid adding an unnecessary Worker script to every request.

## Search quality and transfer checks

The generator reads the same staged rows as the local API. It writes compressed word, alias, source ID and trigram indexes, spatial pages and packs of frequently requested records to `.atlas/search-index/`. The browser fetches only the files it needs. The query plan, number fallback, ranking and pagination are shared with SQLite. A Web Worker decompresses the files and limits its decoded cache to 192 entries and 12 MiB of uncompressed input. Actual JavaScript heap use can be higher. Search requires a modern browser with Web Workers and gzip `DecompressionStream` support.

Run `pnpm test` to compare complete browser-engine pages with SQLite using the real release. On this release 51 queries matched, including Kannada, reordered words, misspellings, identifiers, map bounds, nearby results, pagination and missing house numbers. The 24 labelled positive cases retained 23 first-place results and 24 top-five results. These checks cover a sample of 225,530 places.

| Cold query      | Files including manifest | Bytes read from disk |
| --------------- | -----------------------: | -------------------: |
| Urban Vault 468 |                        6 |              194,363 |
| HDFC Bank, city |                        5 |              542,304 |
| Axis Bank, city |                        5 |              423,349 |
| Pharmacy, city  |                       58 |              980,906 |

These are local file reads before HTTP caching and transport compression. Broad prefixes and typo matches can need many requests on a cold cache. Test latency on the deployed hostname. The static deployment publishes the search data to anyone who can access the site. Only include releases approved for redistribution.

## Bengaluru export

The regional build emitted 14,178 files totalling 1,839,844,194 bytes. The largest file was the 10,036,165 byte passenger road graph. Wrangler's dry run reported 14,247 entries. The complete release fits the checked file limits. Allow additional space for the checkout and staging files. A local build does not test remote checkout time or the Workers Builds time quota.

On macOS, if local Wrangler reports `spawn EBADF` while watching the export, run `CHOKIDAR_USEPOLLING=1 CHOKIDAR_INTERVAL=60000 pnpm exec wrangler dev --local --port 3131`. Restart the preview after each export.
