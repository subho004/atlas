# Original HSR filming inventory

For the current Bengaluru release, see the [featured demos](../README.md) and [coverage across seven regions](../../docs/visual_evidence/feature_coverage.md).

Audited the HSR application at `4640f1a` with search updated at `b943e83` on 19 December 2026. This is the shot plan. Use the [recording index](recording-index.md) for the delivered takes and their limits. A scene suggestion here is not a claim that an encounter occurred.

**Ready** means a visitor action and its result are implemented. **Limited** indicates narrower coverage, inferred detail or external dependencies. **Experimental** indicates hardware dependence or a simulated service estimate. **Excluded** means there is no working example in this release. Each numbered group proposes a separate film. Rows within it belong together. Close modal panels and move focus away from text fields before using scene shortcuts.

## 01 · Overview

| Feature                | Status | Access, prerequisites and visible result                                                                                                                                          |
| ---------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| District streaming     | Ready  | Open Atlas in WebGL 2 and wait for terrain and building tiles. Establish the 4.096 km square around HSR Layout, then lower the camera to see relief, roads, parks and lake banks. |
| Navigation instruments | Ready  | Follow altitude and the minimap during flight. Face north with the compass. Press R outside a ride to return to the centre.                                                       |
| Tours and landmarks    | Ready  | Press M. Choose a quick tour, pin or Surprise me and wait for the camera to settle. Prefer named presets for repeat takes. Walk needs a clear landing point.                      |
| Guide and display      | Ready  | Open the shortcut guide with ?, then close it. H hides or restores the controls for a clean establishing shot.                                                                    |
| Credits and links      | Ready  | Sources gives attribution and access to the district database. GitHub opens a separate tab. Keep file downloads and external navigation out of the take.                          |

## 02 · Exploration

| Feature                | Status  | Access, prerequisites and visible result                                                                                                                                                                         |
| ---------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flight and altitude    | Ready   | In Fly use WASD, Shift, E/Q, wheel or pinch. Select 1–4 for 15, 60, 245 or 700 m. Show gravity drop with G and recover with thrust. Terrain and roof clearance can override the target.                          |
| Camera                 | Ready   | B switches between first person and the pilot or hiker. Drag to look, right-drag to pan in first person or orbit in third. Arrow keys turn and Page Up/Down tilt.                                                |
| Walking and collisions | Ready   | V lands near a clear road. Walk at 19th Main, sprint with Shift, jump with Space or crouch with C. Test a wall or railing. F locks the mouse and Escape releases it.                                             |
| Touch navigation       | Ready   | On touch devices use the joystick, run and crouch controls, drag and pinch. A desktop mouse pass cannot establish phone performance.                                                                             |
| Preferences            | Ready   | P adjusts speeds, sprint multiplier, sensitivity, vertical inversion, walking field of view, crosshair, desktop minimap and frame rate display. Compare a change and restore defaults. Settings persist locally. |
| Architecture and shops | Limited | Compare 27th Main · shopfronts in the morning and late at night. Windows, materials, shutters, most heights, furnishings and business hours are inferred. Inspect sourced building details in 07.                |

## 03 · Living city

Start with 18 December 2026, Clear, Weekday and 100% density. Move before replaying if changing streets. The simulation covers roads beyond the camera view. Counts alone cannot verify an encounter.

| Feature                    | Status | Access, prerequisites and visible result                                                                                                                                   |
| -------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| City rhythms               | Ready  | T → Street life. Compare Calendar, Weekday, Weekend or Holiday at a fixed time. Density runs from off to 180%. Replay restarts the local population.                       |
| People                     | Ready  | Watch Swabhiman Park for walking groups and seated poses or 19th Main · cafés at dusk for stops. Wait for movement or a change of pose.                                    |
| Pedestrian avoidance       | Ready  | Stand in a walker's path on a clear verge and wait for a pass. Nearby obstacles may limit the available route.                                                             |
| Crossings and right of way | Ready  | Watch Residential · zebra at 08:15. Look for a crossing and a driver slowing in response in the same frame. A crossing alone does not establish yielding.                  |
| Traffic                    | Ready  | Compare Outer Ring Road · buses at 08:35 and Service Road · crossing. Observe bus, auto, two-wheeler, car and service traffic, turning or braking. The fleet is simulated. |
| Wildlife                   | Ready  | Try Neighbourhood · verge at 07:15. Dogs, cats, goats, cattle, pigeons and crows depend on nearby activity. Approach on foot and watch for avoidance or takeoff.           |

## 04 · Transportation

| Feature          | Status       | Access, prerequisites and visible result                                                                                                                                                                      |
| ---------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Boarding         | Limited      | Choose Auto-rickshaw route in Walk with population enabled. Get within 24 m of an available auto or passenger car. Press J and check which vehicle accepted the passenger.                                    |
| Destinations     | Limited      | On board, M offers street selection, search and a Short ride suggestion when available. Pick a connected HSR destination and check the route. The stop is on a reachable road and may be offset from the pin. |
| Journey and exit | Ready        | Follow route progress through traffic. W/S or joystick adjust pace, B switches to a chase view. Wait for the driver to stop at the destination before J to exit. Exiting early cannot verify arrival.         |
| Metro            | Experimental | Compare T → Estimated departures with Yellow Line · viaduct during service. Trains are scenery on the alignment. Estimates do not establish live train positions.                                             |

## 05 · Missions

