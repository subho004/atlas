# WS1: Geospatial data

- Local transcript: `raw/ws1-geospatial-data.jsonl`
- Tool calls made: 40

## Brief given to the agent

You are workstream WS1 (Geospatial data) for Project Atlas: a lightweight, realistic, browser-based 3D recreation of Bengaluru, starting with HSR Layout (approx bbox 12.90-12.93N, 77.62-77.66E; verify the real boundary), expanding city-wide later. Two modes: aerial flight and first-person walking. Today is 2026-12-17; record access dates and source versions. This is research only: write no files, install nothing.

Use WebSearch and WebFetch extensively. Prefer official portals, dataset docs/licence pages, papers, GitHub. VERIFIED means you fetched and read the page (not a snippet). Give direct URLs only.

Scope (not yours: mesh generation, legal verdict, storage format; just record licence terms and URLs): for each source establish coverage, resolution/accuracy, update frequency, access/download method, API limits, licence + attribution + commercial-use + bulk-download/self-hosting permission, and completeness for HSR Layout:

1. OpenStreetMap HSR: counts of buildings (with height/building:levels), roads by class, footpaths, landuse, water, trees, amenities (schools, hospitals, shops). Give the Overpass/Geofabrik/other method and, if you can execute a query via fetch, real numbers; otherwise mark UNVERIFIED.
2. Google Open Buildings v3 (incl. 2.5D temporal height data): India coverage, confidence, licence (verify exactly), value over OSM.
3. Microsoft Global ML Building Footprints (India): licence (ODbL?), heights, overlap with Google.
4. Other footprint datasets (e.g. VIDA/Google-Microsoft merge, Overture Maps buildings, Indian govt/BBMP/BDA, Karnataka GIS portals).
5. Bhuvan/ISRO/NRSC, Survey of India, Karnataka open-data, BBMP/BDA, India Geospatial Data Guidelines 2021: what is offered, resolution, licence, redistributable vs view-only.
6. Terrain: Copernicus GLO-30, SRTM, NASADEM, ALOS AW3D30, CartoDEM, Cesium World Terrain: resolution, accuracy, DSM vs DTM at HSR, licence, download.
7. Lakes/parks/vegetation/tree canopy (Agara, Bellandur, Sarakki, BDA parks, ESA WorldCover, Meta canopy height, etc.): what OSM has, what is missing.
8. Metro/bus/rail: Namma Metro, BMTC, rail GTFS/OSM availability and licence.
9. Imagery: Sentinel-2, NICFI/Planet, Maxar open data, govt, Google/Bing (usually not redistributable): usable for ground texture or not.
10. A recommended per-attribute data hierarchy (footprint, height, roof, use, name, terrain, trees, water) with fallback chain and a confidence flag; rough HSR data volumes (feature counts, MB).
    Also: an HSR GAP TABLE (layer | source | completeness | how measured | gap | mitigation), and known Bengaluru-specific data quality problems.

Deliverable (cap ~1,800 words, <= ~45 notes). Each note:
[WS1-nn] CLAIM: one sentence / EVIDENCE: direct URL (accessed date; version) / STATUS: VERIFIED|UNVERIFIED|ASSUMPTION / LICENCE: SPDX or terms + obligation / IMPACT: MVP|Future
End with: Recommendation (ranked, with kill criterion), Rejected alternatives, Gaps/unknowns, Handoffs to other workstreams, the HSR gap table. Do not pad; do not present memory as fact.

## Final report (verbatim)

WS1 Geospatial data report. All access dates 2026-12-17. I did the research myself with no sub-workers, and I wrote no files.

**Biggest caveat:** every Overpass mirror I tried (overpass-api.de, kumi, private.coffee, fr, mail.ru) timed out or returned a DB error. The OSM /api/0.6/map call for a small bbox came back truncated. So there are NO verified OSM feature counts for HSR. Every count is UNVERIFIED.

**Recommendation (ranked)**

