# Bengaluru implementation log

The expansion began on `v2` at `5ec55c6` and is now on `main`. This is an offline-generated, bounded simulation. See the [coverage matrix](bengaluru_coverage_matrix.md) for scope and the [quality tracker](bengaluru_quality_tracker.md) for screenshots, browser commands and performance caveats.

The 21 December building refresh covered the entire grid. The [data guide](data.md) separates mapped heights, floor counts, satellite estimates and procedural guesses. The [recordings](../assets/recording-notes/recording-index.md) show the updated world.

| Phase | Change                                                                                                                                   | Verification                                                                                                                                          |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | `3c0ad23` preserved the HSR frame and defined signed regional cells.                                                                     | [Audit and baseline](bengaluru_expansion_audit.md), negative coordinates and border tests                                                             |
| 2     | `173356a` added 338 urban cells, streamed geometry, elevation, Walk and regional search flights.                                         | Removed empty clipped parts before mesh generation. Fixed nearby prefix retrieval in both engines. Verified ten urban destinations and return to HSR. |
| 3     | `960c63f` linked directed streets, POI context, transit entrances and existing time and weather profiles.                                | [Street simulation](regional_simulation_profiles.md), BTM population and movement checks                                                              |
| 4     | `954c85d` added three metro corridors and simulated Yellow Line markers.                                                                 | [Service and access evidence](metro_and_transportation_plan.md), Madavara entrance flight. Regional auto routing followed in the street update.       |
| 5     | `054c3a2` added five ordered missions with ten named destinations.                                                                       | Both search backends resolve mission sites. Completed BTM to Koramangala with session recovery.                                                       |
| 6     | `43f48d4` extended coverage by 810 cells and indexed 30 additional GeoNames records.                                                     | 2,296 GLBs and 1,148 regional graphs checked. Nine outer destinations and the HSR return tested.                                                      |
| 7     | `fcf058c` fixed southern daylight, introduced historical vegetation tint and compressed terrain. `81b45f7` enabled walking across cells. | Bit-exact terrain reconstruction, daylight recapture, street crossing and independent lake seam retest.                                               |

## Release checks

- 679 tests across 93 Vitest files and 23 regional Python tests passed. Frozen installation, production dependency audit, lint, formatting, type checking, Next.js build, static export and Wrangler dry run passed locally.
- Search indexes cover 225,530 records. The 24 positive benchmark queries produced 95.8% Recall@1, 100% Recall@5 and Recall@10 and MRR@10 of 0.979. All three wrong-number cases passed. The local Next.js API took 7.8 ms median and 61.6 ms p95 across 27 serial requests with 95 SQL statements and zero duplicates among 88 results. These timings exclude the static worker.
- Browser exercises included district exploration, place search at desktop and mobile widths, missions, metro entrances, urban and outer flights and continuous Walk. The [export](cloudflare.md) was served locally. No publication or remote changes were made.

## Regional Walk and auto verification

- [Street comparisons and performance samples](bengaluru_quality_tracker.md#street-detail-and-passenger-rides) cover BTM Layout and Whitefield. The [connectivity audit](road_connectivity_audit.md) improved from 5 to 12 routable directions out of 12.
- In the production app, agent-browser completed a 234 m auto ride from Pulse Axis Healthcare to Samyukta Padavi Poorva College at 10:16 IST with simulated traffic. The ride crossed a cell boundary. At phone width, the test selected a city map pin, fitted the route, cancelled, exited and returned to HSR. No browser errors or failed resources appeared. A separate 16.1 km preview to HSR was checked without driving the full distance.
- Replays exposed an oncoming van deadlock and a blocked drop-off. Drivers now test clearance before moving left. After three seconds stationary within 2.5 m of the stop and at least 2 m travelled, a passenger auto can finish at its actual position. Holding the brake resets the timer. The displayed gap uses that position. Other traffic queues can still block a route.
- Local checks passed for 703 application tests and 28 regional pipeline tests, type checking, lint, production build and static export. Phone-width checks used desktop Chrome.

## Remaining integration work

Prioritize turn restrictions, pedestrian last legs and ambient actor continuity. Profile transient memory on mobile before expanding geometry detail. Check viaduct elevations, station geometry and service information before adding cross-city 3D trains or transfers. Rebuild the sources in [streaming order](city_streaming_architecture.md) and then regenerate [street graphs](regional_simulation_profiles.md) when the source release changes.
