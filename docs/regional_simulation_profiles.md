# Regional simulation profiles

The offline compiler in [regional_life.py](../pipeline/regional_life.py) converts staged [Overture transportation](https://docs.overturemaps.org/guides/transportation/) segments and local place records into the same directed edge arrays used by HSR. Each 2,048 m cell includes up to 320 m from available neighbours, enough for the 186 m walking simulation radius. The maximum 790 m flight radius can extend beyond this buffer. The four core cells keep HSR's own network.

## Generate a batch

Stage the full regional sources first. Preview cells can have incomplete coverage or access attributes and must stay out of the release. Use the pipeline Python environment and run from the repository root.

```sh
node pipeline/place-index.mjs
python pipeline/regional_life_test.py
python pipeline/regional_life.py --workers 4 --all
```

Bounds are inclusive grid indices. The compiler skips missing input cells and the HSR core. Use `--all` for all staged cells. Regenerate the surrounding eight cells after a source change because each can share edges with the updated cell. Check printed counts and the presence of neighbouring input before publishing. Each nonempty graph is written atomically to `public/atlas/region-life/{x}_{y}.bin`. Graph IDs are local to each file.

The [existing lane compiler](../pipeline/life.py) runs with coordinates translated to the cell centre. Coordinates return to the shared HSR ENU frame before export. Direction and foot permissions use the regional access mask. The compiler infers left lanes on sufficiently wide roads, offsets verges and tests clearance against buildings and water. Exact endpoint joins and the existing turn test connect compatible lanes. Geometry clipping, missing restrictions and unmodelled grade separation can still cause gaps or false connections. These graphs support local simulation. Cross-region itineraries require persistent connector identities and route validation.

## Interpreting activity

The midpoint of each edge receives the first matching profile. The classifier ignores permanently closed POIs. Distances below are modelling assumptions.

| Profile                  | Evidence                                                                            |
| ------------------------ | ----------------------------------------------------------------------------------- |
| Main road                | Motor carriageway at least 9 m wide                                                 |
| School                   | Education POI within 32 m                                                           |
| Park                     | Green polygon or park POI within 9 m                                                |
| Dining                   | Food or café POI within 29 m                                                        |
| Office                   | Workplace POI within 28 m                                                           |
| Shopping                 | Retail POI within 23 m                                                              |
| Main road or residential | Remaining roads at least 7 m wide use main road, other links default to residential |

The [existing schedule](../src/features/atlas/engine/living/schedule.ts) uses these zone codes with IST, calendar profile, rain, density and quarter-hour seeds. [Population](../src/features/atlas/engine/living/population.ts) selects walkers, groups and traffic from nearby edges. [Animal selection](../src/features/atlas/engine/living/animals.ts) uses the same graph. No measured footfall, traffic counts, named events or airport bus routes are inferred. The compiler currently emits verges and foot paths without dedicated shop entrance spurs or zebra crossing links.

Four fixture tests check directed travel, neighbour connectivity, clearance, mode exclusions, malformed masks and spatial classification. Runtime activation and visual validation are tracked separately.

## Runtime

The region loader retains HSR, the current regional simulation and up to one prefetched passenger route region. It waits 150 ms in a cell, aborts stale fetches and compilation, clears old models during the switch and retries failures after 20 seconds. Each graph is gzip compressed and checked against a 1,360 m half-width centred on the owning cell. The HSR validator keeps its original limits. Re-entering a cell recreates its population. Ordinary background actors do not persist across the city. Flight near an edge can reveal a gap outside the neighbouring buffer.

In the 1280 × 800 BTM walk check, the morning sample contained 148 pedestrians and 67 vehicles, nine detailed actors and 269 allocated slots. The dashboard reported 0.4 ms per tick and 0.41 ms per pose. These are local samples, not guarantees.

Walking across a grid boundary preserves player movement. The collision window includes neighbouring cells while the active street simulation switches graphs. Individual pedestrians and vehicles can still change at this point. The buffers reduce visible gaps without preserving actor identity.

## Cross-region auto journeys

A boarded auto follows the existing local district simulation for local trips. A hailed auto starts at a clear position on a connected lane. For a [city route](road_connectivity_audit.md), the simulation reserves the occupied vehicle outside the recycling pool and passes it into the next street graph. It checks up to 50 m ahead for a graph change. The moving vehicle participates in the 20 Hz spatial index, braking, overlap tests, rain response and turn speed limits. A missing neighbour can pause movement until data arrives. The driver waits during destination selection and at arrival.

Auto trips use the existing boarding, destination, reroute, distance, drop-off and exit mission events. Cancellation clears the route. A city vehicle waits for a replacement destination or exit. An unreserved local ride that loses its network attempts a nearby exit, ignoring serial numbers reused by other simulations. A blocked exit shows a warning. Hailed vehicles leave the simulation on exit. Background cars retain their own local behaviour.
