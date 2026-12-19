# Mission quality review

## Original catalogue audit

The working release already included Door to door. All 20 original IDs, objective order, rewards and replay rules remain. The [field guide](expanded_mission_catalogue.md) gives each objective, duration, stage, radius and capability. The following decisions cover the original missions. Each passed the ordered event test. The [browser record](mission_testing_report.md) distinguishes samples played in the scene.

| Original ID | Feature and completion                             | Location or constraint               | Decision                                                                                                           |
| ----------- | -------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| steps       | Walk 5 m                                           | Open ground                          | Keep as short movement tutorial. Relocation earns no distance.                                                     |
| lens        | Change perspective                                 | Outside a ride                       | Keep for camera discovery.                                                                                         |
| skyline     | Steer above 150 m                                  | Fly                                  | Keep. Starting altitude alone gives no credit.                                                                     |
| find        | Type and reach a result                            | In district                          | Keep as introduction to more specific search tasks.                                                                |
| facade      | Pick a building or place                           | Fly with picking                     | Keep generic. The new surveys require actual footprint traits.                                                     |
| gardens     | Visit two parks                                    | Swabhiman and Sector 2               | Keep. Isolate missing landmarks per mission.                                                                       |
| neighbours  | See a person                                       | Visible street population            | Keep broad first observation.                                                                                      |
| wildlife    | See an animal or bird                              | Live simulation                      | Keep broad first observation. Specialist tasks distinguish species and movement.                                   |
| junction    | Observe a vehicle                                  | Live traffic                         | Keep as a primer. Rush hour is a title and does not require a peak clock setting.                                  |
| ride        | Board, travel 25 m, exit voluntarily               | Same passenger vehicle               | Keep. Rewind interrupted legs.                                                                                     |
| dropoff     | Select and reach a stop                            | Reachable roads                      | Keep distinct from distance and exit.                                                                              |
| crossing    | Visit zebra and watch a crossing, yield or vehicle | Residential · zebra                  | Correct dependencies and recognize the quick tour. Passing traffic alone does not award the interaction discovery. |
| dusk        | Golden to night                                    | IST clock                            | Keep broad windows for the starter.                                                                                |
| rain        | Change to Rain                                     | Weather control                      | Keep as short introduction.                                                                                        |
| lake        | Float                                              | Water and swim shortcut              | Keep. Only actual immersion qualifies.                                                                             |
| airwaves    | Play an original or use failure fallback           | Approved audio                       | Keep. Favourite fallback does not count as listening.                                                              |
| weekend     | Weekday then Weekend                               | Population enabled                   | Classify with environment profiles.                                                                                |
| almanac     | Change date, daylight then night                   | Simulated calendar                   | Keep for date discovery.                                                                                           |
| commute     | Walk then travel while listening                   | Audible original or failure fallback | Keep. The second leg allows any travel mode.                                                                       |
| circuit     | Park, walk, optional trail, rain and search        | First footsteps prerequisite         | Keep the existing expedition and optional route.                                                                   |

## Release gates

- [Catalogue tests](../src/features/atlas/missions/catalogue.test.ts) enforce category floors, unique IDs, titles and badges, known event values, valid minima, prerequisites, required capabilities and a successful ordered event path through every mission. The duplicate signature strips location, distance thresholds, optional steps and wording, and sorts alternatives within each step. This catches simple reskins. Human review is still necessary for similar narratives and reversed objectives.
- The first review flagged the café walk against First footsteps. Coffee on the corner now also requires a nearby pedestrian. Wet pavement ends in chase flight, distinct from Shelter at the complex. The latter requires walking in rain inside the BDA area.
- [Geography tests](../src/features/atlas/missions/geography.test.ts) resolve target names, land against the obstacle index and check each radius. They inspect real building geometry and verify multiple candidates for constrained surveys. Height provenance comes from the existing building flags. Tree counts and plan shape are derived estimates.
- [Street tests](../src/features/atlas/missions/street.test.ts) replay 25 viewpoint and time combinations with release traffic and bird data. The test cone approximates a forward view. Observations in the app require projection into the viewport and distance. They can miss a brief action or count an occluded actor. Sequences describe observations and can span different individuals.
- [Search tests](../src/features/atlas/missions/journey-search.test.ts) verify hinted queries against the release index and the actual arrival classifier. The trip planner supplies reachable stops. No mission prescribes an arbitrary passenger route across a disconnected network.
- Review found that exiting a vehicle could implicitly satisfy a cancellation objective. Only the explicit route control now emits cancellation. Interrupted and reloaded rides rewind to the relevant boarding or destination step. Exact clock tasks now compare IST minutes. Weather, perspective and target filters apply before accumulating travel where specified.

## Adding a pack

Use the typed builder in [define.ts](../src/features/atlas/missions/define.ts). Add a themed pack to catalogue.ts with stable IDs and real evidence. Prefer shared survey, field or observation templates. Supply a time and reachable camera hint for transient events. Add values to the producer contract and a positive and negative test. Run the full tests and inspect live completion. Catalogue growth adds data and validation work. The active engine checks one step per event and the panel initially renders eight unlocked cards. No 500-mission performance measurement was taken.
