# Bengaluru map data and rebuilds

Atlas covers a 65.536 × 73.728 km rectangle across Bengaluru and its outskirts. The [coverage matrix](bengaluru_coverage_matrix.md) records the limits of the data. The grid contains 1,152 cells at 2,048 m per side. Four central cells form the original 4,096 m HSR square, subdivided into 64 detail tiles.

For a citywide rebuild, prepare the HSR core below, generate the [1,148 regional cells](city_streaming_architecture.md) and run the [regional refresh](#updating-the-regional-release). The HSR counts and crop checks below apply only to the core. [Place search](place_search_architecture.md) has its own data pipeline.

## Rebuild

Use Python 3.12, curl and the project's Node dependencies. Tested with numpy==2.5.5, pyarrow==26.0.1, shapely==2.2.0, scipy==1.18.1, rasterio==1.5.2, pillow==13.0.0 and mapbox-earcut==2.1.0. From the repository root run these commands in order.

```sh
python pipeline/sources.py
mkdir -p ~/.cache/atlas/building-update
ROOT="$PWD"
(cd ~/.cache/atlas/building-update && sh "$ROOT/pipeline/osm_buildings.sh" && python "$ROOT/pipeline/hsr_crop.py")
python pipeline/hsr_refresh.py ~/.cache/atlas/building-update ~/.cache/atlas/building-update/hsr.tif
python pipeline/prepare_test.py
python pipeline/mesh.py
python pipeline/amenities.py
node pipeline/mesh-compress.mjs
python pipeline/mesh_test.py
python pipeline/occlusion.py
python pipeline/skyline.py
python pipeline/rickshaw.py
python pipeline/fleet.py
python pipeline/people.py /path/to/base.obj /path/to/makehuman_system_assets_cc0.zip /path/to/makehuman/data/targets
python pipeline/metro.py
python pipeline/life.py
python pipeline/materials.py
python -m unittest discover -s pipeline -p '*_test.py'
```

Supply the [pinned MakeHuman CC0 mesh](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj) used for the hiker as `base.obj`. The crowd compiler also needs the [CC0 system pack](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), FFmpeg and the [targets directory at that same revision](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets). See [crowd assets and reproduction](living_city.md#rebuilding-the-pedestrians). Keep the source cache from `sources.py` available. `life_sources.py` reads supplemental access and road flags from the same pinned Parquet files using HTTP byte ranges during generation. See the [street simulation](living_city.md) for assumptions and checks.

See [mesh generation](mesh.md) for tile details. The first stage downloads selected Parquet byte ranges using the pinned [Overture STAC catalogue](https://stac.overturemaps.org/2026-12-16.0/catalog.json). The cache lives at `~/.cache/atlas/hsr-20261216`. Its sparse Parquet files contain only the columns and row groups needed for this crop. The small, complete local extracts have the extension `.subset`. The catalogue rotates, so a later rebuild may require updating the release and clearing the cache. Using the checked-in `public/atlas/data.json` needs no external requests.

## Coordinates and uncertainty

The horizontal frame approximates a local tangent plane in metres. With longitude and latitude in degrees, east = (longitude − 77.64) × 108540 and north = (latitude − 12.915) × 110640. Terrain is a south-to-north 129 × 129 array spaced 32 m apart from (−2048, −2048). Heights are metres relative to 900 m. This is local relief without a geoid-to-ellipsoid correction.

The terrain source is the [N12 E077 Copernicus GLO-30 tile](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N12_00_E077_00_DEM/Copernicus_DSM_COG_10_N12_00_E077_00_DEM.tif). This surface includes structures and vegetation. A morphological opening and Gaussian smoothing reduce bumps and a narrow buffer around large water polygons holds their elevation constant. Elevations and shoreline profiles are approximate.

The buildings, roads and surface layers use Overture 2026-12-16.0. Features are clipped, repaired, simplified within 20 cm and rounded to centimetres. Only exterior rings are retained, so courtyards and islands can be filled. Building outlines under 9 m² are dropped. Height flags distinguish a source height in metres (`source`, potentially estimated), floor count times three metres (`levels`) and deterministic height guesses keyed by building ID and footprint area (`prior`). Road widths are inferred by class. Grade separation is omitted. Names come from the mapped features. Labels for polygons use an interior point and roads use a representative point. Names can be missing or repeated in source data.

## HSR update on 21 December 2026

The [Overture release](https://docs.overturemaps.org/blog/2026/12/16/release-notes/) has a 4 December OSM cutoff. The offline Overpass queries check ways with height or floor tags and ways edited since 1 December. Timestamps and raw response hashes are in [the release manifest](../public/atlas/accuracy.json). Keep the two input files together. A fresh request can return different data. The old `prepare.py` command alone recreates only the baseline.

An unambiguous outline must share 90% of both areas, with less than 5% additional overlap. One HSR guess was replaced by a mapped floor count. No outline changed in this core. [Urban Vault 468](../data/place-supplement.json) has an approximate listing pin 10.37 m outside the closest mapped outline. [OSM address 468](https://www.openstreetmap.org/node/11478658769) alone cannot establish a tenant footprint or entrance. The search record remains independent.

On prior-only footprints of at least 100 m² the offline sampler checks 25 evenly spaced positions in the bounding box, keeping interior samples. It requires at least nine usable points, 70% support, presence score at least 0.65 and a limited 10th–90th percentile spread. The median is rounded to half metres. These are model estimates using 2023 imagery. Pixel spacing does not imply survey accuracy. The crop SHA-256 was `a0c6dfac4a2e1bdef7ee71c43a115646183b7d6b44bcf46842c19da9f66ed362`.

The resulting 27,154 rings have 11 source heights, 220 floor counts, 3,967 satellite estimates and 22,956 remaining procedural guesses. 3,761 numerical heights changed. There is no claim of parcel verification.

© OpenStreetMap contributors, updated 21 December 2026, [ODbL 1.0](https://www.openstreetmap.org/copyright). Heights adapted from [Google Research Open Buildings 2.5D Temporal v1](https://sites.research.google/gr/open-buildings/temporal/) under ODbL 1.0. Contains modified Copernicus Sentinel data 2023. The combined database is offered under ODbL 1.0.

## Updating the regional release

Use the same Overpass files as the HSR step. The process needs the [original cell cache](city_streaming_architecture.md), the raw regional building subsets, terrain, published regional assets and local street graphs. Run from the project root after HSR. Keep the input directory and [manifest](../public/atlas/accuracy.json) with the release.

```sh
python pipeline/regional_refresh.py ~/.cache/atlas/building-update
python pipeline/temporal_tiles.py
python pipeline/regional_estimates.py
python pipeline/regional_publish.py
python -m unittest discover -s pipeline -p '*_test.py'
```

The refresh stages all 1,148 cells under `~/.cache/atlas/regional-v1/reconciled`. It reconstructs per-ring height origins using the same clipping operation and checks them against baseline totals. It preserves existing ring order for the client and appends new rings. New geometry must fit one cell, clear existing buildings, mapped roads, green spaces and water and stay over 1.5 m from local street graph paths including neighbouring halos. Footprint changes cannot be inferred from a pin. Keep the original cache for routing and search. The publisher checks that roads and water match, recompiles cells with changed collision data, updates the tile hierarchy, compresses the meshes and regenerates the 128 m density grid. Publish the resulting files together. Running the original regional mesh or intelligence commands afterwards would restore the baseline.

The December check used 29,885 unique building ways. It added 1,025 clear footprints, updated 187 existing heights from floor counts and four from tagged metres. Of 55 regional cells with new evidence, 54 needed new meshes. The unchanged geometry in one cell gained more specific provenance. Roads, terrain, transit, business records and routing were held fixed. This is a selective update. The queries exclude relation-only changes, removals and node-only moves. Conflicting shapes, partial cross-cell buildings and ambiguous replacements require review. No automatic demolition or tenant assignment occurs. The separate HSR crop stays in place.

The regional pass reads the June 2023 Open Buildings Temporal v1 model across the whole release. The downloader verifies the Google manifest, then checks the first 131,072 header bytes and the two compressed model bands against SHA-256 pins in `pipeline/temporal-sources.json`. The 48 sparse raster files live under `~/.cache/atlas/temporal` and are unnecessary at runtime. In overlapping grids the higher valid building-presence score wins.

The estimator writes `~/.cache/atlas/regional-v1/modelled`. It protects tagged heights and floor counts, skips clipped parts touching cell boundaries and applies the HSR sampling checks to remaining footprints of at least 100 m². A model estimate is historical evidence, not a measurement of a current roof. An unchanged number can still gain model provenance. The publisher checks that the only differences from reconciliation are flagged heights and their counts before rebuilding changed geometry.

## Baseline crop audit

The 16.78 km² area contains 27,154 retained exterior building rings from 27,153 source IDs. A clipped multipart feature can produce several rings. The source counts by ring are 20,274 OpenStreetMap, 5,096 Google Open Buildings and 1,784 Microsoft ML Buildings. Heights include 11 source heights, 219 floor-based estimates and 26,924 seeded estimates (99.15%). There are 6,370 road and path segments totalling 480.4 km of centreline, counting both sides of divided roads where mapped, 107 green-space polygons, 69 water polygons including pools, 133 mapped trees and 727 unique names. The filtered elevation grid spans 872.58–912.58 m.

Three of the 64 grid cells contain no building centroids. These are near the north-eastern lake and eastern edge. No invented blocks fill empty areas. The 274,717 m² Agara Lake exterior surrounds the label point at approximately 12.92017° N, 77.64182° E. The HSR Layout BDA Complex label sits southwest of it at 12.91374° N, 77.63746° E. These are checks against the pinned input, with no independent imagery match or 200-building calibration. No independent roof, road or height survey was performed. These data are for visual exploration only.

## Attribution

Map data © OpenStreetMap contributors and Overture Maps Foundation, accessed 18 December 2026. The Overture-derived [district](../public/atlas/data.json), [street network](../public/atlas/life.json) and [rail alignment](../public/atlas/metro.json) are offered under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [OpenStreetMap copyright](https://www.openstreetmap.org/copyright) and [Overture attribution](https://docs.overturemaps.org/attribution/). Building sources include [Google Open Buildings](https://sites.research.google/gr/open-buildings/) ([Sirko et al., 2021](https://arxiv.org/abs/2107.12283)) and [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints).

The separate ground array was produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA, all rights reserved. Review redistribution and Indian geospatial requirements before public release.
