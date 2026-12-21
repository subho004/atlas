# Metro and transportation plan

## Operational evidence

[BMRCL's network overview](https://english.bmrc.co.in/about-us/) lists 103.6 km in service. The operator's corridor lengths are rounded independently. Review dated notices before publishing changes.

| Corridor | Operational extent reported              | Distance |
| -------- | ---------------------------------------- | -------: |
| Purple   | Whitefield to Challaghatta               | 43.49 km |
| Green    | Madavara to Silk Institute               | 33.46 km |
| Yellow   | RV Road to Delta Electronics Bommasandra | 19.15 km |
| Pink     | Southern section from Kalena Agrahara    |   7.5 km |

The [10 August 2025 inauguration notice](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2154848&lang=2&reg=48) reports 16 Yellow stations and a foundation ceremony for Phase 3. The [December 2026 government bulletin](https://newindiasamachar.pib.gov.in/WriteReadData/flipbook/2026/Dec/1st/English/files/basic-html/page45.html) names the other end of the Pink section Tavarekere. BMRCL uses Suddaguntepalya. Confirm the station identifier before linking these names. The cited evidence does not establish service on the remaining Pink alignment, Blue or Orange.

## Implementation boundaries

The [existing HSR generator](../pipeline/metro.py) builds an illustrative Yellow viaduct. [Metro animation](../src/features/atlas/engine/living/metro.ts) interpolates motion and dwell along tracks. Treat train positions and timing as simulation. None of the corridor totals above measures Atlas coverage.

1. Match rail segment IDs to verified lines, stations, entrances and levels. Keep the source, verification date, operating status and confidence for each section. Hold ambiguous infrastructure out of service.
2. Export contiguous track distances and platform projections before clipping geometry to cells. Preserve identifiers through interchange stations. Check portal transitions and clearance before drawing elevated spans.
3. Reuse the existing train motion and operating windows where verified. Keep unknown headways unspecified. Activate nearby train models only and retain simulation phase when changing regions.
4. Associate verified entrances with reachable foot paths and nearby auto drop-off edges. Check the directed [trip planner](../src/features/atlas/engine/living/trip.ts) for legal stops before offering a ride. Keep regional graph swaps from invalidating an active trip.
5. Validate station search, approach, passenger access, both train directions and interchange connections before enabling missions that require them. Preserve existing HSR missions and progression.

## Regional station and alignment release

[The compiler](../pipeline/regional_metro.py) reads [the 4 December 2026 snapshot](https://github.com/Vonter/bmrcl-gtfs/tree/b5c5a690bb2a3c9a7eb836119660cfee63e16e13) from Vonter's unofficial, OSM-derived feed. The checksum pins a 539,301-byte GeoJSON file. The operator establishes operational status. The mapped points and alignments come from contributors and carry no guarantee of survey accuracy. The snapshot labels Pink relation 21817260 as construction, conflicting with the operating status above. Atlas omits the Pink service overlay pending reconciliation.

[The regional dataset](../public/atlas/metro-stations.json) contains 83 unique stations. Purple has 37 memberships, Green 32 and Yellow 16. Majestic and RV Road each serve two included lines. The 235 linked entrance points cover 81 stations. Chikkabidarakallu and Manjunathanagara have no mapped entrance in this release. Coordinates for stations, entrances and rail points are absolute metres east and north of the existing HSR origin.

The six full-length directional route relations omit short workings. The tracks lack vertical separation, tunnel transitions, access clearance and platform elevations. They are suitable for map presentation. Animated operations still require the engineering checks above. Sampling both mapped Yellow service paths every 5 m found a maximum distance below 4 mm to the closest corresponding raw Overture rail segment. Both derive from OpenStreetMap, so this agreement checks projection and source consistency only.

The compiler links 51 station centres to existing search records and writes [32 missing centres](../data/metro-places.json). Nearby candidates must match a transit category, a compatible name and a proximity threshold of 145 m. Five reviewed local spellings supplement name matching. Transit-adjacent shops, ticket counters and separate entrances cannot substitute for stations. A matched search record retains its original location and spelling, which can differ from the station centre. The `placeId` field links the records. Re-review these links after a source refresh.

### Refresh and validate

Use the pipeline environment with Shapely installed. Stage the ordinary SQLite index before regeneration. The compiler ignores its own prior supplement. It reads the cached snapshot if present and otherwise fetches the pinned file over HTTPS. Rebuild the index after refreshing the supplement.

```sh
node pipeline/place-index.mjs
python pipeline/regional_metro.py
pnpm exec prettier --write data/metro-places.json
python pipeline/regional_metro_test.py
node pipeline/place-index.mjs
```

The release checks unique places and station codes, expected memberships, service relation IDs, projection bounds, station distances from both routes and entrance proximity. A geographic match alone does not prove a usable pedestrian or auto connection. The checked-in search and geometry data can be regenerated without replacing HSR's metro models.

## Regional map operation

Open Places and choose Show Bengaluru. The map shows three routes and the Yellow Line's simulated trains. Select a station and then its place result. The station card links to individually mapped entrances. Unlabelled doors do not receive invented gate numbers.

[The map simulation](../src/features/atlas/engine/living/rail-map.ts) projects each of the 16 Yellow stops onto both route polylines. It reuses Atlas's terminal departures, IST service calendar, dwell time and two district stop offsets. Intermediate times are estimates interpolated from those anchors. The dots show simulated positions. Purple and Green show geography only. This release adds no regional 3D viaducts, live arrival predictions or passenger boarding.
