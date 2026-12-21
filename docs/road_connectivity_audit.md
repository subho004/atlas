# Regional motor road connectivity

## Passenger network

The [exporter](../pipeline/regional_auto.py) uses the staged [Overture transportation](https://docs.overturemaps.org/guides/transportation/) release. It matches connector IDs along the original segment, including interior connectors. Coincident coordinates alone cannot create a junction. Motorway and flagged or inaccessible directions are excluded. Access masks are conservative. No live closures, full turn restrictions or authoritative auto permit rules are available. This is intended for simulated travel only.

After building HSR and regional meshes and obstacles, run the following from the repository root with the [pipeline environment](data.md).

```sh
python pipeline/regional_auto.py
python -m unittest discover -s pipeline -p 'regional_auto*test.py'
pnpm exec vitest run src/features/atlas/engine/living/city-route.test.ts
```

The clearance pass checks surrounding buildings, water and trunks, plus HSR parked cars, other fixtures, poles and viaduct piers. It allows up to 1.5 m of lateral correction, narrows lane offsets on constrained roads and removes blocked connections. The largest remaining strongly connected component contains 941,900 vertices and 1,972,004 directed arcs. This excludes isolated roads. Static clearance tests sample the path centre and cannot guarantee the full swept vehicle envelope on sharp corners.

The browser fetches `/atlas/auto-roads.bin` on first use. The 10,036,165 byte gzip file decodes into compact coordinate, offset and adjacency arrays. A* favours wider roads, considers alternative nearby stops within 18 m and penalizes walking distance. A displayed final gap is straight-line distance to the pin, without a verified foot route. Pickups require a clear connected lane within 32 m. Temporary traffic and obstacles can still delay or stop a ride.

All 12 directions below routed with the new graph. The routes spanned 13.7 to 38.8 km and the largest drop-off gap was about 114 m. A separate audit at 0.1 m intervals checked 2,995,725 positions at 0.62 m clearance with no collisions. The committed regression test samples every 0.2 m or less using the Walk data, including generated poles and trees. These tests establish graph connectivity and sampled clearance. They do not simulate traffic along every route.

## Earlier endpoint-only baseline

The offline graph connects 2,140 of 2,236 adjacent cell pairs through shared motor endpoints. Only **5 of 12 directions** between the six sampled place pairs work when both ends use the closest motor endpoint. Selecting endpoints on the largest strongly connected component gives paths for all 12 directions, with offsets of up to 180.7 m. That offset can hide a barrier. These results measure the potential for cross-region routing. They do not validate door-to-door travel or represent successful in-game auto journeys.

## Reproduce

Use the Python environment and data credits in [the data guide](data.md). Stage the [search release](../data/README.md) for the fixed place IDs. Use the full regional source cache.

```sh
node pipeline/place-index.mjs
python pipeline/regional_source.py
python pipeline/regional_routes.py
python -m unittest discover -s pipeline -p 'regional_*test.py'
```

The full release uses `python pipeline/regional_source.py` followed by `python pipeline/regional_routes.py` without arguments. Both runs produced identical graph counts, distances and offsets. [The fixture pairs](../pipeline/regional_routes.py) resolve directly against SQLite by ID. A missing fixture stops the run. Urban Vault 468 uses the existing approximate listing pin. Station names identify place records and imply no service status.

## Measurements

Distances are kilometres along road centrelines. Each pair of distances shows forward then reverse travel. A dash means no path between the nearest endpoints. Access gaps measure Euclidean metres from each place pin to its nearest endpoint in the largest strongly connected component. The gaps are excluded from road distance.

| Place A → place B                                                 | Nearest km    | Connected km  | Access gaps A / B (m) | Distinct cells forward / reverse |
| ----------------------------------------------------------------- | ------------- | ------------- | --------------------- | -------------------------------- |
| BTM Layout Metro Station → Whitefield Railway Station             | — / —         | 34.35 / 33.63 | 37.1 / 180.7          | 17 / 17                          |
| Koramangala Police Station → Electronic City Police Station L & O | — / —         | 15.58 / 16.90 | 23.4 / 52.4           | 9 / 9                            |
| Indiranagar metro station → Hebbal PS BCP                         | 13.43 / 13.35 | 13.43 / 13.35 | 14.9 / 11.7           | 8 / 8                            |
| Jayanagar 5th Block Park → Yelahanka Jn Railway Station           | 31.07 / 30.11 | 31.07 / 30.11 | 18.2 / 31.2           | 18 / 14                          |
| Urban Vault 468 → Cubbon Park Gate 1                              | — / 13.61     | 14.58 / 12.78 | 7.2 / 110.6           | 8 / 8                            |
| Malleshwaram BBMP Office → Whitefield Railway Station             | — / —         | 30.29 / 29.52 | 17.1 / 180.7          | 15 / 15                          |

## Interpretation and next checks

- The [pinned Overture source](../pipeline/regional_source.py) provides the road segments. The audit reads 1,148 regional cells and restores the four reserved HSR cells from this extract in memory. It never writes over HSR. The geometric graph is independent of the live simulation's filtered lanes.
- The audit joins only endpoints matching exactly at the exported centimetre precision. Paths that merely cross do not connect. It applies motor class filters and directed access bits. Partial deny rules conservatively exclude the restricted direction for the entire segment. Abandoned, construction, tunnel, bridge and explicit level-rule links are excluded. The graph omits turn restrictions, connector IDs, private gate verification, lane clearance and real-time closures.
- Dijkstra uses 449,656 vertices and 983,808 directed arcs. The largest strongly connected component contains 347,612 vertices. Constraining both anchors to it guarantees connectivity by definition. The measured offsets and detours show where that compromise is costly. Reject inaccessible drop-offs until an actual walkable last leg has been verified.
- 22,934 endpoints are shared across cells. Ninety-six adjacent pairs lack a shared motor endpoint. Check the original road, water and grade-separation records at `(-8,-4) ↔ (-8,-3)`, `(-6,-5) ↔ (-6,-4)`, `(-6,-4) ↔ (-5,-4)`, `(6,4) ↔ (7,4)` and `(6,9) ↔ (7,9)` before treating those as missing links. The existence of a shared endpoint alone does not prove that both directions are legal.
