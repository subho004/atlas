# Bengaluru discovery release

[places.ndjson.gz](places.ndjson.gz) is a derived, gzip-compressed UTF-8 database of place metadata for the Atlas search service. Each line contains one JSON record. Keep this file outside the browser asset directory. See [source audit](../docs/place_search_audit.md) for coverage and exclusions.

## Attribution and notices

Atlas filtered, normalized, joined and deduplicated the [Overture 2026-12-16.0 release](https://stac.overturemaps.org/2026-12-16.0/catalog.json) on 19 December 2026. Retained source IDs accompany each record. The [Overture Places source table](https://docs.overturemaps.org/guides/places/) lists contributor licences.

- Map data © OpenStreetMap contributors and Overture Maps Foundation, including Microsoft ML Building Footprints and Google Open Buildings. The combined derived database is offered under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [district sources](../docs/data.md) and [Overture attribution](https://docs.overturemaps.org/attribution/).
- Meta, Microsoft, DAC, Uberall, PinMeTo, OpenTravel and Overture place data include [CDLA Permissive 2.0](../public/atlas/places/CDLA-Permissive-2.0.txt). AllThePlaces contributions are [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
- Foursquare OS Places © 2026 Foursquare Labs, Inc. See the complete [NOTICE](../public/atlas/places/NOTICE.txt) and [Apache License 2.0](../public/atlas/places/apache-2.0.txt).

Keep the accompanying notices and licence files with redistributions. The original contributor terms continue to apply. Atlas does not verify business status, categories, entrances or street addresses independently.

## Supplemental pins

[place-supplement.json](place-supplement.json) holds manually checked place facts outside the Overture snapshot. The indexer validates them as ordinary places, rejects reused record IDs and includes the file in its refresh fingerprint. Check for existing names and nearby matches before adding a record or refreshing the base release. Retire a supplemental entry when the base release covers it.

- **Urban Vault 468** — [Cityinfo Services](https://properties.cityinfoservices.com/urban-vault-hsr-468-hsr-layout-bangalore/8d4ig27/pjd) supplies the approximate listing point at 12.911361° N, 77.649639° E. [Dexwork](https://dexwork.in/listings/managed-office/urban-vault-hsr-468-hsrlayout) independently names the branch in Parangi Palaya, Sector 2. Checked 19 December 2026. The listings give different street numbers (470 and 468). Atlas uses 468 as a branch identifier and omits the disputed street number, building association and entrance. Convert longitude and latitude to district metres using the same projection as [discovery.py](../pipeline/discovery.py).

## Metro discovery

[Metro supplements](metro-places.json) and [station and alignment data](../public/atlas/metro-stations.json) are derived from [Vonter/bmrcl-gtfs](https://github.com/Vonter/bmrcl-gtfs/tree/b5c5a690bb2a3c9a7eb836119660cfee63e16e13), © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). These derived databases are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Atlas selected full-length route relations on three lines, projected the geometry, linked entrances and matched existing stations before adding missing place records. Keep attribution with redistributions. See [metro regeneration and limitations](../docs/metro_and_transportation_plan.md).

## Regional gazetteer

[Settlement and airport records](regional-places.json) were selected, projected and given filtered aliases by [regional_places.py](../pipeline/regional_places.py) from the [GeoNames country download](https://download.geonames.org/export/dump/IN.zip), © [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The 20 December 2026 snapshot is pinned by digest in the script. Put IN.zip under ~/.cache/atlas/regional-v1/ to reproduce. The upstream file changes daily, so inspect changed coordinates and names before updating the digest. The script selects Karnataka population centres of at least 5,000 residents, airports and Nandigunda on the Nandi approach. These coordinates identify places, not surveyed boundaries, entrances or runway geometry.