1. Build on the Overture `buildings` theme as the footprint base. It is ODbL and already merges OSM (top priority), Microsoft and Google. Overlay OSM for height, levels, names, roads, paths, water, trees and POIs. Overture release 2026-12-16.0 is the one the docs name.
2. Terrain: Copernicus GLO-30 as the baseline. It is a DSM. Mitigate by flattening it under building footprints and trees. Use NASADEM or AW3D30 only as cross-checks.
3. Height fallback chain: OSM `height`, then OSM `building:levels` x 3 m, then Google 2.5D temporal height (4 m effective resolution), then Microsoft ML height, then a default by building type. Carry a per-building confidence flag.
4. Trees come from OSM nodes plus the Meta 1 m canopy height map as a statistical fill. Ground texture should be procedural, tinted by landuse (OSM) and WorldCover.
5. Kill criterion, to run in week 1: query OSM and Overture for the HSR bbox. If OSM buildings plus Overture-merged ML footprints cover under 90% of building roofs, or fewer than 80% of the check roads and paths match imagery, in a manual check of 5 sample 250 m cells, stop and buy or commission survey-grade data. Also stop if a legal read of the Indian geospatial guidelines blocks self-hosting.

**Notes**

[WS1-01] CLAIM: Live Overpass counts could not be obtained. / EVIDENCE: overpass-api.de, overpass.kumi.systems, overpass.private.coffee, overpass.openstreetmap.fr and maps.mail.ru all failed (2026-12-17) / STATUS: UNVERIFIED / LICENCE: n/a / IMPACT: MVP. Re-run from a normal machine. Queries needed: `way[building](12.90,77.62,12.93,77.66); out count;` plus the same filtered by `height` and `building:levels`; `way[highway]` by class; `natural=tree`; `amenity=school|hospital`; `shop`; `natural=water`; `landuse`. A Geofabrik India extract (Geofabrik was not fetched) or an Overture query is the offline alternative.

[WS1-02] CLAIM: OSM is ODbL. You must credit OpenStreetMap and name the ODbL in a visible place. Adapted databases stay ODbL. Model outputs are not covered, except where they recreate substantial OSM data. / EVIDENCE: https://www.openstreetmap.org/copyright and https://osmfoundation.org/wiki/Licence/Attribution_Guidelines (2026-12-17) / STATUS: VERIFIED / LICENCE: ODbL-1.0, attribution plus share-alike on the database / IMPACT: MVP.

[WS1-03] CLAIM: The OSM Bengaluru wiki reports over 500 km of pedestrian ways, about 20 km of cycle lanes, over 4,000 trees, and roughly monthly mapping parties in 2023-25. These are city-wide figures, not HSR figures. / EVIDENCE: https://wiki.openstreetmap.org/wiki/Bengaluru (2026-12-17; undated) / STATUS: VERIFIED for the claim, not for HSR counts / LICENCE: ODbL / IMPACT: MVP.

