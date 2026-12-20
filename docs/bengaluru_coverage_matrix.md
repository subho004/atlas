# Bengaluru coverage matrix

The rectangular processing area measures 1,434.45 km² including 16.78 km² of original HSR detail. This is a coverage envelope. It does not imply complete surveys or administrative limits. The [cell ledger](../public/atlas/regions/coverage.json) gives separate counts for each of the 338 additional cells.

| Capability                                | Status                | Evidence and limits                                                                                                                                               |
| ----------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HSR Layout                                | Validated             | Original four central cells, detailed meshes, navigation and district auto network retained                                                                       |
| Urban terrain                             | Geometry generated    | Copernicus samples on a 32 m mesh blended at HSR, unsuitable for kerb heights                                                                                     |
| Buildings                                 | Geometry generated    | 1,427,737 clipped parts. 1,328 heights from source, 13,110 from levels and 1,413,299 estimated. Facades and roofs inferred                                        |
| Water and planting                        | Needs improvement     | 3,709 water and 5,786 green exterior rings, 484,620 inferred trees. Holes and shorelines need refinement                                                          |
| Regional roads                            | Data processed        | 379,035 road and path parts. Widths inferred by class. See [connectivity](road_connectivity_audit.md)                                                             |
| Regional Walk                             | Needs improvement     | Building, water and trunk avoidance within each loaded cell. No continuous on-foot boundary transfer                                                              |
| Place discovery                           | Validated             | SQLite and static browser engines include a nearby pass. Source coverage varies outside central Bengaluru                                                         |
| Airport and beyond the crop               | Not started           | No regional meshes or routing beyond the crop                                                                                                                     |
| Regional people, road traffic and animals | Simulation integrated | 338 gzip graphs, 3,407,208 directed edges including overlapping buffers. Modelled demand from POIs, street widths, entrances, weather and local time              |
| Metro                                     | Data processed        | Purple, Yellow and Green map routes, 83 stations, 235 entrances, two interchanges. Yellow map simulation with 16 stops. 3D trains limited to original HSR segment |
