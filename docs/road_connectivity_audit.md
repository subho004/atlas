# Regional motor road connectivity

The offline graph connects 642 of 647 adjacent cell pairs through shared motor endpoints. Only **5 of 12 directions** between the six sampled place pairs work when both ends use the closest motor endpoint. Selecting endpoints on the largest strongly connected component gives paths for all 12 directions, with offsets of up to 180.7 m. That offset can hide a barrier. These results measure the potential for cross-region routing. They do not validate door-to-door travel or represent successful in-game auto journeys.

## Reproduce

Use the Python environment and data credits in [the data guide](data.md). Stage the [search release](../data/README.md) for the fixed place IDs. For the corridor build, first stage the district row groups with `python pipeline/sources.py`.

```sh
node pipeline/place-index.mjs
python pipeline/regional_source.py --corridor
python pipeline/regional_routes.py --source "$HOME/.cache/atlas/regional-v1/corridor"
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

- The [pinned Overture source](../pipeline/regional_source.py) provides 373,477 raw segments intersecting the crop, including non-road modes. The audit reads 338 regional cells and restores the four reserved HSR cells from this extract in memory. It never writes over HSR. The geometric graph is independent of the live simulation's filtered lanes.
- The audit joins only endpoints matching exactly at the exported centimetre precision. Paths that merely cross do not connect. It applies motor class filters and directed access bits. Partial deny rules conservatively exclude the restricted direction for the entire segment. Abandoned, construction, tunnel, bridge and explicit level-rule links are excluded. The graph omits turn restrictions, connector IDs, private gate verification, lane clearance and real-time closures.
- Dijkstra uses 307,210 vertices and 672,663 directed arcs. The largest strongly connected component contains 221,251 vertices. Constraining both anchors to it guarantees connectivity by definition. The measured offsets and detours show where that compromise is costly. Reject inaccessible drop-offs until an actual walkable last leg has been verified.
- 13,314 endpoints are shared across cells. Five adjacent pairs lack a shared motor endpoint. Check the original road, water and grade-separation records at `(-8,-4) ↔ (-8,-3)`, `(-6,-5) ↔ (-6,-4)`, `(-6,-4) ↔ (-5,-4)`, `(6,4) ↔ (7,4)` and `(6,9) ↔ (7,9)` before treating those as missing links. The existence of a shared endpoint alone does not prove that both directions are legal.
