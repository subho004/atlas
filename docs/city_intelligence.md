# City Intelligence

Open **City Intelligence** in the upper right of the explorer. On narrow screens use the layers icon. Pick one heatmap and optionally combine it with **3D heights** and **Simulated traffic**. Use the band filter to suppress low values and the opacity slider to see the underlying scene. Uncoloured areas can mean no mapped data, a zero value or a hidden band. The inspector and comparisons always use the full data.

In Fly, click a surface for coordinates and the value in its 128 m cell. For building details, enable heights and click a nearby roof. Select any two neighbourhoods and use **View** to fly between them. Tap the panel heading to fold it. **Explore** releases the overlays and restores the usual map click behaviour. Existing Environment controls change simulated traffic through the same clock as Explore.

## Interpretation and coverage

The 512 × 576 grid covers the Atlas streaming rectangle, 65.536 × 73.728 km around the HSR origin. The rectangular crop is not an administrative boundary. A comparison samples 64 cells in a 1.024 km square aligned to the grid near the named landmark. The centre can shift by up to 64 m per axis. These are local samples, not neighbourhood totals. Counts are summed, shares and densities averaged and road classes compared by highest rank. A missing sample invalidates that comparison.

| Layer                                                                             | What Atlas displays                                                                                                               | Limits                                                                                                                                                                   |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Building density and optional heights                                             | 2,204,301 mapped polygon parts counted by centroid. Local height bands use rounded metres.                                        | Clipping splits buildings. Inspect the height origin and OSM updates with Building accuracy. A floor count or satellite-model height is an estimate.                     |
| Road hierarchy                                                                    | Highest class touching a cell. Primary and above are arterial, secondary and tertiary collector.                                  | Local includes other paths. HSR estimates classes from widths of 7 and 9 m.                                                                                              |
| Mapped green space and lakes                                                      | Separate polygon unions sampled at 4 m                                                                                            | Green polygons can overlap water. No seasonal levels.                                                                                                                    |
| Public amenities and commercial listings                                          | 18,636 education, health and civic records and 84,188 commercial records                                                          | Selected categories, including private services. Closed flags excluded. No verified operating status.                                                                    |
| Residential, commercial and retail, industrial, agricultural, mapped construction | Independent shares from Overture land use polygons at 8 m samples                                                                 | Incomplete and overlapping. Tags do not establish zoning, developer identity, progress or active work.                                                                   |
| Construction demos                                                                | Two fictional HSR sites from the [construction subsystem](construction.md)                                                        | Separate from mapped land. No verified project locations inferred from contracts.                                                                                        |
| Bus stops                                                                         | 341 name-filtered bus station listings                                                                                            | Low confidence. No inference about served routes or departures.                                                                                                          |
| Metro stations and corridors                                                      | 83 mapped centres and 957 cells touching Purple, Green or Yellow route shapes                                                     | [4 December 2026 OSM-derived snapshot](metro_and_transportation_plan.md). Route coverage is schematic. No operating claim.                                               |
| Tree cover                                                                        | [ESA WorldCover 2021 v200](https://esa-worldcover.org/en/data-access) class 10 share from 16 × 16 samples per cell                | Historical classification at 10 m source resolution. No individual tree inventory.                                                                                       |
| Population density                                                                | [WorldPop India 2020](https://hub.worldpop.org/geodata/summary?id=31771) unconstrained population estimate, released 22 June 2020 | Counts divided by spherical source pixel area, rounded to tens per km². Display cells repeat the roughly 1 km source value at their centre. No street-scale measurement. |
| Simulated traffic                                                                 | White dots sized by active motor actors per cell, refreshed twice a second                                                        | Local to the simulation. Time, weather, camera and device budget affect counts. No live traffic feed.                                                                    |

The [building refresh](data.md) includes OSM edits checked on 21 December 2026. The baseline map and listing input is [Overture 2026-12-16.0](../data/README.md). Release dates do not date each observation. See the [bundled attribution and derivative licences](../public/atlas/intelligence-notices.txt) including ODbL, Places notices and the separate CC BY 4.0 indicators. No additional online API or user location is needed.

## Implementation and reproduction

The three static gzip files total 747,595 bytes. They load only on opening the mode. Each uses south-first rows and the existing east/north frame. The decoder checks lengths. The renderer converts depth to local coordinates in one Cesium post-process stage. Changing a texture rebuilds the stage to avoid an incomplete sampler during Cesium's asynchronous upload. Opacity updates a uniform. The height field indexes HSR footprints or at most four nearby 2,048 m walk cells, rasterizes a 1,024 m square at 1 m and refreshes after moving over 256 m on either axis. Edge pixels can tint nearby surfaces. The inspector uses original rings. Existing motor actors are grouped into pooled points. No extra simulation runs.

With the existing regional source cache, generated cells, district, place database and metro release available, run from the project root using the pipeline environment.

```sh
curl -fL https://data.worldpop.org/GIS/Population/Global_2000_2020_1km/2020/IND/ind_ppp_2020_1km_Aggregated.tif -o "$HOME/.cache/atlas/regional-v1/ind_ppp_2020_1km_Aggregated.tif"
python pipeline/regional_refresh.py ~/.cache/atlas/building-update
python pipeline/temporal_tiles.py
python pipeline/regional_estimates.py
python pipeline/regional_publish.py
cd pipeline
python land_activity.py
python indicators.py
python -m unittest intelligence_test
```

The main file has eight interleaved unsigned bytes per cell in the order building parts, road rank, green, water, amenities, commerce, stations and bus stops. Counts saturate at 255. None saturated in this release. The land file has six bytes in the five land-use categories above followed by the metro flag. The indicators file stores tree percentages then little-endian unsigned 16-bit population densities in tens, reserving 65535 for missing. Both external raster inputs use pinned SHA-256 checks.

## Building accuracy

Open **City Intelligence**, enable **3D heights**, then **Building accuracy**. The local square uses blue for changes in the OSM pass, green for unchanged tagged heights, cyan for 2023 satellite estimates, amber for floor-based and procedural estimates and purple for missing information. The ordinary density grid remains visible beyond this square. Updated footprints can still have inferred heights. The legend counts checked input rings, additions and matched height updates separately. A checked ring has been processed against the available extracts. This does not establish a recent field survey.

Select a roof to inspect its evidence. Searching for a place also opens footprint details independently of the overlay. Point-in-polygon containment establishes a spatial match only. An existing matching building identifier is stronger evidence. Outside a footprint, the distance is measured to the nearest outline within the loaded tile. It is neither a walking distance nor an entrance.

The evidence manifest is fetched on demand. It stores original height origins as sparse per-cell lists and updates by the collision ring index before display sorting. Regional satellite flags use one bit per ring in that same order, least significant bit first, encoded as base64. Empty masks are omitted. One session shares the validated response. If that response is unavailable, the map and place lookup continue to work.

## Refresh verification on 21 December 2026

Run `sh e2e/geo-accuracy.sh /tmp/atlas-accuracy` against the production server using an unused capture directory. The agent-browser run included the following checks.

| View                      | Result                                                                                                                                                                                                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Urban Vault 468           | [Baseline](visuals/building-accuracy/baseline.png), [new details](visuals/building-accuracy/urban-vault.png) and [mobile](visuals/building-accuracy/urban-vault-mobile.png) show the same location. The updated panel explains the 10.4 m gap.              |
| City Intelligence         | [HSR](visuals/building-accuracy/hsr.png) and [Whitefield](visuals/building-accuracy/whitefield.png) both loaded geometry evidence. The selected station pin also falls outside an outline.                                                                  |
| Astro Maison Douce        | The [selected footprint](visuals/building-accuracy/height.png) uses 15.1 m from [OSM way 1428812048](https://www.openstreetmap.org/way/1428812048).                                                                                                         |
| Tooth Craft Dental Clinic | The [new footprint](visuals/building-accuracy/footprint.png) comes from [OSM way 1591854610](https://www.openstreetmap.org/way/1591854610). The displayed 9 m height is inferred. [Walk](visuals/building-accuracy/walk.png) loaded street geometry nearby. |

Five 210-frame samples on the test machine recorded 60 FPS and 16.7–16.8 ms p95 frame time. The browser reported no console errors or failed map requests. The mobile check used a 390 × 844 Chromium viewport. Results are local samples. The separate place benchmark returned 95.8% Recall@1 and 100% Recall@5 for 24 positive cases, with all three unsupported-number checks passing. All three Urban Vault 468 spellings ranked first.

## Browser validation

Run `sh e2e/intelligence.sh /tmp/atlas-intel` with a fresh output directory and the production server on port 3130. The browser exercise covers the 17 selections, stacked overlays, a clicked HSR building, Yelahanka Lake, Whitefield, MG Road, band filtering, 35% opacity, altitude changes, mobile layout and exit. The final run had no console or page errors. A 210-frame HSR sample at 1360 × 860 with both overlays showed 60 FPS, 16.7 ms p95, 110 MiB JS heap and 306 WebGL calls per sampled frame. This short local Chromium sample does not establish mobile GPU performance. The small viewport was 390 × 844.

At the initial HSR view the inspector returned 30 parts and a 12 m floor-based estimate at 12.91222°, 77.63624°. In a separate same-camera replay on 20 December 2026, setting Environment to 08:35 then 02:30 and closing the dialog showed 159 then 9 active simulated vehicles. These counts illustrate clock response and vary with the simulation.

### Regional satellite check

Run `sh e2e/regional-heights.sh /tmp/atlas-regional` with a new output directory. The five production searches below used the original place IDs as camera anchors. A pin inside a footprint does not confirm the tenant. The heights describe the footprint under the pin.

| Search                          |                        Previous procedural height |                            2023 satellite estimate |
| ------------------------------- | ------------------------------------------------: | -------------------------------------------------: |
| SperogenX Biosciences           | [6 m](visuals/building-accuracy/south-before.png) | [8.5 m](visuals/building-accuracy/south-after.png) |
| Sri Balaji Sunflower Apartments |                                              12 m |                                               18 m |
| Vaastu Greens                   |                                              15 m |                                               19 m |
| Vipfancynumber                  |                                              12 m |                                              5.5 m |
| Bawars Inn                      |                                               6 m |                                               14 m |

The two southern captures used the same camera and viewport at different local minutes. The production browser reported 57–60 FPS over the five short samples with no failed geometry requests. These samples describe one machine. The search benchmark returned all 24 targets in the first five results, including all three Urban Vault 468 variants at rank one.
