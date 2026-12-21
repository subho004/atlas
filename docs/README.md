# Exploring Bengaluru in Atlas

[Run Atlas](../README.md#quick-start) · [Watch the demos](../assets/README.md) · [Check map coverage](bengaluru_coverage_matrix.md)

Atlas opens in HSR Layout. Press **M** from anywhere to explore Bengaluru and its outskirts. Choose **View** beside a region to see it from above, or expand the region and pick a destination. **V** switches between flying and walking. **B** changes the camera.

| Region in Places    | Try these destinations            |
| ------------------- | --------------------------------- |
| Central Bengaluru   | MG Road, Cubbon Park              |
| East Bengaluru      | Whitefield                        |
| North Bengaluru     | Hebbal, Yelahanka                 |
| South Bengaluru     | Electronic City, HSR Layout       |
| Southeast Bengaluru | Koramangala, Indiranagar          |
| West Bengaluru      | Rajajinagar, Kengeri              |
| Bengaluru Outskirts | Devanahalli, Nandi Hills approach |

These groups are navigation shortcuts. For instance, The Nandi Hills approach takes you to Nandigunda village. The summit trail is outside the playable experience.

## Where am I?

Open **Places** with **M**, click the location beside the minimap or choose **Features → Where am I?**. On touchscreens, the line under the map button follows your position. Clear any search text to see **You are here** again.

- **Facing** is your camera heading. **520 m SW of HSR Layout BDA Complex** means you are southwest of the landmark. The distance is horizontal and straight-line, so a walking or auto route may be longer.
- The label follows your in-game position even if a destination stays selected. It uses 78 named reference points across seven regions. The label may stay on the previous reference until another is about 30 m closer to avoid flickering between two names. The region describes the reference point, not an administrative boundary.
- Walk can also show a nearby named road where Atlas has a mapped centreline and name. Currently those names are available in the HSR core. The display does not request GPS access or send a reverse-geocoding query.

## What to try

- **Find an address.** [Search](place_search_implementation.md) works across Bengaluru before the destination’s 3D tiles load. Use the Bengaluru filter to search across the city, or HSR Layout to narrow the results. A pin locates a record. Check Building accuracy before associating it with a roof.
- **Compare neighbourhoods.** Open [City Intelligence](city_intelligence.md) and turn on 3D heights and Building accuracy. Try a roof near Whitefield, then compare it with a building near MG Road. Mapped heights, floor counts and satellite estimates have different levels of certainty.
- **Explore at street level.** Watch [street activity](living_city.md) change with the [clock](day_cycle.md). Pick an auto destination using the map or search. [Connected roads](road_connectivity_audit.md) determine where the driver can stop. You may have a final walk.
- **Follow a route.** Start a [regional mission](expanded_mission_catalogue.md#regional-journeys) or [build your own](my_missions.md). The [metro guide](metro_and_transportation_plan.md) distinguishes the map network from the short 3D Yellow Line segment near HSR.

## How the city is built

The 4,831.84 km² map covers Bengaluru and surrounding towns within a rectangular boundary. Building detail, business records and road access vary by location. Most roof heights and street fixtures are inferred. Traffic and pedestrians are simulations.

| Topic        | Documentation                                                                                                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Geography    | [Data sources and rebuilds](data.md) · [Mesh generation](mesh.md) · [Regional streaming](city_streaming_architecture.md)                                                      |
| Application  | [Runtime](runtime.md) · [Search architecture](place_search_architecture.md) · [Cloudflare deployment](cloudflare.md)                                                          |
| Activity     | [Regional profiles](regional_simulation_profiles.md) · [Road users](entity_interaction_system.md) · [Radio](radio_implementation.md)                                          |
| Verification | [Citywide implementation log](bengaluru_implementation_progress.md) · [Quality checks](bengaluru_quality_tracker.md) · [Visual evidence](visual_evidence/feature_coverage.md) |

The [initial research](technical_research_and_architecture.md) and [early test recordings](visuals/index.html) document the original HSR prototype. Their measurements describe those builds and locations.
