# Bengaluru discovery release

[places.ndjson.gz](places.ndjson.gz) is a derived, gzip-compressed UTF-8 database of place metadata for the Atlas search service. Each line contains one JSON record. Keep this file outside the browser asset directory. See [source audit](../docs/place_search_audit.md) for coverage and exclusions.

## Attribution and notices

Atlas filtered, normalized, joined and deduplicated the [Overture 2026-12-16.0 release](https://stac.overturemaps.org/2026-12-16.0/catalog.json) on 19 December 2026. Retained source IDs accompany each record. The [Overture Places source table](https://docs.overturemaps.org/guides/places/) lists contributor licences.

- Map data © OpenStreetMap contributors and Overture Maps Foundation, including Microsoft ML Building Footprints and Google Open Buildings. The combined derived database is offered under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [district sources](../docs/data.md) and [Overture attribution](https://docs.overturemaps.org/attribution/).
- Meta, Microsoft, DAC, Uberall, PinMeTo, OpenTravel and Overture place data include [CDLA Permissive 2.0](../public/atlas/places/CDLA-Permissive-2.0.txt). AllThePlaces contributions are [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
- Foursquare OS Places © 2026 Foursquare Labs, Inc. See the complete [NOTICE](../public/atlas/places/NOTICE.txt) and [Apache License 2.0](../public/atlas/places/apache-2.0.txt).

Keep the accompanying notices and licence files with redistributions. The original contributor terms continue to apply. Atlas does not verify business status, categories, entrances or street addresses independently.
