# A day in Bengaluru

Press **T** to open Environment. Live time takes the local date and wall time reported by the browser and uses those values in simulated Bengaluru. At 08:00 in London, Atlas shows Bengaluru at 08:00. The displayed IST time drives the sun, estimated metro timetable, activity and shopfronts. This is a simulation, so use an operator timetable for actual travel.

A date, time or slider edit pauses the city clock. At 60× a minute passes each second, at 600× ten minutes pass, and at 3600× an hour passes. Pause holds the time, solar conditions and timetable. People can still walk, vehicles can complete trips and the player can explore. Changing the hour never sends Replay. To reconstruct a seeded starting scene deliberately, choose **Replay** after settling at the desired camera position.

## Time profiles

The values below are design assumptions for interpreting the [local street graph](regional_simulation_profiles.md). They are not measured footfall, live traffic or verified business hours.

| Simulated time | Activity                                                                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 23:00–05:00    | Minimum road demand around 03:00. Service workers and occasional taxis remain. A minority of household windows stay lit.                              |
| 05:00–07:00    | Park walking and running increase. Solo newspaper rounds begin on residential and main-road approaches until 06:30. Milk rounds continue until 07:00. |
| 07:00–10:00    | Weekday school arrivals until 09:00, office-bound commuters, buses on suitable roads, autos and two-wheelers. Weekends have a slower start.           |
| 10:00–16:00    | Lunch peaks on dining streets. Weekday residential demand recedes. School dismissal starts at 14:00 and continues until 16:30.                        |
| 16:00–19:00    | Commuters head home. Parks, markets and restaurant approaches fill.                                                                                   |
| 19:00–21:30    | Evening dining and shopping, lit signs, street lamps and household lights as daylight falls.                                                          |
| 21:30–23:00    | Retail winds down. Dining and pickup activity lasts longer. Household lights fade on individual schedules.                                            |

**Calendar** shares the metro module’s existing 2026–27 holiday list and otherwise classifies weekends by day of week. Weekday, Weekend and Holiday can override the date. The train retains its previous service day until 01:00. Retail follows 08:30–21:30 weekdays, 09:00–22:00 weekends and 10:00–21:30 holidays. Dining demand runs from 08:00 to 23:00 or 23:45 on free days. Extended dining affects street approaches and pickups. It does not open a closed shop entrance. Animated shutters are available on equipped HSR frontage. Other neighbourhoods use their existing buildings, land-use profiles and window lighting.

Rain suppresses outdoor demand, especially in parks. The Summer preset reduces midday walking. Calendar dates select the existing climate preset on date edits. Weather remains independently adjustable. Residential waking is represented through windows and departures. Delivery stops use inferred positions along residential verges. Atlas does not simulate indoor residents, inventory or item handoffs.

## Architecture and implementation

- [Clock](../src/features/atlas/clock.ts) maps local civil time using the [browser time-zone offset](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/getTimezoneOffset). Rate changes anchor to elapsed time. The shared instant avoids separate clocks drifting between neighbourhoods.
- [Schedule](../src/features/atlas/engine/living/schedule.ts) interpolates pedestrian and vehicle demand between daily control points. Local time, day, weather, density and season select a plan. The plan updates at minute resolution. Deterministic lane sampling keeps the existing quarter-hour seed and six-second generation cadence. A local zone changes capacity, each lane’s zone changes its candidate mix, and each traveller’s purpose biases the next reachable edge.
- [Street simulation](../src/features/atlas/engine/living/simulation.ts) advances movement and separation at 20 Hz. During demand transitions, a refresh every quarter second can remove up to 36 remote or out-of-view actors and admit up to 20 people and 20 motors. Near actors can outlast a shift. A selected ride, crossings and committed turns receive protection. An explicit replay or switching population off or on intentionally resets ordinary activity.
- [Routing](../src/features/atlas/engine/living/routing.ts) selects accessible shop links and rechecks closure before entry. Newspaper and milk workers use the existing pedestrian rig with different colours, stop spacing and dwell times. [Retail hours](../src/features/atlas/engine/shop-hours.ts) also drive the shared shutter and light control. [Household lighting](../src/features/atlas/engine/finishes.ts) derives bedtime and waking from stable room identifiers.
- Medium-distance steering updates at 10 or 5 Hz with batched distant sprites. At heights above 940 m, [district flow](../src/features/atlas/engine/living/district-flow.ts) estimates activity from nearby directed road and path lengths. Up to 500 longer lanes supply representative traffic, with at most 210 sprites on desktop, 100 on compact screens and 60 on Eco. These samples represent flows and do not track individual trips across intersections. Below 820 m, individual simulation resumes. The gap prevents repeated switching. The existing regional loader limits work to the active graph with route prefetch. Leaving a cell can reconstruct individuals on return. The day and local demand persist, not a citywide roster.

See [browser and automated checks](day_cycle_validation.md).