| Feature                | Status | Access, prerequisites and visible result                                                                                                                                                                                                                 |
| ---------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catalogue              | Ready  | N opens discovery. The full catalogue spans 155 missions, 11 categories, 16 feature groups and six stages. A fresh session has a smaller unlocked set. Search a title, inspect a badge and filter by category, feature, duration or combined objectives. |
| Suggestions            | Ready  | Compare Recommended, Nearby and Today’s picks. Nearby uses the opening position within 750 m. Daily picks use the real Bengaluru date, independent of simulated time.                                                                                    |
| Active objectives      | Ready  | Start A change of perspective, close the panel if needed and press B. Read the completion result. Try A name on the map with the in-scene search in 07. Only the active step earns progress.                                                             |
| Rewards and continuity | Ready  | Reopen N to inspect points, badges, discoveries, history and newly available tasks. Try replay or abandon. Rewards count once per tab session. Reloading the same tab can retain progress.                                                               |

The [field guide](../../docs/expanded_mission_catalogue.md) lists individual steps by category. City and Architecture draw on 01, 02 and 07. Movement uses 02. People, Wildlife and Traffic use 03. Travel uses 04. Environment uses 06. Search uses 07. Sound uses 08. Advanced chains several systems. Seeing a prerequisite in a film does not establish completion of its associated missions.

## 06 · Environment

| Feature                  | Status | Access, prerequisites and visible result                                                                                                                          |
| ------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clock and solar position | Ready  | T starts from the current instant in Bengaluru time. Set date, time or speed, then return to Live time. Compare June and December at 12:22 IST under clear skies. |
| Light and shadow         | Ready  | Enable Shadows on a clear day, then inspect the same street after dark for lamps and lit windows. Clouds and low light can suppress cast shadows.                 |
| Weather and seasons      | Ready  | Compare Clear, Cloudy, Haze and Rain on a road. Season presets change wind and weather independently of the calendar.                                             |
| Wind and vegetation      | Ready  | At a park change wind between 0 and 18 m/s. Frame nearby grass, branching and moving canopies. Detail depends on quality and altitude.                            |
| Lake surface             | Ready  | Enable Water, look across Agara Lake toward a bank and inspect ripples, reflections and the transition to land. For immersion use 08.                             |
| Rendering and counters   | Ready  | T offers Auto, Eco and High. Check resolution, frame times, tiles, triangles, estimated texture use and cache as diagnostics outside the presentation shot.       |

## 07 · Place discovery

| Feature                   | Status  | Access, prerequisites and visible result                                                                                                                                       |
| ------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Indexed search            | Ready   | M uses the staged Bengaluru index. Try `urbanvault477`, a partial name, typo, address or category. Select a verified result with arrows and Enter.                             |
| Nearby browsing           | Ready   | Restrict to Visible map or use Find on map to select a point and browse within 500 m. Clear the point to broaden the search.                                                   |
| Result details and travel | Limited | Select Urban Vault 477 and follow the camera and marker. Inspect available category, address and provenance. Outer Bengaluru records have coordinates and external links only. |
| Building inspection       | Limited | In Fly pick a roof and read its height source. A building may lack a business association. A nearby result alone cannot identify its tenant.                                   |
| Missing identifiers       | Limited | Search Urban Vault 99999 for a missing branch. Urban Vault 468 now has an approximate listing pin. Keep alternatives distinct from exact records.                              |

## 08 · Lake immersion and radio

| Feature                       | Status       | Access, prerequisites and visible result                                                                                                                                                                   |
| ----------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Swimming and wading           | Ready        | M → Agara Lake · swim enables water and third-person flotation. Hold W toward shore and follow drift, wake, wading and the step onto dry ground. Depths are estimated.                                     |
| Directory and favourites      | Ready        | I opens radio. Search by station, artist or genre, filter by category, country, language or genre and favourite an original. Inspect track credits and the favourites list.                                |
| Transport and mixing          | Ready        | After a user gesture K toggles playback and brackets change stations. Minimize with I. Adjust mute, radio volume, city ambience and city volume separately. A silent capture documents control state only. |
| FM dial                       | Ready        | Select Bengaluru, change presets or drag the dial. Eleven presets use scheduled Atlas originals when there is no approved broadcast. Inspect the playback label.                                           |
| Vehicle sound                 | Limited      | Play a station during 04 and leave the vehicle in range. Check the option to take the radio along. Distance attenuation needs a listening test.                                                            |
| Personal sources and location | Limited      | Local files and stream mappings require rights, supported formats and applicable connectivity. Near me requires permission. Avoid personal URLs, location prompts and third-party playback during filming. |
| Over-the-air FM               | Experimental | Reception needs compatible USB hardware, supported browser, permission and signal. A frequency listing gives no reception guarantee.                                                                       |

## Outside the filming scope

**Excluded** features include live Bengaluru station feeds in the default catalogue, free vehicle steering, riding trains or buses, entering stores, NPC dialogue, petting and feeding. Passenger handoffs and linked courier pickups are [roadmap work](../../docs/implementation_roadmap.md). A parked vehicle, shutter or person waiting nearby cannot establish those interactions.

## Audit trail

- [Earlier feature audit](../../docs/atlas_feature_inventory.md), [controls](../../src/features/atlas/components/controls.tsx), [environment](../../src/features/atlas/components/conditions.tsx), [ride picker](../../src/features/atlas/components/ride-picker.tsx) and [living city scenarios](../../docs/living_city.md).
- [Mission capabilities](../../src/features/atlas/missions/types.ts), [catalogue distribution](../../docs/mission_category_coverage.md), [discovery filters](../../src/features/atlas/components/mission-browser.tsx) and [progress checks](../../e2e/missions.sh).
- [Search regression checks](../../e2e/place-search.sh), [FM scheduler](../../src/features/atlas/radio/fm-programme.ts), [radio checks](../../e2e/radio.sh) and [licensing limits](../../docs/radio_licensing_matrix.md).
