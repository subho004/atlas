# Supervisor notes: Gate 1 (after wave 1)

Inputs: WS1 geospatial, WS2 engine, WS7 open source, WS8 UX/visual. Reports are verbatim in this folder.
These are the supervisor's working decisions, not final. The final doc records them as decision records D1-D12.

## Provisional decisions

| #   | Decision         | Provisional answer                                                                                                                                                         | Evidence                                                                                             | Confidence                                              |
| --- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| D1  | Engine           | Single Three.js (r187) + `3d-tiles-renderer` 0.5.5 on one local ENU frame. Cesium dropped from MVP. R3F only for UI/state; render loop imperative in one client-only leaf. | WS2-09 (no supported depth sharing, two loops), WS2-10 (Cesium no WebGPU), WS7-01/WS7-17 (ion terms) | Medium: needs a spike (mobile tile streaming at 30 fps) |
| D2  | Tile format      | 3D Tiles 1.1 with GLB content, built offline; compression pair to be decided by WS5/WS3                                                                                    | WS7-12/13                                                                                            | Open                                                    |
| D3  | Terrain          | Copernicus GLO-30 (DSM), flattened under footprints, self-built mesh tiles. Cesium World Terrain rejected for MVP (ion licence).                                           | WS1-16, WS1-20                                                                                       | Medium                                                  |
| D4  | Building data    | Overture buildings as base (ODbL), OSM overlay for height/levels/names/roads/water/trees; per-building source + confidence flags                                           | WS1-10, WS7-19                                                                                       | Medium: HSR completeness unmeasured                     |
| D9  | WebGPU           | WebGL2 baseline; WebGPU opt-in behind a flag after a benchmark                                                                                                             | WS2-11, WS2-12                                                                                       | High                                                    |
| D7  | Visual direction | Faithful-realistic, PBR Neutral tone mapping, dark translucent HUD; scene hexes are ASSUMPTIONS until calibrated against a reference board                                 | WS8-12/13/16                                                                                         | Low-medium                                              |

## Conflicts and corrections found while merging

- WS7-19 says Google Open Buildings is CC-BY-4.0 _or_ ODbL; WS1-06 agrees. WS1-08 says Microsoft footprints are CDLA-Permissive-2.0 while WS7-19 (via Overture docs) says "ODbL". These are different: the Microsoft _original_ dataset is CDLA-Permissive-2.0; the Overture _merged_ product is ODbL. Not a contradiction, but the final doc must say which dataset is meant.
- WS2 says 3d-tiles-renderer is "Apache-2.0 plus a Caltech/JPL name-endorsement restriction"; WS7 says Apache-2.0 only. Resolve in the legal pass by reading the LICENSE/NOTICE.
- WS7 treats takram atmosphere as an optional MVP dependency; WS2 reports it is Beta and not lightweight (clouds especially). Supervisor ruling: MVP sky = analytic/LUT sky; takram atmosphere is evaluated, volumetric clouds are Future.
- WS8 handoff mentions "WS4 (data and coverage)" but WS4 in the plan is simulation; the coverage polygon and spawn list belong to WS1/WS6. Re-routed.
- WS8 found 0 images viewed; WS1 found 0 verified OSM counts. Both are explicit gaps, carried to the risk register.

## Gaps sent forward

1. HSR OSM/Overture completeness audit (week-1 task; kill criterion in WS1).
2. India geospatial guidelines text (storage localisation, foreign entity rules): unverified, secondary sources only -> legal pass.
3. 3d-tiles-renderer mobile draw-call/SSE behaviour: spike needed.
4. Tile-embedded compression support (KTX2/meshopt/Draco in 3d-tiles-renderer): unverified -> WS5.
5. Palette calibration against photos; Commons image licences.
6. Overpass mirrors failed; retry from a normal network before building.

## Assumptions used (no user answer yet)

Non-commercial / early-stage, low budget; "realistic" = convincing stylised-realistic, not photogrammetry; "physics accurate" = astronomically correct sun and season, plausible rest; first release ~10-14 km2 HSR; bounded city, not globe scale; Google 3D Tiles/Cesium ion are not runtime dependencies.
Questions to put to the user in the final summary: commercial intent, monthly budget, device floor, tolerance for stylised look.
