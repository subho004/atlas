# Operating Atlas place discovery

Press **M** to open **Places**. Expand one of the seven Bengaluru regions to visit a locality, or use **View** to see a region from above. Type at least two characters. The default search starts near the camera but still checks exact names across the city. Choose **Visible map**, **Near me · 500 m**, **HSR Layout** or **Bengaluru** to change coverage. Near me uses the virtual camera, without requesting device location.

- Search **Urban Vault 1515** for a branch identified by its address. Try **urbanvault477**, **Nandni Milk Shop**, **Sri Primus Apt** or **ನಾರಾಯಣ ಆಸ್ಪತ್ರೆ**. Arrow keys move through results. Enter opens the first supported match. **Show more** appends the next page.
- **Urban Vault 468** selects a [supplemental listing pin](../data/README.md#supplemental-pins) in Sector 2. The pin is 10.4 m outside the nearest mapped footprint in its tile. Check **Building accuracy** before assuming that a pin identifies a particular building. For an unsupported branch number, the UI labels alternatives and prevents automatic travel to a different branch.
- Select **Find on map**, then a point, for nearby names without moving the camera. A normal map click retains direct travel. In Fly, click a roof to inspect the height source and a linked place when available. A ground click can identify a site within 24 m. A building can house several tenants. A click prefers a directly named building among the first three nearby linked records, otherwise it shows the nearest linked record. A geometric link does not identify a particular entrance.
- In Fly, navigation aims at the indexed coordinates with a stand-off for an oblique view. A gold pin marks the point. An available footprint adds a roof outline. The same selection appears on the local map. In Walk, the landing routine tries an unobstructed verge with a short clear sightline, falls back to a safe nearby landing and faces the destination. The pin stays near eye level. The roof outline is hidden in Walk.
- **Details & sources** exposes source identifiers, ranking reason, aliases, coordinates and available metadata. The selected card persists as the camera moves. A failed landing gives a Fly suggestion. **Dismiss place** removes the pin. Results outside the [Bengaluru coverage rectangle](bengaluru_coverage_matrix.md) display a coverage notice and link to the precise OpenStreetMap point. Atlas does not clamp these results to the scene edge.
- The camera scope projects six sample rays into the local tangent frame with a capped horizon. The axis-aligned envelope is frozen for pagination. Occluded places or corners outside the visible trapezoid can still appear. A different heading or altitude takes effect when reopening Places.

## Local setup

Use the normal install and dev commands from the [README](../README.md). Production example from the repository root follows.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start --port 3130
```

The normal dev, test and build commands run `node pipeline/place-index.mjs` automatically. Use a Node installation with native TypeScript stripping, `node:sqlite`, FTS5 trigram and R*Tree. This run used Node 26.14.0. The compressed input is 23,732,939 bytes and the derived database was 271,572,992 bytes. Keep `.atlas/places.sqlite` available to the server in the project working directory, including in any deployment image. The Git repository contains the compressed release and the supplemental JSON. The local staging step needs writable disk and temporary space for the rollback journal. The runtime opens the file read-only.

## Refreshing places

Only source maintainers need the [district pipeline environment](data.md). With `public/atlas/data.json` and its matching raw district cache already present, the next steps are as follows. If the district cache is missing, run `python pipeline/sources.py` first.

```sh
python pipeline/discovery_source.py
python pipeline/discovery.py
python -m unittest discover -s pipeline -p 'discovery*_test.py'
node pipeline/place-index.mjs
```

Stop the server before refreshing the installed database, or stage in a new release directory and switch deployments. SQLite may report a busy reader during a concurrent replacement. The [pinned STAC source](https://stac.overturemaps.org/2026-12-16.0/catalog.json) uses a separate `~/.cache/atlas/discovery-20261216` cache. Partition and row-count guards reject an unexpected snapshot. For a new release, review those guards, the URL allowlist, source licences, QA fixtures, cached district subsets and building links together. Upstream partitions can expire. The checked-in release can be staged without re-downloading them.

Python regenerates canonical records from cached inputs and atomically replaces deterministic gzip output. SHA-256 for this release is `ae4f02dcff35d5ee44daa510665fd5c39083a02bc6067babbcd93521630c0275`. Staging fingerprints that file, the supplement, the builder, shared schema and normalization rules. Unchanged revisions skip all row updates. A changed data file streams through an ID comparison and updates only changed postings, deleting retired IDs. Schema or tokenization changes rebuild the derived indexes. The data changes commit together. For a corrupt derived file, move it aside while stopped and stage again from the checked-in release.

## Validation and maintenance

Run `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test --maxWorkers=2` and the [HTTP and browser checks](place_search_evaluation.md). The [architecture](place_search_architecture.md) describes the read-only route, source terms, query fields, index strategy and limits. There is no runtime third-party geocoder, external search service, live business status lookup or live directory subscription.
