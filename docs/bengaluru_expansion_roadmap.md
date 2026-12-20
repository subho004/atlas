# Bengaluru rollout gates

Each row depends on the preceding integration check. Data acquisition may proceed independently. See [initial audit](bengaluru_expansion_audit.md).

| Phase        | Output                                                    | Gate                                                                                     |
| ------------ | --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1 Foundation | ENU cell addressing, baseline captures, source inventory  | HSR edges, negative cells and outer bounds tested                                        |
| 2 Urban      | Terrain, footprint, surface and road tiles, search flight | Confirm actual geometry, loading, picking, return to HSR and quality at fixed viewpoints |
| 3 Life       | Neighbouring lane graphs, time and place activity         | Check directed connections, obstacle data, populations and graph release on a journey    |
| 4 Transport  | Verified corridors, interchange and station access        | Resolve alignment, service evidence, simulated timetable and test arrival and departure  |
| 5 Missions   | Reachable neighbourhood and transfer objectives           | Test actual events, completion, replay and session restoration                           |
| 6 Outskirts  | Additional surveyed areas around the urban release        | Compare source coverage and density, elevation and transitions across new cells          |
| 7 Review     | Journey matrix, visual comparison and budgets             | Review against HSR and test repeated long-distance travel                                |

Shipment gates are per capability. Terrain alone cannot establish street coverage. Auto routing requires evidence of directed connectivity across cells. Planned train lines must stay out of service.

## Current release

All seven phases have integrated changes. The [implementation log](bengaluru_implementation_progress.md) and [quality tracker](bengaluru_quality_tracker.md) record which checks passed. Remaining gates in priority order follow.

1. Extend the [connected auto graph](road_connectivity_audit.md) with verified turn restrictions, signed access exceptions and pedestrian routes from drop-offs. Test traffic delays along full-length journeys.
2. Keep actor identities through graph changes. Measure memory and transition stalls over repeated trips on physical mobile devices.
3. Replace generic kerbs, junctions, bridge decks and airport geometry where surveyed data exists. Validate irregular shores and canopy coverage at street level.
4. Verify line alignments, station access, infrastructure elevation and timetables before adding regional train rides or missions dependent on transfers.