[WS1-04] CLAIM: Anecdotes say OSM HSR buildings and roads were traced early but names and POIs were thin. A HSR mapping party was held in January 2024. / EVIDENCE: search snippets of the OSM wiki and user diaries (https://www.openstreetmap.org/user/BharataHS/diary/39177), 2026-12-17 / STATUS: UNVERIFIED (snippets only) / LICENCE: n/a / IMPACT: MVP.

[WS1-05] CLAIM: No formal HSR boundary was found. Wikipedia gives only a centre of about 12.91N, 77.64E, between Hosur Road and Sarjapur Road, with seven sectors. The proposed bbox probably spills into Agara, Koramangala, Bellandur and Silk Board. / EVIDENCE: https://en.wikipedia.org/wiki/HSR_Layout (2026-12-17) / STATUS: VERIFIED (centre only); boundary UNVERIFIED / LICENCE: CC BY-SA / IMPACT: MVP. Use the BBMP/GBA ward polygons or BDA layout boundary instead.

[WS1-06] CLAIM: Google Open Buildings v3 (May 2023) covers India. Confidence scores run 0.65-1.0, and the 80/85/90% precision thresholds are given per tile. / EVIDENCE: https://sites.research.google/gr/open-buildings/ (2026-12-17; v3) / STATUS: VERIFIED / LICENCE: CC-BY-4.0 or ODbL-1.0, your choice, with attribution / IMPACT: MVP. Downloads: per-tile, Colab, HDX, Earth Engine, or a gsutil bulk copy (178 GB polygons).

[WS1-07] CLAIM: The Google 2.5D temporal dataset has annual rasters for 2016-2023 and includes India. Effective resolution is about 4 m and the rasters are at 50 cm. Height MAE is 1.5 m, but it was validated only in North America, Europe and Japan, so Global South accuracy is unknown. / EVIDENCE: https://sites.research.google/gr/open-buildings/temporal/ (2026-12-17; v1) / STATUS: VERIFIED / LICENCE: CC-BY-4.0 or ODbL-1.0 / IMPACT: MVP as a fallback height only. Expect noise in dense areas.

[WS1-08] CLAIM: Microsoft Global ML Building Footprints is under CDLA-Permissive-2.0, not ODbL. India was the largest addition in the March 2024 update (110M edits, from Maxar and Vexcel imagery 2019-23). Heights are neural-net estimates averaged per polygon, and null where unmeasured. The latest entry on the page is 2026-11-12. / EVIDENCE: https://github.com/microsoft/GlobalMLBuildingFootprints (2026-12-17) / STATUS: VERIFIED / LICENCE: CDLA-Permissive-2.0, keep the licence text, no share-alike / IMPACT: MVP. Distribution is via dataset-links.csv quadkeys or Planetary Computer.

[WS1-09] CLAIM: The VIDA Google-Microsoft-OSM merge v2.0 (2024-09-04) is ODbL, has a per-footprint source label, and is available as GeoParquet, FlatGeobuf and PMTiles. India coverage is not stated on the page. Source data dates are Google 2023-10, Microsoft and OSM 2024-05, so it is stale relative to Overture. / EVIDENCE: https://source.coop/vida/google-microsoft-osm-open-buildings (2026-12-17; v2.0) / STATUS: VERIFIED / LICENCE: ODbL-1.0 / IMPACT: Future (fallback).

[WS1-10] CLAIM: Overture buildings are ODbL. Sources are OSM (highest priority), Esri Community Maps, Microsoft and Google ML roofprints, and a few national sets. `building_part` comes from OSM only. Heights are merged between matched features. / EVIDENCE: https://docs.overturemaps.org/guides/buildings/ (2026-12-17; release path 2026-12-16.0, page text last updated 2026-10-14) / STATUS: VERIFIED / LICENCE: ODbL-1.0 / IMPACT: MVP. Download from S3 or Azure as GeoParquet. Check per-feature `sources` for attribution.

[WS1-11] CLAIM: Value of the ML footprints over OSM is gap-filling where OSM is unmapped, and ML heights where OSM has none. Open Buildings v3 also has no height in the main product. The value in dense, irregular Indian neighbourhoods is unmeasured. / EVIDENCE: derived from [06]-[10]. A 2025 study compares OSM against Google and Microsoft footprints in several cities but does not show Bengaluru: https://web3.arxiv.org/pdf/2508.12872 (snippet) / STATUS: ASSUMPTION / IMPACT: MVP. Measure the gap in week 1.

[WS1-12] CLAIM: The BBMP ward maps on OpenCity are mostly KML and listed as Public Domain (2023 final, 225 wards; 2022, 243 wards), but the 2022 KML says "No License Provided". No BBMP/BDA/KGIS building footprints were found. BBMP's ward GeoServer WFS has a 50-feature default cap, and its address was a bare IP. / EVIDENCE: https://data.opencity.in/dataset/bbmp-wards-delimitation-2023 (search snippet, 2026-12-17) / STATUS: UNVERIFIED / LICENCE: check per resource / IMPACT: MVP for ward and boundary only. Note that the city's ward structure has changed again under the 2025 GBA delimitation (data.opencity.in/dataset/activity/gba-wards-delimitation-2025).

[WS1-13] CLAIM: Karnataka (KSRSAC/KGIS) boundary data exists as SHP and KML, but its licence status is unclear. Scraped KGIS polling-station boundaries are on GitHub. / EVIDENCE: DataMeet threads in search results (2026-12-17) / STATUS: UNVERIFIED / LICENCE: unknown, probably NDSAP/GODL, not confirmed / IMPACT: Future.

[WS1-14] CLAIM: Bhuvan's Open Data Archive lists Ortho, DEM, Elevation and other products behind a login, with Policy, Disclaimer and FAQ pages. Resolution and redistribution terms are not stated on the page I fetched. I did not find a verified redistributable Bhuvan product. / EVIDENCE: https://bhuvan-app3.nrsc.gov.in/data/download/index.php (2026-12-17) / STATUS: UNVERIFIED / LICENCE: unknown, treat as view-only until proven otherwise / IMPACT: Future.

[WS1-15] CLAIM: India's 2021 geospatial guidelines (as described by secondary sources) relax prior restrictions, but still require India-located storage and processing for finer-than-threshold maps, and restrict foreign entities to API-based licences. A DST order of 2022-11-28 requires at least one serving copy in an India-located cloud. The official PDF returned 404 and the geospatial.dst.gov.in portal failed on a certificate error. / EVIDENCE: search results at https://dst.gov.in/sites/default/files/DST%20OM%20dated%2028th%20November%202022.pdf and https://indiabudget.gov.in/economicsurvey/ebook_es2022/files/basic-html/page362.html (snippets, 2026-12-17) / STATUS: UNVERIFIED / LICENCE: n/a (regulation) / IMPACT: MVP risk. Hand to the legal workstream.

[WS1-16] CLAIM: Copernicus GLO-30 is a 30 m DSM with under 4 m absolute vertical error (LE90) and under 6 m horizontal error (CE90). It is free to the public, and redistribution needs the DLR/Airbus/EU/ESA notice. / EVIDENCE: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM (2026-12-17) / STATUS: VERIFIED / LICENCE: Copernicus DEM licence with a source notice; adapted data needs a modified notice / IMPACT: MVP. Download via the Copernicus Browser, the API, or an S3 bulk copy with temporary credentials. At HSR, rooftops and tree canopy are baked in, so heights are biased upward in an urban area.

[WS1-17] CLAIM: NASADEM HGT v001 is at 1 arc-second, and LP DAAC says it is openly shared without restriction under EOSDIS guidance. The Data.gov mirror lists no licence. / EVIDENCE: https://www.earthdata.nasa.gov/data/catalog/lpcloud-nasadem-hgt-001 (search snippet; direct fetch was redirected and not read) / STATUS: UNVERIFIED / LICENCE: NASA open data, cite the DOI / IMPACT: Future (cross-check only). It is a reprocessed SRTM, so it is a DSM from the 2000 acquisition.

[WS1-18] CLAIM: ALOS AW3D30 states free use for commercial and non-commercial purposes under JAXA terms, with a registration form to download. The JAXA site was down and I could not read the terms or the redistribution clause. / EVIDENCE: https://www.eorc.jaxa.jp/ALOS/en/dataset/aw3d30/ (search snippet; terms page https://www.eorc.jaxa.jp/ALOS/en/aw3d30/terms.htm unreachable, 2026-12-17) / STATUS: UNVERIFIED / LICENCE: JAXA terms, credit required / IMPACT: Future. It is also a DSM.

[WS1-19] CLAIM: SRTM, CartoDEM and the DSM vs DTM accuracy at HSR were not checked. From memory, SRTM is 1 arc-second (30 m) for India and CartoDEM is roughly 10-30 m and held on Bhuvan. / EVIDENCE: none fetched / STATUS: ASSUMPTION / LICENCE: unknown / IMPACT: Future. No bare-earth DTM was found for HSR, so GLO-30 flattening is the mitigation.

[WS1-20] CLAIM: Cesium World Terrain is 30-90 m between about -60 and 60 degrees latitude, which includes India. Use needs a Cesium ion account and is governed by the ion Terms of Service and the Global 3D Content Terms. The page is silent on self-hosting. / EVIDENCE: https://cesium.com/platform/cesium-ion/content/cesium-world-terrain/ (2026-12-17) / STATUS: VERIFIED for resolution; terms UNVERIFIED / LICENCE: Cesium ion ToS, attribution is automatic in Cesium software / IMPACT: MVP-optional. Its sources are not named, so it is no better than GLO-30 for HSR.

[WS1-21] CLAIM: The Meta canopy height map is 1 m resolution, free for commercial use, on AWS and Earth Engine. It is derived from imagery from 2009-2020 (about 80% from 2018-20). The licence name was not stated on the page. / EVIDENCE: https://sustainability.atmeta.com/blog/2024/04/22/using-artificial-intelligence-to-map-the-earths-forests/ (2026-12-17) / STATUS: VERIFIED except the licence name / LICENCE: unspecified "commercial use", confirm on the AWS registry before shipping / IMPACT: MVP. It is a model estimate, so height errors in dense canopy are likely, and the date lag is large.

[WS1-22] CLAIM: ESA WorldCover (10 m land cover) and Sentinel-2 (10 m) are too coarse for individual trees or ground texture. Sentinel data is free, full and open with attribution. WorldCover fetch failed. / EVIDENCE: https://worldcover2021.esa.int/ (unreachable) and the Sentinel legal notice PDF (unreadable), 2026-12-17 / STATUS: ASSUMPTION (CC-BY-4.0 and 10 m from memory) / IMPACT: Future. Use only for landuse tint and to cross-check lakes.

[WS1-23] CLAIM: The NICFI Planet tropical mosaics left the NICFI programme on 2025-01-24, Planet imagery was removed from Global Forest Watch on 2025-04-01, and the original terms were non-commercial. Treat it as unusable. / EVIDENCE: https://www.globalforestwatch.org/blog/data-and-tools/planet-imagery-changes-gfw (search snippet, 2026-12-17) / STATUS: UNVERIFIED (snippet) / LICENCE: non-commercial / IMPACT: Rejected.

[WS1-24] CLAIM: Maxar Open Data, Google, Bing and government imagery were not researched. Google and Bing imagery are normally not redistributable. / EVIDENCE: none / STATUS: ASSUMPTION / IMPACT: Future.

[WS1-25] CLAIM: The Vonter/bmtc-gtfs dataset (GTFS, GeoJSON and CSV for routes and stops, scraped from the official Namma BMTC 2.0 app) is ODbL-1.0. The page notes that "some individual contents of the database are under copyright by BMTC", and warns of inaccurate timetables. OSM contributors call its quality poor, and there was no official GTFS at the time of that thread. / EVIDENCE: https://github.com/Vonter/bmtc-gtfs and https://wiki.openstreetmap.org/wiki/Talk:Bengaluru/Buses (2026-12-17; the thread is undated) / STATUS: VERIFIED / LICENCE: ODbL-1.0 with a BMTC copyright caveat / IMPACT: Future.

[WS1-26] CLAIM: Press reports say BMTC and BMRCL announced a release of open GTFS data, with static first and realtime later. I did not find the official feed, its date or its licence. An unofficial Namma Metro GTFS is on DataMeet and GitHub. / EVIDENCE: https://www.deccanherald.com/india/karnataka/bengaluru/in-historic-first-namma-metro-bmtc-open-up-their-data-to-help-public-transport-users-in-bengaluru-3160955 (search snippet; the fetch returned 403) and https://groups.google.com/g/datameet/c/h5uI8DMlgi4 / STATUS: UNVERIFIED / LICENCE: unknown / IMPACT: Future. Metro lines and stations are also in OSM (ODbL), so use OSM for the MVP.

[WS1-27] CLAIM: Lakes: OSM has lake mapping in Bengaluru (a "Bangalore lakes mapping project" exists on the wiki, but I only saw one stub page). I found no measured completeness for Agara, Bellandur or Sarakki. / EVIDENCE: https://wiki.openstreetmap.org/wiki/Bangalore_lakes_mapping_project/Pattandur_lake (snippet) / STATUS: UNVERIFIED / LICENCE: ODbL / IMPACT: MVP. Check lake polygons against Sentinel-2 or imagery by eye.

[WS1-28] CLAIM: Rough HSR volumes are an estimate: the bbox is about 14 km² (0.03 deg x 0.04 deg). I guess 15k-30k buildings, 3k-6k road and path ways, and about 1k-4k trees. Footprints would be roughly 5-20 MB as GeoJSON and roughly 2-8 MB as GeoParquet. GLO-30 for the bbox is under 1 MB. / EVIDENCE: none (back-of-envelope) / STATUS: ASSUMPTION / IMPACT: MVP planning only.

**Per-attribute hierarchy**

| Attribute | Fallback chain                                                                                         | Flag                             |
| --------- | ------------------------------------------------------------------------------------------------------ | -------------------------------- |
| Footprint | OSM, then Overture-conflated Microsoft/Google, then Open Buildings with confidence at least 0.8        | source label plus confidence     |
| Height    | OSM height, then levels x 3 m, then Google 2.5D, then Microsoft height, then default by type           | measured / levels / ML / default |
| Roof      | OSM `roof:*` tags, then default flat or gabled with a colour from imagery; no usable open source found | default                          |
| Use       | OSM building, amenity, shop and landuse tags, then Overture class, then residential                    | tagged / inferred                |
| Name      | OSM only                                                                                               |                                  |
| Terrain   | GLO-30, flattened under buildings, then NASADEM or AW3D30                                              | DSM                              |
| Trees     | OSM trees, then Meta canopy 1 m, then WorldCover tree cover                                            | surveyed / statistical           |
| Water     | OSM water, then WorldCover water, then Sentinel-2 mask                                                 |                                  |

**Rejected alternatives**

- NICFI/Planet imagery: programme ended and non-commercial.
- Google and Bing imagery: not redistributable, assumed.
- Bhuvan data: no verified redistributable product.
- Cesium World Terrain as the primary source: no better source than GLO-30 and licence-locked to ion, so keep it optional.

**Gaps and unknowns**

- All OSM counts, and any measured completeness for HSR.
- The official geospatial guidelines text.
- The JAXA, WorldCover and Sentinel terms.
- Maxar open data.
- The official BMTC/BMRCL GTFS licence.
- Whether the VIDA set covers India.
- The CartoDEM and SRTM specs.
- The Meta canopy licence name.
- The real HSR boundary.

**Bengaluru-specific data quality problems**

- Press and community sources describe sparse OSM building attributes and POI gaps.
- Unofficial BMTC timetables are unreliable.
- BBMP ward boundaries have changed repeatedly (2015, 2022, 2023, 2025 GBA).
- Open Buildings heights were not validated in India.
- DSM terrain includes rooftops and tree canopy.

**Handoffs**

- Legal: ODbL share-alike scope, attribution for CDLA, CC-BY and Copernicus, India server-localisation and foreign-entity rules (see [15]), Cesium ToS.
- Mesh and storage: the Overture GeoParquet schema; per-feature source and confidence fields.
- Data engineering: the week-1 Overpass/Overture counts and the completeness sample for the kill criterion.

**HSR gap table**

| Layer           | Source           | Completeness                        | How measured            | Gap                                    | Mitigation                   |
| --------------- | ---------------- | ----------------------------------- | ----------------------- | -------------------------------------- | ---------------------------- |
| Footprints      | OSM + Overture   | UNVERIFIED                          | not run                 | unmapped or merged buildings           | 5-cell visual audit; ML fill |
| Heights         | OSM, Google 2.5D | UNVERIFIED                          | not run                 | few tagged; ML unvalidated in India    | levels x 3 m; defaults; flag |
| Roof            | none             | none                                | -                       | no open source                         | procedural                   |
| Roads and paths | OSM              | UNVERIFIED (city-wide 500 km paths) | not run                 | possible missing small roads and names | audit against imagery        |
| Landuse, parks  | OSM, WorldCover  | UNVERIFIED                          | not run                 | BDA park polygons                      | OSM plus manual              |
| Water           | OSM              | UNVERIFIED                          | not run                 | lake edges                             | imagery check                |
| Trees           | OSM, Meta canopy | partial                             | city-wide 4,000         | far fewer than real                    | canopy fill                  |
| Terrain         | GLO-30           | complete, DSM                       | accuracy under 4 m LE90 | rooftops baked in                      | flatten                      |
| Transit         | OSM, Vonter GTFS | UNVERIFIED                          | not run                 | quality                                | OSM only                     |
| Ground texture  | none             | none                                | -                       | no redistributable imagery             | procedural                   |

## Web lookups made (audit trail)

- WebFetch: https://sites.research.google/gr/open-buildings/
- WebFetch: https://github.com/microsoft/GlobalMLBuildingFootprints
- WebFetch: https://docs.overturemaps.org/guides/buildings/
- WebFetch: https://lpdaac.usgs.gov/products/nasadem_hgtv001/
- WebFetch: https://overpass-api.de/api/status
- WebFetch: https://overpass.kumi.systems/api/interpreter?data=[out:json][timeout:60];(way["building"](12.90,77.62,12.93,77.66););out count;
- WebFetch: https://sites.research.google/gr/open-buildings/temporal/
- WebFetch: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM
- WebSearch: Namma Metro BMTC GTFS open data licence Bengaluru
- WebSearch: India Geospatial Data Guidelines 2021 open access terrain data 1:25000 contour restrictions DEM resolution
- WebFetch: https://overpass-api.de/api/interpreter?data=[out:json][timeout:60];way["building"](12.90,77.62,12.93,77.66);out count;
- WebFetch: https://dst.gov.in/sites/default/files/Final Approved Guidelines on Geospatial Data.pdf
- WebFetch: https://wiki.openstreetmap.org/wiki/Talk:Bengaluru/Buses
- WebFetch: https://www.deccanherald.com/india/karnataka/bengaluru/in-historic-first-namma-metro-bmtc-open-up-their-data-to-help-public-transport-users-in-bengaluru-3160955
- WebFetch: https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
- WebFetch: https://overpass.private.coffee/api/interpreter?data=[out:json][timeout:60];way["building"](12.90,77.62,12.93,77.66);out count;
- WebFetch: https://www.geospatial.dst.gov.in/Guidelines.aspx
- WebFetch: https://worldcover2021.esa.int/
- WebFetch: https://sustainability.atmeta.com/blog/2024/04/22/using-artificial-intelligence-to-map-the-earths-forests/
- WebFetch: https://www.openstreetmap.org/copyright
- WebFetch: https://overpass.openstreetmap.fr/api/interpreter?data=[out:json][timeout:60];(way["building"](12.90,77.62,12.93,77.66);way["building"]["height"](12.90,77.62,12.93,77.66);way["building:levels"](12.90,77.62,12.93,77.66););out count;
- WebFetch: https://maps.mail.ru/osm/tools/overpass/api/interpreter?data=[out:json][timeout:60];way["building"](12.90,77.62,12.93,77.66);out count;
- WebFetch: https://en.wikipedia.org/wiki/HSR_Layout
- WebFetch: https://github.com/Vonter/bmtc-gtfs
- WebSearch: Karnataka open data portal BBMP ward boundaries GeoJSON licence KGIS Bengaluru buildings
- WebFetch: https://overpass.osm.jp/api/interpreter?data=[out:json][timeout:60];way["building"](12.90,77.62,12.93,77.66);out count;
- WebFetch: https://source.coop/vida/google-microsoft-osm-open-buildings
- WebFetch: https://bhuvan-app3.nrsc.gov.in/data/download/index.php
- WebFetch: https://www.earthdata.nasa.gov/data/catalog/lpcloud-nasadem-hgt-001
- WebFetch: https://www.eorc.jaxa.jp/ALOS/en/dataset/aw3d30/aw3d30_e.htm
- WebSearch: ALOS AW3D30 terms of use redistribution commercial use JAXA licence
- WebSearch: NASADEM licence public domain 1 arc-second LP DAAC citation
- WebFetch: https://cesium.com/platform/cesium-ion/content/cesium-world-terrain/
- WebFetch: https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice
- WebSearch: Bengaluru OpenStreetMap data quality buildings coverage HSR Layout Bellandur lakes mapping completeness
- WebFetch: https://www.eorc.jaxa.jp/ALOS/en/aw3d30/terms.htm
- WebSearch: NICFI Planet basemaps programme ended tropical normalized analysis 2025 access
- WebFetch: https://wiki.openstreetmap.org/wiki/Bengaluru
- WebFetch: https://www.openstreetmap.org/api/0.6/map?bbox=77.640,12.910,77.645,12.915
